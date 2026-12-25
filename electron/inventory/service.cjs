const { randomUUID } = require("node:crypto");

function normalizeBatchBarcode(value) {
  const code=String(value||"").trim().toUpperCase();
  if(!/^[A-Z0-9 .$/+%-]{3,32}$/.test(code)) throw new Error("Batch barcode must use 3 to 32 Code 39 characters.");
  return code;
}
function assertBatchBarcodeAvailable(db,value,excludeBatchId=null) {
  const code=normalizeBatchBarcode(value);
  const batch=excludeBatchId
    ? db.prepare("SELECT id FROM batches WHERE barcode=? AND id<>?").get(code,excludeBatchId)
    : db.prepare("SELECT id FROM batches WHERE barcode=?").get(code);
  if(batch||db.prepare("SELECT id FROM products WHERE barcode=?").get(code)) throw new Error("This barcode is already assigned to another product or stock batch.");
  return code;
}
function generateBatchBarcode(db) {
  for(let attempt=0;attempt<12;attempt++){
    const code="SHB"+randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();
    if(!db.prepare("SELECT id FROM batches WHERE barcode=?").get(code)&&!db.prepare("SELECT id FROM products WHERE barcode=?").get(code)) return code;
  }
  throw new Error("A unique batch barcode could not be generated. Please try again.");
}

function createInventoryService(db, auth) {
  const getLocation = db.prepare("SELECT id, type FROM locations WHERE id = ? AND is_active = 1");
  const getProduct = db.prepare("SELECT id, product_type, category, purchase_price_minor, selling_price_minor FROM products WHERE id = ? AND is_active = 1");
  const getBalance = db.prepare("SELECT quantity FROM inventory_balances WHERE product_id = ? AND location_id = ?");
  const setBalance = db.prepare(`INSERT INTO inventory_balances(product_id,location_id,quantity,updated_at)
    VALUES (?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=excluded.quantity,updated_at=CURRENT_TIMESTAMP`);
  const insertMovement = db.prepare(`INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,created_by,note)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);

  const moveStock = db.transaction(({ productId, fromLocationId = null, toLocationId = null, quantity, movementType, userId, note = null, referenceType = null, referenceId = null }) => {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive safe whole number.");
    const product = getProduct.get(productId);
    if (!product) throw new Error("Product not found or inactive.");
    if (!fromLocationId && !toLocationId) throw new Error("A source or destination is required.");
    if (["opening","adjustment"].includes(movementType)) {
      if (fromLocationId && toLocationId) throw new Error("A manual adjustment must have only one stock direction.");
      if (product.product_type === "mobile") throw new Error("Mobile stock must be received and adjusted by IMEI through the purchase workflow.");
    }
    if (fromLocationId) {
      const source = getLocation.get(fromLocationId);
      if (!source) throw new Error("Source location is invalid.");
      const current = getBalance.get(productId, fromLocationId)?.quantity || 0;
      if (!Number.isSafeInteger(current - quantity) || current < quantity) throw new Error("Insufficient stock at source location.");
      setBalance.run(productId, fromLocationId, current - quantity);
    }
    if (toLocationId) {
      if (!getLocation.get(toLocationId)) throw new Error("Destination location is invalid.");
      const current = getBalance.get(productId, toLocationId)?.quantity || 0;
      if (!Number.isSafeInteger(current + quantity)) throw new Error("Destination stock exceeds the supported quantity limit.");
      setBalance.run(productId, toLocationId, current + quantity);
      db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(productId,toLocationId);
      db.prepare("INSERT OR IGNORE INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)")
        .run(randomUUID(),toLocationId,String(product.category||"Uncategorized").trim()||"Uncategorized",userId);
    }
    if (["opening","adjustment"].includes(movementType)) {
      if (toLocationId) {
        db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode)
          VALUES (?,?,?, ?,?,?,?,?,?,?)`).run(randomUUID(),productId,toLocationId,movementType.toUpperCase(),quantity,quantity,
            product.purchase_price_minor ?? 0,product.selling_price_minor ?? null,referenceId,generateBatchBarcode(db));
      } else if (fromLocationId) {
        let remaining=quantity;
        const batches=db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(productId,fromLocationId);
        for (const batch of batches) {
          if (remaining<=0) break;
          const take=Math.min(remaining,batch.quantity_remaining);
          db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(take,batch.id);
          remaining-=take;
        }
        if (remaining>0) throw new Error("Stock batches are missing. Reconcile opening stock before reducing stock.");
      }
    }
    const id = randomUUID();
    insertMovement.run(id, productId, fromLocationId, toLocationId, quantity, movementType, referenceType, referenceId, userId, note);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), userId, movementType, "product", productId, JSON.stringify({ quantity, fromLocationId, toLocationId, referenceId }));
    return { movementId: id };
  });

  function adjustStock(token, input) {
    const user = auth.requireSession(token);
    if (user.role !== "owner") throw new Error("Manual stock movements are restricted to the owner. Use the sale, purchase, return, or transfer workflow.");
    if (!["opening","adjustment"].includes(input.movementType)) throw new Error("Manual stock movement type must be opening or adjustment.");
    return moveStock({ ...input, userId: user.id });
  }

  const createTransfer = db.transaction(({ fromLocationId, toLocationId, items, user, idempotencyKey = "" }) => {
    if (user.role !== "owner" && user.locationId !== toLocationId) throw new Error("Staff can request stock only for their assigned shop.");
    if (!Array.isArray(items) || !items.length) throw new Error("Transfer must contain at least one item.");
    if (fromLocationId === toLocationId || !getLocation.get(fromLocationId) || !getLocation.get(toLocationId)) throw new Error("Invalid transfer locations.");
    const requestKey=String(idempotencyKey||"").trim();
    if(requestKey.length>160)throw new Error("Transfer request key is too long.");
    const requestFingerprint=JSON.stringify({requestedBy:user.id,fromLocationId,toLocationId,items:items.map(x=>({productId:x.productId,quantity:x.quantity,deviceIds:Array.isArray(x.deviceIds)?[...x.deviceIds].sort():[],deviceId:x.deviceId||null})).sort((a,b)=>String(a.productId).localeCompare(String(b.productId))||a.deviceIds.join(",").localeCompare(b.deviceIds.join(","))||a.quantity-b.quantity)});
    if(requestKey){
      const existing=db.prepare("SELECT id,transfer_number,status,legacy_metadata_json FROM transfers WHERE legacy_source_id IS NULL AND json_extract(legacy_metadata_json,'$.idempotencyKey')=?").get(requestKey);
      if(existing){let metadata={};try{metadata=JSON.parse(existing.legacy_metadata_json||"{}");}catch{}if(metadata.requestFingerprint!==requestFingerprint)throw new Error("This transfer request key was already used for a different transfer.");return {transferId:existing.id,transferNumber:existing.transfer_number,status:existing.status,replayed:true};}
    }
    const transferId = randomUUID();
    const transferNumber = "TR-" + Date.now().toString(36).toUpperCase() + "-" + randomUUID().slice(0,6).toUpperCase();
    const initialStatus = user.role === "owner" ? "approved" : "requested";
    db.prepare("INSERT INTO transfers(id,transfer_number,from_location_id,to_location_id,status,requested_by,legacy_metadata_json) VALUES (?,?,?,?,?,?,?)")
      .run(transferId, transferNumber, fromLocationId, toLocationId, initialStatus, user.id,JSON.stringify({requestFingerprint,idempotencyKey:requestKey||null}));
    const insertItem = db.prepare("INSERT INTO transfer_items(id,transfer_id,product_id,requested_quantity) VALUES (?,?,?,?)");
    const insertDevice = db.prepare("INSERT INTO transfer_device_items(id,transfer_item_id,device_id,status) VALUES (?,?,?,'requested')");
    const requestedDeviceIds = new Set();
    for (const item of items) {
      const product=getProduct.get(item.productId);
      if (!product || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error("Invalid transfer item.");
      const deviceIds=Array.isArray(item.deviceIds)?item.deviceIds:[];
      if (product.product_type === "mobile") {
        if (item.deviceId || (user.role === "owner" && deviceIds.length!==item.quantity) || (user.role !== "owner" && deviceIds.length!==0) || deviceIds.some(id=>typeof id!=="string"||!id.trim()) || new Set(deviceIds).size!==deviceIds.length) throw new Error(user.role === "owner" ? "Owner-created mobile transfers require one unique IMEI per unit." : "Staff mobile requests must specify quantity only; the owner assigns IMEIs during approval.");
        for(const deviceId of deviceIds){
          if(requestedDeviceIds.has(deviceId))throw new Error("A mobile IMEI can appear only once in a transfer.");
          requestedDeviceIds.add(deviceId);
          if(!db.prepare("SELECT id FROM devices WHERE id=? AND product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id) AND NOT EXISTS (SELECT 1 FROM transfer_device_items tdi JOIN transfer_items ti ON ti.id=tdi.transfer_item_id JOIN transfers tr ON tr.id=ti.transfer_id WHERE tdi.device_id=devices.id AND tdi.status IN ('requested','dispatched') AND tr.status IN ('requested','approved','dispatched','partially_received'))").get(deviceId,item.productId,fromLocationId))throw new Error("Selected IMEI is not available at the sending location.");
        }
      } else if (item.deviceId || deviceIds.length) throw new Error("Device IDs can only be used for mobile phones; IMEI/device selection is only valid for mobile phones.");
      const transferItemId=randomUUID();insertItem.run(transferItemId,transferId,item.productId,item.quantity);
      for(const deviceId of deviceIds)insertDevice.run(randomUUID(),transferItemId,deviceId);
    }
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), user.id, initialStatus === "approved" ? "transfer_auto_approved_by_owner" : "transfer_requested", "transfer", transferId, JSON.stringify({ fromLocationId, toLocationId, itemCount: items.length }));
    return { transferId, transferNumber, status: initialStatus };
  });

  const approveTransfer = db.transaction((token, transferId, deviceAssignments = []) => {
    const owner = auth.requireOwner(token);
    const transfer = db.prepare("SELECT * FROM transfers WHERE id=?").get(transferId);
    if (!transfer || transfer.status !== "requested") throw new Error("Only a pending transfer request can be approved.");
    if (!Array.isArray(deviceAssignments)) throw new Error("Mobile IMEI assignments must be provided as a list.");
    const items=db.prepare("SELECT ti.*,p.product_type FROM transfer_items ti JOIN products p ON p.id=ti.product_id WHERE ti.transfer_id=?").all(transferId);
    const mobileItems=items.filter(item=>item.product_type==="mobile");
    const assignmentMap=new Map();
    for(const assignment of deviceAssignments){
      if(!assignment||typeof assignment.itemId!=="string"||assignmentMap.has(assignment.itemId)||!mobileItems.some(item=>item.id===assignment.itemId))throw new Error("IMEI assignment contains an invalid or duplicate transfer item.");
      assignmentMap.set(assignment.itemId,assignment.deviceIds);
    }
    const allDeviceIds=new Set();
    for(const item of mobileItems){
      const deviceIds=assignmentMap.get(item.id);
      if(!Array.isArray(deviceIds)||deviceIds.length!==item.requested_quantity||new Set(deviceIds).size!==deviceIds.length||deviceIds.some(id=>typeof id!=="string"||!id.trim()))throw new Error("Owner must assign exactly one unique available IMEI for every requested mobile unit.");
      for(const deviceId of deviceIds){
        if(allDeviceIds.has(deviceId))throw new Error("A mobile IMEI can appear only once in a transfer.");
        allDeviceIds.add(deviceId);
        if(!db.prepare("SELECT id FROM devices WHERE id=? AND product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id) AND NOT EXISTS (SELECT 1 FROM transfer_device_items tdi JOIN transfer_items ti ON ti.id=tdi.transfer_item_id JOIN transfers tr ON tr.id=ti.transfer_id WHERE tdi.device_id=devices.id AND tdi.status IN ('requested','dispatched') AND tr.status IN ('requested','approved','dispatched','partially_received'))").get(deviceId,item.product_id,transfer.from_location_id))throw new Error("Selected IMEI is not available at the sending location for this product.");
      }
    }
    if(deviceAssignments.length!==mobileItems.length)throw new Error("Only pending mobile transfer items can receive IMEI assignments.");
    const insertDevice=db.prepare("INSERT INTO transfer_device_items(id,transfer_item_id,device_id,status) VALUES (?,?,?,'requested')");
    for(const item of mobileItems)for(const deviceId of assignmentMap.get(item.id))insertDevice.run(randomUUID(),item.id,deviceId);
    db.prepare("UPDATE transfers SET status='approved' WHERE id=? AND status='requested'").run(transferId);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), owner.id, "transfer_approved", "transfer", transferId, JSON.stringify({ fromLocationId: transfer.from_location_id, toLocationId: transfer.to_location_id, mobileImeisAssigned:allDeviceIds.size }));
    return { success:true, status:"approved" };
  });

  const rejectTransfer = db.transaction((token, transferId, reason = "") => {
    const owner = auth.requireOwner(token);
    const transfer = db.prepare("SELECT * FROM transfers WHERE id=?").get(transferId);
    if (!transfer || transfer.status !== "requested") throw new Error("Only a pending transfer request can be rejected.");
    const note = String(reason || "").trim().slice(0,500);
    db.prepare("UPDATE transfers SET status='rejected',note=? WHERE id=? AND status='requested'").run(note,transferId);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), owner.id, "transfer_rejected", "transfer", transferId, JSON.stringify({ reason:note, fromLocationId:transfer.from_location_id, toLocationId:transfer.to_location_id }));
    return { success:true, status:"rejected" };
  });

  const dispatchTransfer = db.transaction((token, transferId) => {
    const user = auth.requireSession(token);
    const transfer = db.prepare("SELECT * FROM transfers WHERE id = ?").get(transferId);
    if (!transfer || transfer.status !== "approved") throw new Error("Transfer must be approved by the owner before dispatch.");
    if (user.role !== "owner" && user.locationId !== transfer.from_location_id) throw new Error("Only the sending shop or owner can dispatch.");
    const items = db.prepare("SELECT * FROM transfer_items WHERE transfer_id = ?").all(transferId);
    for (const item of items) {
      const current = getBalance.get(item.product_id, transfer.from_location_id)?.quantity || 0;
      if (current < item.requested_quantity) throw new Error("Insufficient stock to dispatch all transfer items.");
      const p=getProduct.get(item.product_id);
      if (p.product_type==="mobile") {
        const devices=db.prepare("SELECT tdi.device_id,d.batch_id FROM transfer_device_items tdi JOIN devices d ON d.id=tdi.device_id WHERE tdi.transfer_item_id=? AND tdi.status='requested' AND d.product_id=? AND d.location_id=? AND d.status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=d.id)").all(item.id,item.product_id,transfer.from_location_id);
        if(devices.length!==item.requested_quantity)throw new Error("Mobile transfer IMEI list does not match its requested quantity.");
        for(const device of devices){
          if(!device.batch_id)throw new Error("Mobile IMEI is missing its stock batch; reconcile this device before transfer.");
          if(!db.prepare("SELECT id FROM batches WHERE id=? AND product_id=? AND location_id=? AND quantity_remaining>=1").get(device.batch_id,item.product_id,transfer.from_location_id))throw new Error("Mobile IMEI stock batch is unavailable at the sending location.");
          db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-1 WHERE id=?").run(device.batch_id);
          db.prepare("UPDATE devices SET status='transferred',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.device_id);
          db.prepare("UPDATE transfer_device_items SET status='dispatched' WHERE transfer_item_id=? AND device_id=?").run(item.id,device.device_id);
        }
      }
      const batches=p.product_type==="mobile"?[]:db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(item.product_id,transfer.from_location_id);
      let remaining=p.product_type==="mobile"?0:item.requested_quantity,costTotal=0;
      const layers=[];
      for(const batch of batches){
        if(remaining<=0)break;
        const take=Math.min(remaining,batch.quantity_remaining);
        db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(take,batch.id);
        costTotal+=take*(batch.unit_cost_minor||0);
        if(!Number.isSafeInteger(costTotal)) throw new Error("Transfer cost total exceeds the supported money limit.");
        const purchaseSource=db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(batch.id);
        layers.push({quantity:take,unitCostMinor:batch.unit_cost_minor,unitSellingPriceMinor:batch.unit_selling_price_minor,
          sourceBatchId:batch.source_batch_id||batch.id,
          sourcePurchaseId:batch.source_purchase_id||purchaseSource?.id||(db.prepare("SELECT id FROM purchases WHERE id=?").get(batch.reference_id)?batch.reference_id:null),
          sourceSupplierName:batch.source_supplier_name||batch.supplier_name||null,
          sourceBatchNumber:batch.source_batch_number||batch.batch_number||null,
          sourceReceivedAt:batch.source_received_at||batch.received_at||null});
        remaining-=take;
      }
      if(remaining>0) throw new Error("Stock batches are missing at the sending location. Reconcile stock before transfer.");
      db.prepare("UPDATE transfer_items SET unit_cost_minor=?,batch_layers_json=? WHERE id=?").run(Math.round(costTotal/item.requested_quantity),JSON.stringify(layers),item.id);
    }
    for (const item of items) {
      moveStock({ productId:item.product_id,fromLocationId:transfer.from_location_id,quantity:item.requested_quantity,movementType:"transfer_dispatch",userId:user.id,referenceType:"transfer",referenceId:transferId });
      db.prepare("UPDATE transfer_items SET dispatched_quantity = requested_quantity WHERE id = ?").run(item.id);
    }
    db.prepare("UPDATE transfers SET status='dispatched',dispatched_by=?,dispatched_at=CURRENT_TIMESTAMP WHERE id=?").run(user.id,transferId);
    return { success:true,status:"dispatched" };
  });

  const receiveTransfer = db.transaction((token, transferId, receivedItems) => {
    const user = auth.requireSession(token);
    const transfer = db.prepare("SELECT * FROM transfers WHERE id = ?").get(transferId);
    if (!transfer || !["dispatched","partially_received"].includes(transfer.status)) throw new Error("Transfer is not awaiting receipt.");
    if (user.role !== "owner" && user.locationId !== transfer.to_location_id) throw new Error("Only the receiving shop or owner can receive.");
    const rows = db.prepare("SELECT * FROM transfer_items WHERE transfer_id = ?").all(transferId);
    if (!Array.isArray(receivedItems)) throw new Error("Received items must be provided as a list.");
    const knownItemIds = new Set(rows.map(item => item.id));
    const requestedMap = new Map();
    for (const entry of receivedItems) {
      if (!entry || typeof entry.itemId !== "string" || !knownItemIds.has(entry.itemId)) {
        throw new Error("Received list contains an item that does not belong to this transfer.");
      }
      if (requestedMap.has(entry.itemId)) throw new Error("Received list contains a duplicate transfer item.");
      requestedMap.set(entry.itemId, entry);
    }
    const productTypes=new Map();
    for (const item of rows) {
      const product=getProduct.get(item.product_id);productTypes.set(item.id,product.product_type);
      const entry=requestedMap.get(item.id)||{quantity:0,deviceIds:[]},qty=entry.quantity,remaining=item.dispatched_quantity-item.received_quantity;
      if(!Number.isInteger(qty)||qty<0||qty>remaining)throw new Error("Received quantity is invalid.");
      const deviceIds=Array.isArray(entry.deviceIds)?entry.deviceIds:[];
      if(product.product_type==="mobile"){
        if(deviceIds.length!==qty||new Set(deviceIds).size!==deviceIds.length)throw new Error("For mobile phones, select the exact IMEIs being received.");
        const dispatched=new Set(db.prepare("SELECT device_id FROM transfer_device_items WHERE transfer_item_id=? AND status='dispatched'").all(item.id).map(row=>row.device_id));
        if(deviceIds.some(id=>!dispatched.has(id)))throw new Error("Received IMEI does not belong to this dispatched transfer item.");
      }else if(deviceIds.length)throw new Error("IMEI selection is only valid for mobile phones.");
    }
    for (const item of rows) {
      const entry=requestedMap.get(item.id)||{quantity:0,deviceIds:[]},qty=entry.quantity;
      if (qty > 0) {
        moveStock({ productId:item.product_id,toLocationId:transfer.to_location_id,quantity:qty,movementType:"transfer_receive",userId:user.id,referenceType:"transfer",referenceId:transferId });
        if(productTypes.get(item.id)==="mobile"){
          for(const deviceId of entry.deviceIds){
            const device=db.prepare("SELECT * FROM devices WHERE id=? AND status='transferred' AND location_id IS NULL").get(deviceId);
            if(!device)throw new Error("Selected mobile IMEI is not in transit.");
            const batchId=randomUUID();
            const sourceBatch=device.batch_id?db.prepare("SELECT * FROM batches WHERE id=?").get(device.batch_id):null;
            const sourcePurchase=sourceBatch?db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(sourceBatch.id):null;
            const sourcePurchaseId=sourceBatch?.source_purchase_id||sourcePurchase?.id||(sourceBatch&&db.prepare("SELECT id FROM purchases WHERE id=?").get(sourceBatch.reference_id)?sourceBatch.reference_id:null);
            db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode,supplier_name,source_batch_id,source_purchase_id,source_supplier_name,source_batch_number,source_received_at)
              VALUES (?,?,?,'TRANSFER-IMEI',1,1,?,?,?,?,?,?,?,?,?,?)`).run(batchId,item.product_id,transfer.to_location_id,device.purchase_price_minor,device.selling_price_minor,transferId,generateBatchBarcode(db),sourceBatch?.source_supplier_name||sourceBatch?.supplier_name||null,sourceBatch?.source_batch_id||sourceBatch?.id||null,sourcePurchaseId||null,sourceBatch?.source_supplier_name||sourceBatch?.supplier_name||null,sourceBatch?.source_batch_number||sourceBatch?.batch_number||null,sourceBatch?.source_received_at||sourceBatch?.received_at||null);
            db.prepare("UPDATE devices SET location_id=?,batch_id=?,status='in_stock',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(transfer.to_location_id,batchId,deviceId);
            db.prepare("UPDATE transfer_device_items SET status='received' WHERE transfer_item_id=? AND device_id=?").run(item.id,deviceId);
          }
          db.prepare("UPDATE transfer_items SET received_quantity=received_quantity+? WHERE id=?").run(qty,item.id);continue;
        }
        let remainingToReceive=qty,skipReceived=item.received_quantity,layers=[];
        try { layers=JSON.parse(item.batch_layers_json||"[]"); } catch { layers=[]; }
        if(Array.isArray(layers)&&layers.length){
          for(const layer of layers){
            const layerQuantity=Number(layer.quantity||0);
            if(skipReceived>=layerQuantity){skipReceived-=layerQuantity;continue;}
            const available=layerQuantity-skipReceived,take=Math.min(remainingToReceive,available);
            if(take>0){
              db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode,supplier_name,source_batch_id,source_purchase_id,source_supplier_name,source_batch_number,source_received_at)
                VALUES (?,?,?,'TRANSFER',?,?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(),item.product_id,transfer.to_location_id,take,take,layer.unitCostMinor,layer.unitSellingPriceMinor,transferId,generateBatchBarcode(db),layer.sourceSupplierName||null,layer.sourceBatchId||null,layer.sourcePurchaseId||null,layer.sourceSupplierName||null,layer.sourceBatchNumber||null,layer.sourceReceivedAt||null);
              remainingToReceive-=take;
            }
            skipReceived=0;
            if(remainingToReceive<=0)break;
          }
          if(remainingToReceive>0)throw new Error("Transfer batch layers do not cover the received quantity.");
        }else{
          const product=getProduct.get(item.product_id);
          db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode,supplier_name,source_batch_id,source_purchase_id,source_supplier_name,source_batch_number,source_received_at)
            VALUES (?,?,?,'TRANSFER',?,?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(),item.product_id,transfer.to_location_id,qty,qty,item.unit_cost_minor,product.selling_price_minor,transferId,generateBatchBarcode(db),null,null,null,null,null,null);
        }
        db.prepare("UPDATE transfer_items SET received_quantity=received_quantity+? WHERE id=?").run(qty,item.id);
      }
    }
    const pending = db.prepare("SELECT COUNT(*) AS n FROM transfer_items WHERE received_quantity < dispatched_quantity AND transfer_id=?").get(transferId).n;
    const status = pending ? "partially_received" : "received";
    db.prepare("UPDATE transfers SET status=?,received_by=?,received_at=CASE WHEN ?='received' THEN CURRENT_TIMESTAMP ELSE received_at END WHERE id=?")
      .run(status,user.id,status,transferId);
    return { success:true,status };
  });


  const createStockOutTx = db.transaction((user,input) => {
    if(user.role!=="owner") throw new Error("Only the owner can record manual stock out. Use the sale, return or damage workflow for shop operations.");
    const locationId=user.role==="owner"?input.locationId:user.locationId;
    if(!locationId||!getLocation.get(locationId)) throw new Error("Select a valid active stock location.");
    if(user.role!=="owner"&&input.locationId&&input.locationId!==user.locationId) throw new Error("Staff can record stock out only for their assigned shop.");
    if(!Array.isArray(input.items)||input.items.length===0) throw new Error("Stock out must contain at least one item.");
    const reason=String(input.reason||"").trim();
    if(!reason) throw new Error("Enter a reason for stock out.");
    const method=input.removalMethod==="manual"?"manual":"fifo";
    const requestFingerprint=JSON.stringify({requestedBy:user.id,locationId,reason,note:String(input.note||""),method,items:input.items.map(x=>({productId:x.productId,quantity:x.quantity,batchId:x.batchId||null,deviceIds:Array.isArray(x.deviceIds)?[...x.deviceIds].sort():[]}))});
    const idempotencyKey=input.idempotencyKey==null?"":String(input.idempotencyKey).trim();
    if(idempotencyKey){
      if(idempotencyKey.length>160) throw new Error("Stock-out request key is too long.");
      const existing=db.prepare("SELECT id,legacy_metadata_json FROM stock_outs WHERE legacy_source_id=?").get(idempotencyKey);
      if(existing){
        let metadata={};try{metadata=JSON.parse(existing.legacy_metadata_json||"{}");}catch{}
        if(metadata.requestFingerprint!==requestFingerprint) throw new Error("This stock-out request key was already used for a different request.");
        return {stockOutId:existing.id,replayed:true};
      }
    }
    const prepared=input.items.map(entry=>{
      const product=getProduct.get(entry.productId);
      if(!product||product.product_type==="service") throw new Error("Select a valid stock product.");
      if(!Number.isSafeInteger(entry.quantity)||entry.quantity<=0) throw new Error("Stock-out quantity must be a positive whole number.");
      const deviceIds=Array.isArray(entry.deviceIds)?entry.deviceIds:[];
      if(product.product_type==="mobile"){
        if(deviceIds.length!==entry.quantity||deviceIds.some(id=>typeof id!=="string"||!id.trim())||new Set(deviceIds).size!==deviceIds.length) throw new Error("Mobile stock out requires one unique selected IMEI for every unit.");
        const current=getBalance.get(product.id,locationId)?.quantity||0;
        if(current<entry.quantity) throw new Error("Insufficient stock for "+product.id+".");
        if(entry.batchId) throw new Error("Mobile stock out is selected by IMEI; do not choose an accessory batch.");
        const devices=deviceIds.map(deviceId=>{
          const device=db.prepare("SELECT d.* FROM devices d WHERE d.id=? AND d.product_id=? AND d.location_id=? AND d.status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=d.id)").get(deviceId,product.id,locationId);
          if(!device) throw new Error("One or more selected IMEIs are not available at this location.");
          return device;
        });
        const costMinor=devices.reduce((sum,d)=>sum+d.purchase_price_minor,0);if(!Number.isSafeInteger(costMinor))throw new Error("Stock-out cost total exceeds the supported money limit.");
        return {product,quantity:entry.quantity,current,devices,costMinor,layers:devices.map(d=>({batchId:d.batch_id,deviceId:d.id,imei:d.imei,quantity:1,unitCostMinor:d.purchase_price_minor}))};
      }
      if(deviceIds.length) throw new Error("IMEI selection is only valid for mobile products.");
      const current=getBalance.get(product.id,locationId)?.quantity||0;
      if(current<entry.quantity) throw new Error("Insufficient stock for "+product.id+".");
      if(method==="manual"&&(!entry.batchId||typeof entry.batchId!=="string")) throw new Error("Select a specific batch for manual stock removal.");
      if(method==="fifo"&&entry.batchId) throw new Error("A batch can be selected only when manual removal is chosen.");
      const batches=method==="manual"
        ? db.prepare("SELECT * FROM batches WHERE id=? AND product_id=? AND location_id=? AND quantity_remaining>0").all(entry.batchId,product.id,locationId)
        : db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(product.id,locationId);
      let remaining=entry.quantity,costMinor=0;
      const layers=[];
      for(const batch of batches){
        if(remaining<=0) break;
        const take=Math.min(remaining,batch.quantity_remaining);
        costMinor+=take*batch.unit_cost_minor;
        if(!Number.isSafeInteger(costMinor))throw new Error("Stock-out cost total exceeds the supported money limit.");
        layers.push({batchId:batch.id,quantity:take,unitCostMinor:batch.unit_cost_minor});
        remaining-=take;
      }
      if(remaining>0) throw new Error(method==="manual"?"Selected batch does not contain enough stock.":"Stock batches are missing. Reconcile stock before recording stock out.");
      return {product,quantity:entry.quantity,current,costMinor,layers,devices:[]};
    });
    if(new Set(prepared.map(item=>item.product.id)).size!==prepared.length) throw new Error("Add each product only once to a stock-out record.");
    let totalCostMinor=0,totalUnits=0;
    for(const item of prepared){
      totalCostMinor+=item.costMinor;totalUnits+=item.quantity;
      if(!Number.isSafeInteger(totalCostMinor)||!Number.isSafeInteger(totalUnits))throw new Error("Stock-out aggregate exceeds the supported money or quantity limit.");
    }
    const stockOutId=randomUUID();
    db.prepare("INSERT INTO stock_outs(id,location_id,reason,note,removal_method,created_by,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?)")
      .run(stockOutId,locationId,reason,String(input.note||""),method,user.id,idempotencyKey||null,JSON.stringify({requestFingerprint}));
    for(const item of prepared){
      const stockOutItemId=randomUUID();
      if(item.product.product_type==="mobile"){
        const batchCounts=new Map();
        for(const device of item.devices) if(device.batch_id) batchCounts.set(device.batch_id,(batchCounts.get(device.batch_id)||0)+1);
        for(const [batchId,quantity] of batchCounts){const changed=db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=? AND quantity_remaining>=?").run(quantity,batchId,quantity);if(changed.changes!==1)throw new Error("Selected mobile IMEI batch quantity is inconsistent. Reconcile stock before recording stock out.");}
      } else {
        for(const layer of item.layers) db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(layer.quantity,layer.batchId);
      }
      setBalance.run(item.product.id,locationId,item.current-item.quantity);
      db.prepare("INSERT INTO stock_out_items(id,stock_out_id,product_id,quantity,cost_layers_json) VALUES (?,?,?,?,?)")
        .run(stockOutItemId,stockOutId,item.product.id,item.quantity,JSON.stringify(item.layers));
      if(item.product.product_type==="mobile"){
        const insertDevice=db.prepare("INSERT INTO stock_out_device_items(id,stock_out_item_id,device_id,location_id,imei_snapshot,purchase_cost_minor) VALUES (?,?,?,?,?,?)");
        for(const device of item.devices) insertDevice.run(randomUUID(),stockOutItemId,device.id,locationId,device.imei,device.purchase_price_minor);
      }
      insertMovement.run(randomUUID(),item.product.id,locationId,null,item.quantity,"adjustment","stock_out",stockOutId,user.id,reason);
    }
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"stock_out_recorded","stock_out",stockOutId,JSON.stringify({locationId,reason,method,itemCount:prepared.length,totalUnits,costMinor:totalCostMinor}));
    return {stockOutId,replayed:false,totalUnits,costMinor:totalCostMinor};
  });

  function createStockOut(token,input){
    const user=auth.requireSession(token);
    return createStockOutTx(user,input||{});
  }

  const createStockAdjustmentTx=db.transaction((user,input)=>{
    if(user.role!=="owner")throw new Error("Only the owner can record normalized stock adjustments.");
    const locationId=String(input.locationId||"");
    if(!locationId||!getLocation.get(locationId))throw new Error("Select a valid active location.");
    const reason=String(input.reason||"").trim();if(!reason)throw new Error("Enter a stock adjustment reason.");
    if(!Array.isArray(input.items)||!input.items.length)throw new Error("Add at least one adjustment item.");
    if(new Set(input.items.map(x=>x.productId)).size!==input.items.length)throw new Error("Each product can appear only once in an adjustment.");
    const key=String(input.idempotencyKey||"").trim();if(key.length>160)throw new Error("Adjustment request key is too long.");
    const requestFingerprint=JSON.stringify({locationId,reason,note:String(input.note||""),items:input.items.map(x=>({productId:x.productId,quantityDelta:x.quantityDelta,batchId:x.batchId||null,unitCostMinor:x.unitCostMinor??null}))});
    if(key){
      const existing=db.prepare("SELECT id,legacy_metadata_json FROM stock_adjustments WHERE legacy_source_id=?").get(key);
      if(existing){let metadata={};try{metadata=JSON.parse(existing.legacy_metadata_json||"{}");}catch{}if(metadata.requestFingerprint!==requestFingerprint)throw new Error("This adjustment request key was already used for a different request.");return {adjustmentId:existing.id,replayed:true};}
    }
    const prepared=input.items.map(entry=>{
      const product=getProduct.get(entry.productId);if(!product||product.product_type==="service")throw new Error("Select a valid stock product.");
      if(product.product_type==="mobile")throw new Error("Mobile adjustments require IMEI-level device handling and are not enabled in this accessory adjustment flow.");
      if(!Number.isSafeInteger(entry.quantityDelta)||entry.quantityDelta===0)throw new Error("Adjustment quantity must be a non-zero whole number.");
      const before=getBalance.get(product.id,locationId)?.quantity||0,after=before+entry.quantityDelta;
      if(!Number.isSafeInteger(after))throw new Error("Stock adjustment quantity exceeds the supported limit.");
      if(after<0)throw new Error("Stock adjustment cannot make inventory negative.");
      const layers=[];let costMinor=0;
      if(entry.quantityDelta<0){
        const method=entry.batchId?"manual":"fifo";
        const batches=method==="manual"?db.prepare("SELECT * FROM batches WHERE id=? AND product_id=? AND location_id=? AND quantity_remaining>0").all(entry.batchId,product.id,locationId):db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(product.id,locationId);
        let remaining=-entry.quantityDelta;
        for(const batch of batches){if(remaining<=0)break;const take=Math.min(remaining,batch.quantity_remaining);layers.push({batchId:batch.id,quantity:take,unitCostMinor:batch.unit_cost_minor});costMinor+=take*batch.unit_cost_minor;if(!Number.isSafeInteger(costMinor))throw new Error("Stock adjustment cost total exceeds the supported money limit.");remaining-=take;}
        if(remaining>0)throw new Error(method==="manual"?"Selected batch does not contain enough stock.":"Stock batches are missing; reconcile before reducing stock.");
      }else{
        const unitCostMinor=entry.unitCostMinor??product.purchase_price_minor??0;
        if(!Number.isSafeInteger(unitCostMinor)||unitCostMinor<0)throw new Error("Opening adjustment cost must be a valid non-negative amount.");
        costMinor=entry.quantityDelta*unitCostMinor;if(!Number.isSafeInteger(costMinor))throw new Error("Stock adjustment cost total exceeds the supported money limit.");
        layers.push({batchId:null,quantity:entry.quantityDelta,unitCostMinor});
      }
      return {product,before,after,delta:entry.quantityDelta,layers,costMinor};
    });
    let totalCostMinor=0,totalDelta=0;
    for(const item of prepared){
      totalCostMinor+=item.costMinor;totalDelta+=item.delta;
      if(!Number.isSafeInteger(totalCostMinor)||!Number.isSafeInteger(totalDelta))throw new Error("Stock adjustment aggregate exceeds the supported money or quantity limit.");
    }
    const adjustmentId=randomUUID();
    db.prepare("INSERT INTO stock_adjustments(id,location_id,reason,note,created_by,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?)").run(adjustmentId,locationId,reason,String(input.note||""),user.id,key||null,JSON.stringify({requestFingerprint}));
    for(const item of prepared){
      let batchId=null;
      if(item.delta>0){
        db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(item.product.id,locationId);
        db.prepare("INSERT OR IGNORE INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)")
          .run(randomUUID(),locationId,String(item.product.category||"Uncategorized").trim()||"Uncategorized",user.id);
        batchId=randomUUID();
        db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode) VALUES (?,?,?,'ADJUSTMENT',?,?,?,?,?,?)")
          .run(batchId,item.product.id,locationId,item.delta,item.delta,item.layers[0].unitCostMinor,item.product.selling_price_minor,adjustmentId,generateBatchBarcode(db));
      }else{
        for(const layer of item.layers)db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(layer.quantity,layer.batchId);
      }
      setBalance.run(item.product.id,locationId,item.after);
      db.prepare("INSERT INTO stock_adjustment_items(id,adjustment_id,product_id,quantity_before,quantity_after,quantity_delta,batch_id,cost_layers_json) VALUES (?,?,?,?,?,?,?,?)")
        .run(randomUUID(),adjustmentId,item.product.id,item.before,item.after,item.delta,batchId,JSON.stringify(item.layers));
      insertMovement.run(randomUUID(),item.product.id,item.delta<0?locationId:null,item.delta>0?locationId:null,Math.abs(item.delta),"adjustment","stock_adjustment",adjustmentId,user.id,reason);
    }
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"stock_adjustment_recorded","stock_adjustment",adjustmentId,JSON.stringify({locationId,reason,itemCount:prepared.length,netUnits:totalDelta,costMinor:totalCostMinor}));
    return {adjustmentId,replayed:false,itemCount:prepared.length,totalDelta};
  });
  function createStockAdjustment(token,input){return createStockAdjustmentTx(auth.requireSession(token),input||{});}

  function getBatchByBarcode(token,filters={}) {
    const user=auth.requireSession(token),locationId=String(filters.locationId||""),barcode=String(filters.barcode||"").trim().toUpperCase();
    if(!/^[A-Z0-9 .$/+%-]{3,32}$/.test(barcode)) return null;
    if(!locationId||!getLocation.get(locationId)) throw new Error("Select a valid stock location.");
    if(user.role!=="owner"&&user.locationId!==locationId) throw new Error("Staff can scan batch barcodes only at their assigned shop.");
    return db.prepare(`SELECT b.id,b.product_id,p.name AS product_name,p.product_type,b.location_id,b.barcode,b.batch_number,
      b.quantity_remaining,b.unit_selling_price_minor
      FROM batches b JOIN products p ON p.id=b.product_id
      WHERE b.barcode=? AND b.location_id=? AND b.quantity_remaining>0 AND p.is_active=1`).get(barcode,locationId)||null;
  }

  function setBatchBarcode(token,input={}) {
    const user=auth.requireOwner(token),batchId=String(input.batchId||"");
    if(!batchId) throw new Error("Select a valid stock batch.");
    const current=db.prepare("SELECT id,product_id,location_id FROM batches WHERE id=?").get(batchId);
    if(!current) throw new Error("Stock batch was not found.");
    const barcode=assertBatchBarcodeAvailable(db,input.barcode,batchId);
    db.prepare("UPDATE batches SET barcode=? WHERE id=?").run(barcode,batchId);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"batch_barcode_assigned","batch",batchId,JSON.stringify({barcode,productId:current.product_id,locationId:current.location_id}));
    return {batchId,barcode};
  }

  function getTransferDetails(token,transferId){
    const user=auth.requireSession(token);
    const transfer=db.prepare("SELECT t.*,fl.name AS from_location_name,tl.name AS to_location_name FROM transfers t JOIN locations fl ON fl.id=t.from_location_id JOIN locations tl ON tl.id=t.to_location_id WHERE t.id=?").get(transferId);
    if(!transfer||(user.role!=="owner"&&user.locationId!==transfer.from_location_id&&user.locationId!==transfer.to_location_id))throw new Error("Transfer was not found in your permitted locations.");
    const items=db.prepare("SELECT ti.id,ti.product_id,p.name AS product_name,p.product_type,ti.requested_quantity,ti.dispatched_quantity,ti.received_quantity FROM transfer_items ti JOIN products p ON p.id=ti.product_id WHERE ti.transfer_id=? ORDER BY ti.rowid").all(transferId);
    for(const item of items)item.devices=db.prepare("SELECT tdi.device_id,d.imei,tdi.status FROM transfer_device_items tdi JOIN devices d ON d.id=tdi.device_id WHERE tdi.transfer_item_id=? ORDER BY d.imei").all(item.id);
    return {transfer,items};
  }

  function getAvailableBatches(token,filters={}){
    const user=auth.requireSession(token),locationId=String(filters.locationId||""),productId=String(filters.productId||"");
    if(!locationId||!productId) throw new Error("Select a location and product.");
    if(user.role!=="owner"&&user.locationId!==locationId) throw new Error("Staff can view batches only for their assigned shop.");
    if(!getLocation.get(locationId)||!getProduct.get(productId)) throw new Error("Select a valid active location and product.");
    return db.prepare("SELECT id,batch_number,barcode,quantity_remaining,unit_selling_price_minor,received_at FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid")
      .all(productId,locationId).map(batch=>({id:batch.id,batchNumber:batch.batch_number,barcode:batch.barcode,quantityRemaining:batch.quantity_remaining,sellingPriceMinor:batch.unit_selling_price_minor,receivedAt:batch.received_at}));
  }

  return { createStockOut, createStockAdjustment, getAvailableBatches, getBatchByBarcode, setBatchBarcode, getTransferDetails, adjustStock, createTransfer:(token,input)=>{const user=auth.requireSession(token);return createTransfer({...input,user});}, approveTransfer, rejectTransfer, dispatchTransfer, receiveTransfer };
}

module.exports = { createInventoryService };
