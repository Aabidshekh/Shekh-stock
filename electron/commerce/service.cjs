const { randomUUID } = require("node:crypto");
const { allocateCustomerCreditTx } = require("./customer-accounts.cjs");

function normalizeBatchBarcode(value) {
  const code=String(value||"").trim().toUpperCase();
  if(!/^[A-Z0-9 .$/+%-]{3,32}$/.test(code)) throw new Error("Batch barcode must use 3 to 32 Code 39 characters.");
  return code;
}
function batchBarcodeInUse(db,code,excludeBatchId=null) {
  const batch=excludeBatchId
    ? db.prepare("SELECT id FROM batches WHERE barcode=? AND id<>?").get(code,excludeBatchId)
    : db.prepare("SELECT id FROM batches WHERE barcode=?").get(code);
  return Boolean(batch||db.prepare("SELECT id FROM products WHERE barcode=?").get(code));
}
function assertBatchBarcodeAvailable(db,value,excludeBatchId=null) {
  const code=normalizeBatchBarcode(value);
  if(batchBarcodeInUse(db,code,excludeBatchId)) throw new Error("This barcode is already assigned to another product or stock batch.");
  return code;
}
function generateBatchBarcode(db) {
  for(let attempt=0;attempt<12;attempt++){
    const code="SHB"+randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();
    if(!batchBarcodeInUse(db,code)) return code;
  }
  throw new Error("A unique batch barcode could not be generated. Please try again.");
}

function proportionalMinor(totalMinor, numerator, denominator) {
  if(!Number.isSafeInteger(totalMinor)||totalMinor<0||!Number.isSafeInteger(numerator)||numerator<0||
     !Number.isSafeInteger(denominator)||denominator<=0||numerator>denominator) {
    throw new Error("Customer return invoice amount cannot be safely allocated.");
  }
  const scaled=BigInt(totalMinor)*BigInt(numerator);
  const rounded=(scaled*2n+BigInt(denominator))/(2n*BigInt(denominator));
  const result=Number(rounded);
  if(!Number.isSafeInteger(result))throw new Error("Customer return credit exceeds the supported money limit.");
  return result;
}

function createCommerceService(db, auth) {
  // SQLite CURRENT_TIMESTAMP is UTC; the shop UI defines business days in Asia/Kolkata.
  const businessDate = expression => `date(${expression}, '+330 minutes')`;
  const location = db.prepare("SELECT id,type FROM locations WHERE id=? AND is_active=1");
  const product = db.prepare("SELECT * FROM products WHERE id=? AND is_active=1");
  const balance = db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?");
  const setBalance = db.prepare(`INSERT INTO inventory_balances(product_id,location_id,quantity,updated_at)
    VALUES (?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=excluded.quantity,updated_at=CURRENT_TIMESTAMP`);
  const audit = db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)");
  const purchaseHasBillDate = db.prepare("PRAGMA table_info(purchases)").all().some(column => column.name === "supplier_bill_date");
  const movement = db.prepare(`INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,created_by,note)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);

  const createPurchaseTx = db.transaction((user, input) => {
    if (user.role !== "owner") throw new Error("Only the owner can record purchases.");
    const target = location.get(input.locationId);
    if (!target) throw new Error("Select a valid active shop or godown.");
    if (!Array.isArray(input.items) || input.items.length === 0) throw new Error("Purchase must contain at least one item.");
    const supplierBillDate = input.supplierBillDate === undefined || input.supplierBillDate === null || input.supplierBillDate === "" ? null : String(input.supplierBillDate);
    const validBillDate = value => {
      if (value === null) return true;
      const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
      if (!match) return false;
      const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
      const parsed=new Date(Date.UTC(year,month-1,day));
      return parsed.getUTCFullYear()===year && parsed.getUTCMonth()===month-1 && parsed.getUTCDate()===day;
    };
    if (!validBillDate(supplierBillDate)) throw new Error("Supplier bill date must be a valid YYYY-MM-DD date.");
    const prepared = input.items.map(item => {
      const p = product.get(item.productId);
      if (!p || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 ||
          !Number.isSafeInteger(item.unitCostMinor) || item.unitCostMinor < 0) {
        throw new Error("Purchase contains an invalid product, quantity or purchase price.");
      }
      const batchBarcode = item.batchBarcode===undefined||item.batchBarcode===null||String(item.batchBarcode).trim()===""?null:normalizeBatchBarcode(item.batchBarcode);
      const gst = item.gstPercent === undefined ? p.gst_percent : item.gstPercent;
      const unitSellingPriceMinor = item.unitSellingPriceMinor === undefined || item.unitSellingPriceMinor === null
        ? p.selling_price_minor : item.unitSellingPriceMinor;
      if (!Number.isSafeInteger(unitSellingPriceMinor) || unitSellingPriceMinor < 0) throw new Error("Batch selling price is invalid.");
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) throw new Error("GST rate must be between 0 and 100.");
      if (p.product_type === "mobile" && (!Array.isArray(item.imeis) || item.imeis.length !== item.quantity ||
          !Number.isInteger(item.quantity) || item.imeis.some(imei => typeof imei !== "string" || !/^\d{15}$/.test(imei)) ||
          new Set(item.imeis).size !== item.imeis.length)) {
        throw new Error("Every purchased mobile phone must have one unique 15-digit IMEI.");
      }
      const line = item.quantity * item.unitCostMinor;
      if (!Number.isSafeInteger(line)) throw new Error("Purchase line total exceeds the supported money limit.");
      return { ...item, batchBarcode, unitSellingPriceMinor, gst, line };
    });
    const subtotal = prepared.reduce((sum,item)=>sum+item.line,0);
    const tax = prepared.reduce((sum,item)=>sum+Math.round(item.line*item.gst/100),0);
    if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(tax) || !Number.isSafeInteger(subtotal+tax)) throw new Error("Purchase total exceeds the supported money limit.");
    const idempotencyKey = input.idempotencyKey === undefined || input.idempotencyKey === null ? "" : String(input.idempotencyKey).trim();
    if (idempotencyKey.length > 160) throw new Error("Purchase request key is too long.");
    const fingerprint = JSON.stringify({
      locationId: input.locationId,
      createdBy: user.id,
      supplierName: String(input.supplierName || "").trim(),
      purchaseNumber: String(input.purchaseNumber || "").trim(),
      supplierBillDate,
      subtotal,
      tax,
      items: prepared.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        unitCostMinor: item.unitCostMinor,
        unitSellingPriceMinor: item.unitSellingPriceMinor,
        gst: item.gst,
        imeis: Array.isArray(item.imeis) ? [...item.imeis].sort() : [],
        batchNumber: String(item.batchNumber || ""),
        batchBarcode: item.batchBarcode || null
      })).sort((a,b)=>a.productId.localeCompare(b.productId)||a.unitCostMinor-b.unitCostMinor||a.unitSellingPriceMinor-b.unitSellingPriceMinor||a.quantity-b.quantity||a.gst-b.gst||a.batchNumber.localeCompare(b.batchNumber))
    });
    if (idempotencyKey) {
      const existing = db.prepare("SELECT * FROM purchases WHERE idempotency_key=?").get(idempotencyKey);
      if (existing) {
        if (existing.request_fingerprint !== fingerprint) throw new Error("This purchase request key was already used for a different purchase.");
        return { purchaseId: existing.id, purchaseNumber: existing.purchase_number, totalMinor: existing.total_minor, itemCount: db.prepare("SELECT COUNT(*) AS n FROM purchase_items WHERE purchase_id=?").get(existing.id).n, replayed: true };
      }
    }
    const supplierName=String(input.supplierName||"").trim();
    if(supplierName.length>120||(supplierName.length===1))throw new Error("Enter a valid supplier name.");
    let supplierId=null;
    if(supplierName){
      const supplier=db.prepare("SELECT id FROM suppliers WHERE is_active=1 AND lower(trim(name))=lower(trim(?)) ORDER BY created_at LIMIT 1").get(supplierName);
      if(supplier)supplierId=supplier.id;
      else {supplierId=randomUUID();db.prepare("INSERT INTO suppliers(id,name) VALUES (?,?)").run(supplierId,supplierName);}
    }
    const purchaseId = randomUUID();
    const purchaseNumber = String(input.purchaseNumber || "").trim() || "PO-" + Date.now().toString(36).toUpperCase() + "-" + randomUUID().slice(0,6).toUpperCase();
    if (purchaseHasBillDate) {
      db.prepare(`INSERT INTO purchases(id,purchase_number,location_id,supplier_id,supplier_name,subtotal_minor,tax_minor,total_minor,status,created_by,supplier_bill_date)
        VALUES (?,?,?,?,?,?,?,?,'received',?,?)`).run(purchaseId,purchaseNumber,input.locationId,supplierId,supplierName,subtotal,tax,subtotal+tax,user.id,supplierBillDate);
    } else {
      // Older isolated service fixtures may intentionally model schema v42.
      db.prepare(`INSERT INTO purchases(id,purchase_number,location_id,supplier_id,supplier_name,subtotal_minor,tax_minor,total_minor,status,created_by)
        VALUES (?,?,?,?,?,?,?,?,'received',?)`).run(purchaseId,purchaseNumber,input.locationId,supplierId,supplierName,subtotal,tax,subtotal+tax,user.id);
    }
    if (idempotencyKey) db.prepare("UPDATE purchases SET idempotency_key=?,request_fingerprint=? WHERE id=?").run(idempotencyKey,fingerprint,purchaseId);
    for (const item of prepared) {
      db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(item.productId,input.locationId);
      ensureCatalogCategory(user,input.locationId,product.get(item.productId).category||"Uncategorized");
      const batchId = randomUUID(), purchaseItemId = randomUUID();
      const batchBarcode = item.batchBarcode ? assertBatchBarcodeAvailable(db,item.batchBarcode) : generateBatchBarcode(db);
      db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,supplier_name,reference_id,barcode)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(batchId,item.productId,input.locationId,String(item.batchNumber||""),item.quantity,item.quantity,item.unitCostMinor,item.unitSellingPriceMinor,String(input.supplierName||""),purchaseId,batchBarcode);
      db.prepare(`INSERT INTO purchase_items(id,purchase_id,product_id,batch_id,quantity,unit_cost_minor,gst_percent,line_total_minor)
        VALUES (?,?,?,?,?,?,?,?)`).run(purchaseItemId,purchaseId,item.productId,batchId,item.quantity,item.unitCostMinor,item.gst,item.line);
      const current=balance.get(item.productId,input.locationId)?.quantity||0;
      if(!Number.isSafeInteger(current+item.quantity))throw new Error("Location stock exceeds the supported quantity limit.");
      setBalance.run(item.productId,input.locationId,current+item.quantity);
      movement.run(randomUUID(),item.productId,null,input.locationId,item.quantity,"purchase","purchase",purchaseId,user.id,"Purchase received");
      if (product.get(item.productId).product_type === "mobile") {
        for (const imei of item.imeis) {
          db.prepare(`INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor)
            VALUES (?,?,?,?,?,'in_stock',?,?)`).run(randomUUID(),imei,item.productId,input.locationId,batchId,item.unitCostMinor,item.unitSellingPriceMinor);
        }
      }
      db.prepare("UPDATE products SET purchase_price_minor=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(item.unitCostMinor,item.productId);
    }
    audit.run(randomUUID(),user.id,"purchase_received","purchase",purchaseId,JSON.stringify({purchaseNumber,itemCount:prepared.length,totalMinor:subtotal+tax}));
    return {purchaseId,purchaseNumber,totalMinor:subtotal+tax,itemCount:prepared.length};
  });

  const createSaleTx = db.transaction((user, input) => {
    const locationId = user.role === "owner" ? input.locationId : user.locationId;
    if (!locationId || !location.get(locationId)) throw new Error("Your account is not assigned to an active shop.");
    if (user.role !== "owner" && input.locationId && input.locationId !== user.locationId) throw new Error("Staff can sell only from their assigned shop.");
    if (!Array.isArray(input.items) || input.items.length === 0) throw new Error("Sale must contain at least one item.");
    const idempotencyKey=input.idempotencyKey===undefined||input.idempotencyKey===null?"":String(input.idempotencyKey).trim();
    if(idempotencyKey.length>160) throw new Error("Sale request key is too long.");
    const requestFingerprint=JSON.stringify({
      locationId,
      createdBy:user.id,
      invoiceNumber:String(input.invoiceNumber||"").trim(),
      customerName:String(input.customerName||""),
      customerPhone:String(input.customerPhone||""),
      discountMinor:input.discountMinor===undefined?0:input.discountMinor,
      invoiceType:input.invoiceType===undefined||input.invoiceType===null||input.invoiceType===""?"legacy":String(input.invoiceType),
      customerStateCode:String(input.customerStateCode||"").trim(),
      paymentMethod:String(input.paymentMethod||"").trim(),
      paymentReference:String(input.paymentReference||"").trim(),
      items:input.items.map(item=>({
        productId:item?.productId??null,
        quantity:item?.quantity??null,
        unitPriceMinor:item?.unitPriceMinor??null,
        gstPercent:item?.gstPercent??null,
        priceIncludesGst:item?.priceIncludesGst??null,
        deviceId:item?.deviceId??null,
        batchId:item?.batchId??null
      }))
    });
    if(idempotencyKey){
      const existing=db.prepare("SELECT * FROM sales WHERE idempotency_key=?").get(idempotencyKey);
      if(existing?.request_fingerprint!==null&&existing?.request_fingerprint!==undefined){
        if(existing.request_fingerprint!==requestFingerprint) throw new Error("This sale request key was already used for a different sale.");
        return {saleId:existing.id,invoiceNumber:existing.invoice_number,subtotalMinor:existing.subtotal_minor,discountMinor:existing.discount_minor,taxMinor:existing.tax_minor,totalMinor:existing.total_minor,replayed:true};
      }
    }
    const saleId = randomUUID();
    const invoiceNumber = String(input.invoiceNumber||"").trim() || "INV-" + Date.now().toString(36).toUpperCase() + "-" + randomUUID().slice(0,6).toUpperCase();
    const prepared = input.items.map(item => {
      const p=product.get(item.productId);
      if (!p || !Number.isSafeInteger(item.quantity) || item.quantity<=0) throw new Error("Sale contains an invalid product, quantity or price.");
      if (p.product_type==="mobile" && (!item.deviceId || item.quantity!==1)) throw new Error("Each mobile phone sale must include its unique IMEI and quantity must be 1.");
      if (p.product_type!=="mobile" && item.deviceId) throw new Error("IMEI/device selection is only valid for mobile phones.");
      // Staff cannot submit an arbitrary selling price or tax configuration.
      // Their invoice price is always derived from the selected batch/device (or FIFO batch).
      if(user.role!=="owner" && (item.unitPriceMinor!==undefined && item.unitPriceMinor!==null)) {
        throw new Error("Staff cannot override the selling price. Use the saved batch price.");
      }
      if(user.role!=="owner" && (item.gstPercent!==undefined || item.priceIncludesGst!==undefined)) {
        throw new Error("Staff cannot override product GST settings.");
      }
      let unitPriceMinor=item.unitPriceMinor;
      if(user.role!=="owner" || unitPriceMinor===undefined||unitPriceMinor===null){
        if(item.deviceId){
          const device=db.prepare("SELECT selling_price_minor FROM devices WHERE id=? AND product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id)").get(item.deviceId,item.productId,locationId);
          unitPriceMinor=device?.selling_price_minor??p.selling_price_minor;
        }else{
          const batch=item.batchId
            ? db.prepare("SELECT unit_selling_price_minor FROM batches WHERE id=? AND product_id=? AND location_id=? AND quantity_remaining>0").get(item.batchId,item.productId,locationId)
            : db.prepare("SELECT unit_selling_price_minor FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid LIMIT 1").get(item.productId,locationId);
          unitPriceMinor=batch?.unit_selling_price_minor??p.selling_price_minor;
        }
      }
      if(!Number.isSafeInteger(unitPriceMinor)||unitPriceMinor<0) throw new Error("Sale contains an invalid product, quantity or price.");
      const gst=item.gstPercent===undefined?p.gst_percent:item.gstPercent;
      if (!Number.isFinite(gst)||gst<0||gst>100) throw new Error("GST rate must be between 0 and 100.");
      const priceIncludesGst=item.priceIncludesGst===undefined?p.sale_tax_type==="inclusive":item.priceIncludesGst;
      if(typeof priceIncludesGst!=="boolean")throw new Error("Choose whether the selling price includes GST.");
      const line=item.quantity*unitPriceMinor;
      if(!Number.isSafeInteger(line))throw new Error("Sale line total exceeds the supported money limit.");
      return {...item,unitPriceMinor,gst,priceIncludesGst,line,hsnCode:String(p.hsn_code||""),productNameSnapshot:String(p.name||"")};
    });
    const subtotal=prepared.reduce((sum,item)=>sum+item.line,0);
    if(!Number.isSafeInteger(subtotal))throw new Error("Sale subtotal exceeds the supported money limit.");
    const discount=input.discountMinor===undefined?0:input.discountMinor;
    if(user.role!=="owner" && discount!==0) throw new Error("Only the owner can apply a manual sale discount.");
    if (!Number.isSafeInteger(discount)||discount<0||discount>subtotal) throw new Error("Discount must be a valid amount not greater than the subtotal.");
    let allocatedDiscount=0,allocatedSubtotal=0;
    const taxableLines=prepared.map((item,index)=>{
      allocatedSubtotal+=item.line;
      const cumulativeTarget=index===prepared.length-1?discount:Math.round(subtotal?discount*allocatedSubtotal/subtotal:0);
      const share=cumulativeTarget-allocatedDiscount;
      allocatedDiscount=cumulativeTarget;
      return item.line-share;
    });
    const invoiceType=input.invoiceType===undefined||input.invoiceType===null||input.invoiceType===""?"legacy":String(input.invoiceType);
    if(!["gst","non_gst","legacy"].includes(invoiceType)) throw new Error("Choose a valid GST or non-GST invoice type.");
    const locationDetails=db.prepare("SELECT gstin FROM locations WHERE id=? AND is_active=1").get(locationId);
    const sellerGstin=String(locationDetails?.gstin||"").trim().toUpperCase();
    const gstinPattern=/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if(invoiceType==="gst"&&!gstinPattern.test(sellerGstin)) throw new Error("A valid GSTIN must be saved for this shop before creating a GST invoice.");
    const sellerStateCode=gstinPattern.test(sellerGstin)?sellerGstin.slice(0,2):"";
    const customerStateCode=String(input.customerStateCode||sellerStateCode).trim();
    if(customerStateCode&&!/^[0-9]{2}$/.test(customerStateCode)) throw new Error("Customer state code must contain exactly two digits.");
    const paymentMethod=String(input.paymentMethod||"").trim();
    if(paymentMethod&&!["Cash","UPI","Card","Bank Transfer","Credit / Due"].includes(paymentMethod)) throw new Error("Choose a valid payment method.");
    let linkedCustomerId=null;
    if(paymentMethod==="Credit / Due"){
      const customerName=String(input.customerName||"").trim();
      const customerPhone=String(input.customerPhone||"").trim();
      if(customerName.length<2||customerName.length>120)throw new Error("Enter the customer's name to create a credit sale.");
      if(customerPhone.length<7||customerPhone.length>20||!/^[+0-9() -]{7,20}$/.test(customerPhone))throw new Error("Enter a valid customer mobile number for a credit sale.");
      const existingCustomer=db.prepare("SELECT id,is_active FROM customers WHERE phone=?").get(customerPhone);
      if(existingCustomer){
        if(!existingCustomer.is_active)throw new Error("This mobile number belongs to an inactive customer. Ask the owner to review that customer record.");
        linkedCustomerId=existingCustomer.id;
      }else{
        linkedCustomerId=randomUUID();
        db.prepare("INSERT INTO customers(id,name,phone,note) VALUES (?,?,?,?)").run(linkedCustomerId,customerName,customerPhone,"Created from a credit sale");
        audit.run(randomUUID(),user.id,"customer_created_from_credit_sale","customer",linkedCustomerId,JSON.stringify({name:customerName,phone:customerPhone}));
      }
    }
    const paymentReference=String(input.paymentReference||"").trim();
    if(paymentReference.length>120) throw new Error("Payment reference is too long.");
    if(invoiceType==="non_gst") for(const item of prepared){item.gst=0;item.priceIncludesGst=false;}
    const taxLines=prepared.map((item,index)=>{
      const discountedLine=taxableLines[index];
      const taxableLine=item.priceIncludesGst&&item.gst>0?Math.round(discountedLine*100/(100+item.gst)):discountedLine;
      const lineTax=item.priceIncludesGst?discountedLine-taxableLine:Math.round(taxableLine*item.gst/100);
      return {taxableLine,tax:lineTax,total:taxableLine+lineTax};
    });
    const taxableTotal=taxLines.reduce((sum,line)=>sum+line.taxableLine,0);
    const tax=taxLines.reduce((sum,line)=>sum+line.tax,0);
    const total=taxableTotal+tax;
    if(!Number.isSafeInteger(tax)||!Number.isSafeInteger(taxableTotal)||!Number.isSafeInteger(total))throw new Error("Sale total exceeds the supported money limit.");
    if(idempotencyKey){
      const existing=db.prepare("SELECT * FROM sales WHERE idempotency_key=?").get(idempotencyKey);
      if(existing){
        const sameHeader=existing.location_id===locationId && existing.created_by===user.id &&
          existing.customer_name===String(input.customerName||"") && existing.customer_phone===String(input.customerPhone||"") &&
          existing.subtotal_minor===subtotal && existing.discount_minor===discount && existing.tax_minor===tax && existing.total_minor===total && existing.taxable_total_minor===taxableTotal &&
          existing.invoice_type===invoiceType && existing.seller_gstin_snapshot===(invoiceType==="gst"?sellerGstin:null) &&
          existing.customer_state_code===(customerStateCode||null) && existing.payment_method===(paymentMethod||null) &&
          existing.payment_reference===(paymentReference||null) && existing.status==="completed";
        const priorItems=db.prepare("SELECT product_id,device_id,quantity,unit_price_minor,gst_percent,price_includes_gst FROM sale_items WHERE sale_id=? ORDER BY product_id,COALESCE(device_id,''),unit_price_minor,quantity,gst_percent,price_includes_gst").all(existing.id);
        const requestedItems=prepared.map(item=>({product_id:item.productId,device_id:item.deviceId||null,quantity:item.quantity,unit_price_minor:item.unitPriceMinor,gst_percent:item.gst,price_includes_gst:item.priceIncludesGst?1:0})).sort((a,b)=>a.product_id.localeCompare(b.product_id)||(a.device_id||"").localeCompare(b.device_id||"")||a.unit_price_minor-b.unit_price_minor||a.quantity-b.quantity||a.gst_percent-b.gst_percent||a.price_includes_gst-b.price_includes_gst);
        if(!sameHeader||priorItems.length!==requestedItems.length||priorItems.some((item,index)=>item.product_id!==requestedItems[index].product_id||item.device_id!==requestedItems[index].device_id||item.quantity!==requestedItems[index].quantity||item.unit_price_minor!==requestedItems[index].unit_price_minor||item.gst_percent!==requestedItems[index].gst_percent||item.price_includes_gst!==requestedItems[index].price_includes_gst)){
          throw new Error("This sale request key was already used for a different sale.");
        }
        return {saleId:existing.id,invoiceNumber:existing.invoice_number,subtotalMinor:existing.subtotal_minor,discountMinor:existing.discount_minor,taxMinor:existing.tax_minor,totalMinor:existing.total_minor,replayed:true};
      }
    }
    db.prepare(`INSERT INTO sales(id,invoice_number,location_id,customer_name,customer_phone,subtotal_minor,discount_minor,tax_minor,total_minor,taxable_total_minor,status,created_by,idempotency_key,request_fingerprint,completed_at,invoice_type,seller_gstin_snapshot,seller_state_code,customer_state_code,payment_method,payment_reference)
      VALUES (?,?,?,?,?,?,?,?,?,?,'draft',?,?,?,CURRENT_TIMESTAMP,?,?,?,?,?,?)`)
      .run(saleId,invoiceNumber,locationId,String(input.customerName||""),String(input.customerPhone||""),subtotal,discount,tax,total,taxableTotal,user.id,idempotencyKey||null,idempotencyKey?requestFingerprint:null,invoiceType,invoiceType==="gst"?sellerGstin:null,sellerStateCode||null,customerStateCode||null,paymentMethod||null,paymentReference||null);
    if(linkedCustomerId)db.prepare("UPDATE sales SET customer_id=? WHERE id=?").run(linkedCustomerId,saleId);
    for (const [itemIndex,item] of prepared.entries()) {
      const current=balance.get(item.productId,locationId)?.quantity||0;
      if (current<item.quantity) throw new Error("Insufficient stock for product: "+product.get(item.productId).name);
      let unitCost=0,costTotalMinor=0;
      const costLayers=[];
      if (item.deviceId) {
        const device=db.prepare("SELECT * FROM devices WHERE id=? AND product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id)").get(item.deviceId,item.productId,locationId);
        if (!device) throw new Error("Selected IMEI is not available at this shop.");
        unitCost=device.purchase_price_minor;
        costTotalMinor=unitCost;
        const sourceBatch=device.batch_id?db.prepare("SELECT * FROM batches WHERE id=?").get(device.batch_id):null;
        const sourcePurchase=sourceBatch?db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(sourceBatch.id):null;
        costLayers.push({quantity:1,unitCostMinor:unitCost,sourceBatchId:sourceBatch?.source_batch_id||sourceBatch?.id||null,
          sourcePurchaseId:sourceBatch?.source_purchase_id||sourcePurchase?.id||(sourceBatch&&db.prepare("SELECT id FROM purchases WHERE id=?").get(sourceBatch.reference_id)?sourceBatch.reference_id:null),
          sourceSupplierName:sourceBatch?.source_supplier_name||sourceBatch?.supplier_name||null,
          sourceBatchNumber:sourceBatch?.source_batch_number||sourceBatch?.batch_number||null,
          sourceReceivedAt:sourceBatch?.source_received_at||sourceBatch?.received_at||null});
        db.prepare("UPDATE devices SET status='sold',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.id);
        if (device.batch_id) db.prepare("UPDATE batches SET quantity_remaining=MAX(0,quantity_remaining-1) WHERE id=?").run(device.batch_id);
      } else {
        let remaining=item.quantity;
        const batches=db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(item.productId,locationId);
        // A single invoice line has one selling price. Never silently consume a
        // second FIFO layer with a different saved price under the first layer's price.
        if(!item.batchId){
          const firstLayer=batches[0];
          let pricedAvailable=0;
          for(const batch of batches){
            if(batch.unit_selling_price_minor!==firstLayer?.unit_selling_price_minor)break;
            pricedAvailable+=batch.quantity_remaining;
          }
          if(remaining>pricedAvailable)throw new Error("FIFO stock crosses a different batch selling price. Split this product into separate batch-priced invoice lines.");
        }
        for (const batch of batches) {
          if (remaining<=0) break;
          const take=Math.min(remaining,batch.quantity_remaining);
          if (item.batchId && batch.id!==item.batchId) continue;
          db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(take,batch.id);
          const layerCost=take*batch.unit_cost_minor;
          costTotalMinor+=layerCost;
          if(!Number.isSafeInteger(costTotalMinor))throw new Error("Sale cost total exceeds the supported money limit.");
          const purchaseSource=db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(batch.id);
          costLayers.push({quantity:take,unitCostMinor:batch.unit_cost_minor,sourceBatchId:batch.source_batch_id||batch.id,
            sourcePurchaseId:batch.source_purchase_id||purchaseSource?.id||(db.prepare("SELECT id FROM purchases WHERE id=?").get(batch.reference_id)?batch.reference_id:null),
            sourceSupplierName:batch.source_supplier_name||batch.supplier_name||null,
            sourceBatchNumber:batch.source_batch_number||batch.batch_number||null,
            sourceReceivedAt:batch.source_received_at||batch.received_at||null});
          remaining -= take;
        }
        if (remaining>0) {
          if (item.batchId) throw new Error("Selected batch does not contain enough stock.");
          throw new Error("Stock batches are missing for this product. Reconcile opening stock before sale.");
        }
        unitCost=Math.round(costTotalMinor/item.quantity);
        if(!Number.isSafeInteger(unitCost))throw new Error("Sale unit cost exceeds the supported money limit.");
      }
      const lineTotal=taxLines[itemIndex].total;
      db.prepare(`INSERT INTO sale_items(id,sale_id,product_id,device_id,quantity,unit_price_minor,unit_cost_minor,cost_total_minor,cost_layers_json,gst_percent,line_total_minor,taxable_line_minor,price_includes_gst,hsn_snapshot,product_name_snapshot)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(),saleId,item.productId,item.deviceId||null,item.quantity,item.unitPriceMinor,unitCost,costTotalMinor,JSON.stringify(costLayers),item.gst,lineTotal,taxLines[itemIndex].taxableLine,item.priceIncludesGst?1:0,item.hsnCode,item.productNameSnapshot);
      setBalance.run(item.productId,locationId,current-item.quantity);
      movement.run(randomUUID(),item.productId,locationId,null,item.quantity,"sale","sale",saleId,user.id,"Sale completed");
    }
    db.prepare("UPDATE sales SET status='completed' WHERE id=?").run(saleId);
    if(linkedCustomerId&&total>0){
      const entryId=randomUUID(),entryDate=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
      const entryFingerprint=JSON.stringify({saleId,customerId:linkedCustomerId,locationId,amountMinor:total});
      db.prepare("INSERT INTO customer_account_entries(id,customer_id,location_id,entry_type,direction,amount_minor,entry_date,reference,note,source_type,source_id,idempotency_key,request_fingerprint,created_by) VALUES (?,?,?,'sale','debit',?,?,?,?,?,?,?,?,?)")
        .run(entryId,linkedCustomerId,locationId,total,entryDate,invoiceNumber,"Unpaid sale invoice "+invoiceNumber,"sale",saleId,"sale:"+saleId,entryFingerprint,user.id);
      audit.run(randomUUID(),user.id,"customer_sale_due_created","customer_account_entry",entryId,JSON.stringify({customerId:linkedCustomerId,saleId,invoiceNumber,amountMinor:total}));
    }
    audit.run(randomUUID(),user.id,"sale_completed","sale",saleId,JSON.stringify({invoiceNumber,itemCount:prepared.length,totalMinor:total}));
    return {saleId,invoiceNumber,subtotalMinor:subtotal,discountMinor:discount,taxMinor:tax,totalMinor:total};
  });

  const createReturnTx = db.transaction((user,input) => {
    const sale=db.prepare("SELECT * FROM sales WHERE id=? AND status='completed'").get(input.saleId);
    if(!sale) throw new Error("Completed sale not found.");
    if(user.role!=="owner" && user.locationId!==sale.location_id) throw new Error("Staff can return items only for their assigned shop.");
    if(!Array.isArray(input.items)||input.items.length===0) throw new Error("Select at least one item to return.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();
    if(idempotencyKey.length>160)throw new Error("Customer return request key is too long.");
    const normalizedItems=input.items.map(entry=>({
      saleItemId:entry.saleItemId,
      quantity:entry.quantity,
      deviceId:entry.deviceId||null,
      condition:entry.condition||"good"
    }));
    if(new Set(normalizedItems.map(entry=>entry.saleItemId)).size!==normalizedItems.length) throw new Error("Each sold invoice line can appear only once in a customer return.");
    if(normalizedItems.some(entry=>!["good","damaged"].includes(entry.condition)))throw new Error("Choose whether each returned item is good or damaged.");
    const hasDamagedItems=normalizedItems.some(entry=>entry.condition==="damaged");
    const fingerprintItems=normalizedItems.map(({condition,...entry})=>hasDamagedItems?{...entry,condition}:entry)
      .sort((a,b)=>String(a.saleItemId).localeCompare(String(b.saleItemId)));
    const requestFingerprint=JSON.stringify({saleId:sale.id,reason:String(input.reason||""),items:fingerprintItems});
    if(idempotencyKey){
      const existing=db.prepare("SELECT id,return_number,legacy_metadata_json FROM sale_returns WHERE legacy_source_id=?").get(idempotencyKey);
      if(existing){
        let metadata={};try{metadata=JSON.parse(existing.legacy_metadata_json||"{}");}catch{}
        if(metadata.requestFingerprint!==requestFingerprint)throw new Error("This customer return request key was already used for a different return.");
        const counts=db.prepare("SELECT COALESCE(SUM(CASE WHEN item_condition='good' THEN quantity ELSE 0 END),0) AS goodItemCount,COALESCE(SUM(CASE WHEN item_condition='damaged' THEN quantity ELSE 0 END),0) AS damagedItemCount,COUNT(*) AS itemCount FROM sale_return_items WHERE return_id=?").get(existing.id);
        return {returnId:existing.id,returnNumber:existing.return_number,replayed:true,itemCount:counts.itemCount,goodItemCount:counts.goodItemCount,damagedItemCount:counts.damagedItemCount};
      }
    }
    const returnId=randomUUID(), returnNumber=String(input.returnNumber||"").trim()||"RET-"+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,6).toUpperCase();
    db.prepare("INSERT INTO sale_returns(id,return_number,sale_id,location_id,reason,created_by,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?)")
      .run(returnId,returnNumber,sale.id,sale.location_id,String(input.reason||""),user.id,idempotencyKey||null,JSON.stringify({requestFingerprint}));
    let goodItemCount=0,damagedItemCount=0,returnCreditMinor=0;
    for(const entry of normalizedItems){
      const sold=db.prepare("SELECT si.*,p.product_type FROM sale_items si JOIN products p ON p.id=si.product_id WHERE si.id=? AND si.sale_id=?").get(entry.saleItemId,sale.id);
      if(!sold||!Number.isSafeInteger(entry.quantity)||entry.quantity<=0) throw new Error("Invalid return item or quantity.");
      db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(sold.product_id,sale.location_id);
      ensureCatalogCategory(user,sale.location_id,product.get(sold.product_id).category||"Uncategorized");
      const already=db.prepare("SELECT COALESCE(SUM(quantity),0) AS q FROM sale_return_items WHERE sale_item_id=?").get(sold.id).q;
      if(!Number.isSafeInteger(already+entry.quantity)||already+entry.quantity>sold.quantity) throw new Error("Return quantity cannot exceed the quantity sold.");
      if(sale.customer_id){
        if(!Number.isSafeInteger(sold.line_total_minor)||sold.line_total_minor<0)throw new Error("Original invoice line amount is invalid for customer return credit.");
        const priorCredit=proportionalMinor(sold.line_total_minor,already,sold.quantity);
        const cumulativeCredit=proportionalMinor(sold.line_total_minor,already+entry.quantity,sold.quantity);
        returnCreditMinor+=cumulativeCredit-priorCredit;
        if(!Number.isSafeInteger(returnCreditMinor))throw new Error("Customer return credit exceeds the supported money limit.");
      }
      const damaged=entry.condition==="damaged";
      let saleCostLayers=[];
      try{saleCostLayers=JSON.parse(sold.cost_layers_json||"[]");}catch{}
      const saleCostLayerTotal=Array.isArray(saleCostLayers)?saleCostLayers.reduce((sum,layer)=>sum+layer.quantity*layer.unitCostMinor,0):NaN;
      const validSaleCostLayers=Array.isArray(saleCostLayers)&&saleCostLayers.length>0&&
        saleCostLayers.every(layer=>Number.isSafeInteger(layer.quantity)&&layer.quantity>0&&Number.isSafeInteger(layer.unitCostMinor)&&layer.unitCostMinor>=0)&&
        saleCostLayers.reduce((sum,layer)=>sum+layer.quantity,0)===sold.quantity&&
        Number.isSafeInteger(saleCostLayerTotal)&&
        (sold.cost_total_minor==null||saleCostLayerTotal===sold.cost_total_minor)&&
        Math.round(saleCostLayerTotal/sold.quantity)===sold.unit_cost_minor;
      if(!validSaleCostLayers)saleCostLayers=[{quantity:sold.quantity,unitCostMinor:sold.unit_cost_minor??0}];
      let skipQuantity=already,remainingCostQuantity=entry.quantity,returnCostTotalMinor=0;
      const returnCostLayers=[];
      for(const layer of saleCostLayers){
        if(skipQuantity>=layer.quantity){skipQuantity-=layer.quantity;continue;}
        const available=layer.quantity-skipQuantity;
        const take=Math.min(remainingCostQuantity,available);
        if(take>0){
          const layerCost=take*layer.unitCostMinor;
          returnCostTotalMinor+=layerCost;
          if(!Number.isSafeInteger(returnCostTotalMinor))throw new Error(damaged?"Customer return damage cost exceeds the supported money limit.":"Customer return cost exceeds the supported money limit.");
          returnCostLayers.push({quantity:take,unitCostMinor:layer.unitCostMinor,sourceBatchId:layer.sourceBatchId||null,
            sourcePurchaseId:layer.sourcePurchaseId||null,sourceSupplierName:layer.sourceSupplierName||null,
            sourceBatchNumber:layer.sourceBatchNumber||null,sourceReceivedAt:layer.sourceReceivedAt||null});
          remainingCostQuantity-=take;
        }
        skipQuantity=0;
        if(remainingCostQuantity<=0)break;
      }
      if(remainingCostQuantity>0)throw new Error("Original sale cost layers do not cover the returned quantity.");
      const returnUnitCostMinor=Math.round(returnCostTotalMinor/entry.quantity);
      if(!Number.isSafeInteger(returnUnitCostMinor))throw new Error("Customer return unit cost exceeds the supported money limit.");
      if(sold.product_type==="mobile"){
        if(entry.quantity!==1||!sold.device_id||entry.deviceId!==sold.device_id) throw new Error("Mobile return must match the original sold IMEI.");
        const device=db.prepare("SELECT * FROM devices WHERE id=? AND status='sold'").get(sold.device_id);
        if(!device) throw new Error("This IMEI has already been returned or is not marked sold.");
        if(damaged){
          db.prepare("UPDATE devices SET status='damaged',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.id);
        }else{
          db.prepare("UPDATE devices SET status='returned',location_id=?,selling_price_minor=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(sale.location_id,sold.unit_price_minor,device.id);
          if(device.batch_id) db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining+1 WHERE id=?").run(device.batch_id);
        }
      } else if(!damaged){
        for(const layer of returnCostLayers){
          const batchId=randomUUID();
          db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,reference_id,barcode,supplier_name,source_batch_id,source_purchase_id,source_supplier_name,source_batch_number,source_received_at)
            VALUES (?,?,?,'RETURN',?,?,?,?,?,?,?,?,?,?,?,?)`).run(batchId,sold.product_id,sale.location_id,layer.quantity,layer.quantity,layer.unitCostMinor,sold.unit_price_minor,returnId,generateBatchBarcode(db),layer.sourceSupplierName||null,layer.sourceBatchId||null,layer.sourcePurchaseId||null,layer.sourceSupplierName||null,layer.sourceBatchNumber||null,layer.sourceReceivedAt||null);
        }
      }
      const returnItemId=randomUUID();
      db.prepare("INSERT INTO sale_return_items(id,return_id,sale_item_id,product_id,device_id,quantity,unit_cost_minor,cost_total_minor,item_condition) VALUES (?,?,?,?,?,?,?,?,?)")
        .run(returnItemId,returnId,sold.id,sold.product_id,sold.device_id,entry.quantity,returnUnitCostMinor,returnCostTotalMinor,entry.condition);
      if(damaged){
        const damageId=randomUUID(),damageNumber="DMG-"+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,6).toUpperCase();
        const damageReason="Customer return damaged: "+String(input.reason||"Item received damaged");
        const damageTotalCost=returnCostTotalMinor;
        if(!Number.isSafeInteger(damageTotalCost))throw new Error("Customer return damage cost exceeds the supported money limit.");
        db.prepare("INSERT INTO damage_records(id,damage_number,location_id,product_id,device_id,quantity,unit_cost_minor,total_cost_minor,reason,created_by,sale_return_id,sale_return_item_id,source_layers_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .run(damageId,damageNumber,sale.location_id,sold.product_id,sold.device_id,entry.quantity,returnUnitCostMinor,damageTotalCost,damageReason,user.id,returnId,returnItemId,JSON.stringify(returnCostLayers));
        damagedItemCount++;
      }else{
        const current=balance.get(sold.product_id,sale.location_id)?.quantity||0;
        if(!Number.isSafeInteger(current+entry.quantity))throw new Error("Returned stock exceeds the supported quantity limit.");
        setBalance.run(sold.product_id,sale.location_id,current+entry.quantity);
        movement.run(randomUUID(),sold.product_id,null,sale.location_id,entry.quantity,"return","sale_return",returnId,user.id,"Customer return");
        goodItemCount++;
      }
    }
    if(sale.customer_id&&returnCreditMinor>0){
      const entryId=randomUUID(),entryDate=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
      const entryFingerprint=JSON.stringify({saleReturnId:returnId,saleId:sale.id,customerId:sale.customer_id,locationId:sale.location_id,amountMinor:returnCreditMinor});
      db.prepare("INSERT INTO customer_account_entries(id,customer_id,location_id,entry_type,direction,amount_minor,entry_date,reference,note,source_type,source_id,idempotency_key,request_fingerprint,created_by) VALUES (?,?,?,'sale_return','credit',?,?,?,?,?,?,?,?,?)")
        .run(entryId,sale.customer_id,sale.location_id,returnCreditMinor,entryDate,returnNumber,"Credit note for returned items on invoice "+sale.invoice_number,"sale_return",returnId,"sale-return:"+returnId,entryFingerprint,user.id);
      const saleDebit=db.prepare("SELECT id FROM customer_account_entries WHERE source_type='sale' AND source_id=? AND entry_type='sale' AND direction='debit'").get(sale.id);
      if(saleDebit)allocateCustomerCreditTx(db,{creditEntryId:entryId,debitEntryId:saleDebit.id,amountMinor:returnCreditMinor,allocationType:"sale_return",createdBy:user.id});
      audit.run(randomUUID(),user.id,"customer_sale_return_credit_created","customer_account_entry",entryId,JSON.stringify({customerId:sale.customer_id,saleId:sale.id,returnId,returnNumber,amountMinor:returnCreditMinor}));
    }
    audit.run(randomUUID(),user.id,"customer_return_received","sale_return",returnId,JSON.stringify({saleId:sale.id,itemCount:normalizedItems.length,goodItemCount,damagedItemCount,customerCreditMinor:returnCreditMinor}));
    return {returnId,returnNumber,status:"recorded",goodItemCount,damagedItemCount,customerCreditMinor:returnCreditMinor};
  });

  const createDamageTx = db.transaction((user,input) => {
    const locationId=user.role==="owner"?input.locationId:user.locationId;
    if(!locationId||!location.get(locationId)) throw new Error("Select a valid assigned shop or godown.");
    if(user.role!=="owner"&&input.locationId&&input.locationId!==user.locationId) throw new Error("Staff can record damage only at their assigned shop.");
    const p=product.get(input.productId);
    if(!p||!Number.isSafeInteger(input.quantity)||input.quantity<=0) throw new Error("Invalid damaged product or quantity.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();
    if(idempotencyKey.length>160) throw new Error("Damage request key is too long.");
    const reason=String(input.reason||"");
    const requestFingerprint=JSON.stringify({locationId,productId:p.id,quantity:input.quantity,deviceId:input.deviceId||null,reason,createdBy:user.id});
    if(idempotencyKey){
      const existing=db.prepare("SELECT id,damage_number,quantity,request_fingerprint FROM damage_records WHERE idempotency_key=?").get(idempotencyKey);
      if(existing){
        if(existing.request_fingerprint!==requestFingerprint) throw new Error("This damage request key was already used for a different write-off.");
        return {damageId:existing.id,damageNumber:existing.damage_number,quantity:existing.quantity,replayed:true};
      }
    }
    const current=balance.get(p.id,locationId)?.quantity||0;
    if(current<input.quantity) throw new Error("Insufficient stock to record this damage.");
    let unitCost=0,totalCost=0;const damageLayers=[];
    if(p.product_type==="mobile"){
      if(input.quantity!==1||!input.deviceId) throw new Error("Damaged mobile phones must be selected by IMEI.");
      const device=db.prepare("SELECT * FROM devices WHERE id=? AND product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id)").get(input.deviceId,p.id,locationId);
      if(!device) throw new Error("Selected IMEI is not available at this location.");
      unitCost=device.purchase_price_minor;
      totalCost=unitCost*input.quantity;
      const sourceBatch=device.batch_id?db.prepare("SELECT * FROM batches WHERE id=?").get(device.batch_id):null;
      const sourcePurchase=sourceBatch?db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(sourceBatch.id):null;
      damageLayers.push({quantity:1,unitCostMinor:unitCost,sourceBatchId:sourceBatch?.source_batch_id||sourceBatch?.id||null,
        sourcePurchaseId:sourceBatch?.source_purchase_id||sourcePurchase?.id||(sourceBatch&&db.prepare("SELECT id FROM purchases WHERE id=?").get(sourceBatch.reference_id)?sourceBatch.reference_id:null),
        sourceSupplierName:sourceBatch?.source_supplier_name||sourceBatch?.supplier_name||null,
        sourceBatchNumber:sourceBatch?.source_batch_number||sourceBatch?.batch_number||null,
        sourceReceivedAt:sourceBatch?.source_received_at||sourceBatch?.received_at||null});
      db.prepare("UPDATE devices SET status='damaged',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.id);
      if(device.batch_id) db.prepare("UPDATE batches SET quantity_remaining=MAX(0,quantity_remaining-1) WHERE id=?").run(device.batch_id);
    } else {
      let remaining=input.quantity,cost=0;
      const batches=db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,rowid").all(p.id,locationId);
      for(const batch of batches){if(remaining<=0)break;const take=Math.min(remaining,batch.quantity_remaining);db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(take,batch.id);cost+=take*batch.unit_cost_minor;if(!Number.isSafeInteger(cost))throw new Error("Damage cost total exceeds the supported money limit.");
        const purchaseSource=db.prepare("SELECT p.id FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.batch_id=?").get(batch.id);
        damageLayers.push({quantity:take,unitCostMinor:batch.unit_cost_minor,sourceBatchId:batch.source_batch_id||batch.id,
          sourcePurchaseId:batch.source_purchase_id||purchaseSource?.id||(db.prepare("SELECT id FROM purchases WHERE id=?").get(batch.reference_id)?batch.reference_id:null),
          sourceSupplierName:batch.source_supplier_name||batch.supplier_name||null,
          sourceBatchNumber:batch.source_batch_number||batch.batch_number||null,
          sourceReceivedAt:batch.source_received_at||batch.received_at||null});
        remaining-=take;}
      if(remaining>0) throw new Error("Stock batches are missing. Reconcile opening stock before recording damage.");
      totalCost=cost;
      unitCost=Math.round(cost/input.quantity);
    }
    setBalance.run(p.id,locationId,current-input.quantity);
    const damageId=randomUUID(),damageNumber="DMG-"+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,6).toUpperCase();
    db.prepare("INSERT INTO damage_records(id,damage_number,location_id,product_id,device_id,quantity,unit_cost_minor,total_cost_minor,reason,created_by,idempotency_key,request_fingerprint,source_layers_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(damageId,damageNumber,locationId,p.id,input.deviceId||null,input.quantity,unitCost,totalCost,reason,user.id,idempotencyKey||null,idempotencyKey?requestFingerprint:null,JSON.stringify(damageLayers));
    movement.run(randomUUID(),p.id,locationId,null,input.quantity,"damage","damage",damageId,user.id,reason||"Damaged stock");
    audit.run(randomUUID(),user.id,"stock_damaged","damage",damageId,JSON.stringify({productId:p.id,quantity:input.quantity,unitCostMinor:unitCost}));
    return {damageId,damageNumber,quantity:input.quantity,replayed:false};
  });

  const createReplacementTx = db.transaction((user,input) => {
    if(user.role!=="owner") throw new Error("Only the owner can record company replacement receipts.");
    if (!input || typeof input.damageRecordId !== "string" || !input.damageRecordId.trim()) {
      throw new Error("Select the damage record being replaced.");
    }
    const damage=db.prepare("SELECT * FROM damage_records WHERE id=?").get(input.damageRecordId);
    if(!damage) throw new Error("Damage record was not found.");
    const locationId=user.role==="owner"?(input.locationId||damage.location_id):user.locationId;
    if(!locationId||locationId!==damage.location_id||!location.get(locationId)) {
      throw new Error("Replacement must be received at the same active location as its damage record.");
    }
    const p=product.get(damage.product_id);
    if(!p) throw new Error("The damaged product is no longer active.");
    db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(p.id,locationId);
    ensureCatalogCategory(user,locationId,p.category||"Uncategorized");
    const quantity=input.quantity;
    if(!Number.isSafeInteger(quantity)||quantity<=0) throw new Error("Enter a valid replacement quantity.");
    const imei=input.imei===undefined||input.imei===null?"":String(input.imei).trim();
    if(p.product_type==="mobile"&&(quantity!==1||!/^[0-9]{15}$/.test(imei))) {
      throw new Error("A mobile replacement must have quantity 1 and a new 15-digit IMEI.");
    }
    if(p.product_type!=="mobile"&&imei) throw new Error("IMEI is only accepted for mobile replacement items.");
    const unitCostMinor=input.unitCostMinor;
    if(!Number.isSafeInteger(unitCostMinor)||unitCostMinor<0) throw new Error("Enter a valid replacement cost.");
    const sellingPriceMinor=input.unitSellingPriceMinor===undefined||input.unitSellingPriceMinor===null
      ? p.selling_price_minor : input.unitSellingPriceMinor;
    if(!Number.isSafeInteger(sellingPriceMinor)||sellingPriceMinor<0) throw new Error("Replacement selling price is invalid.");
    if(!Number.isSafeInteger(quantity*unitCostMinor)||!Number.isSafeInteger(quantity*sellingPriceMinor))throw new Error("Replacement total exceeds the supported money limit.");
    const companyName=String(input.companyName||"").trim();
    const note=String(input.note||"").trim();
    if(companyName.length>120||note.length>200) throw new Error("Company name or note is too long.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();
    if(idempotencyKey.length>160) throw new Error("Replacement request key is too long.");
    const fingerprint=JSON.stringify({damageRecordId:damage.id,locationId,quantity,imei,unitCostMinor,sellingPriceMinor,companyName,note,createdBy:user.id});
    if(idempotencyKey){
      const existing=db.prepare("SELECT * FROM replacement_receipts WHERE idempotency_key=?").get(idempotencyKey);
      if(existing){
        if(existing.request_fingerprint!==fingerprint) throw new Error("This replacement request key was already used for a different receipt.");
        return {replacementId:existing.id,replacementNumber:existing.replacement_number,quantity:existing.quantity,replayed:true};
      }
    }
    const alreadyReceived=db.prepare("SELECT COALESCE(SUM(quantity),0) AS quantity FROM replacement_receipts WHERE damage_record_id=?").get(damage.id).quantity;
    if(alreadyReceived+quantity>damage.quantity) throw new Error("Replacement quantity cannot exceed the damaged quantity still pending.");
    if(p.product_type==="mobile"&&db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)) {
      throw new Error("This IMEI already exists. Enter the new replacement phone's unique IMEI.");
    }
    const replacementId=randomUUID();
    const replacementNumber="REP-"+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,6).toUpperCase();
    let damageLayers=[];try{damageLayers=JSON.parse(damage.source_layers_json||"[]");}catch{damageLayers=[];}
    const replacementLayers=[];let skip=alreadyReceived,remainingReplacement=quantity;
    if(Array.isArray(damageLayers)){
      for(const layer of damageLayers){
        if(!Number.isSafeInteger(layer.quantity)||layer.quantity<=0)continue;
        if(skip>=layer.quantity){skip-=layer.quantity;continue;}
        const available=layer.quantity-skip,take=Math.min(remainingReplacement,available);skip=0;
        if(take>0){replacementLayers.push({...layer,quantity:take});remainingReplacement-=take;}
        if(remainingReplacement<=0)break;
      }
    }
    if(remainingReplacement>0)replacementLayers.push({quantity:remainingReplacement,sourceBatchId:null,sourcePurchaseId:null,sourceSupplierName:null,sourceBatchNumber:null,sourceReceivedAt:null});
    const replacementBatchIds=[];
    for(const layer of replacementLayers){
      const batchId=randomUUID();replacementBatchIds.push(batchId);
      db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,supplier_name,reference_id,barcode,source_batch_id,source_purchase_id,source_supplier_name,source_batch_number,source_received_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(batchId,p.id,locationId,replacementNumber,layer.quantity,layer.quantity,unitCostMinor,sellingPriceMinor,companyName,replacementId,generateBatchBarcode(db),layer.sourceBatchId||null,layer.sourcePurchaseId||null,layer.sourceSupplierName||null,layer.sourceBatchNumber||null,layer.sourceReceivedAt||null);
    }
    const batchId=replacementBatchIds[0];
    let deviceId=null;
    if(p.product_type==="mobile"){
      deviceId=randomUUID();
      db.prepare(`INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor)
        VALUES (?,?,?,?,?,'in_stock',?,?)`).run(deviceId,imei,p.id,locationId,batchId,unitCostMinor,sellingPriceMinor);
    }
    db.prepare(`INSERT INTO replacement_receipts(id,replacement_number,damage_record_id,location_id,product_id,device_id,quantity,unit_cost_minor,company_name,note,idempotency_key,request_fingerprint,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(replacementId,replacementNumber,damage.id,locationId,p.id,deviceId,quantity,unitCostMinor,companyName,note,idempotencyKey||null,idempotencyKey?fingerprint:null,user.id);
    const current=balance.get(p.id,locationId)?.quantity||0;
    if(!Number.isSafeInteger(current+quantity))throw new Error("Replacement stock exceeds the supported quantity limit.");
    setBalance.run(p.id,locationId,current+quantity);
    movement.run(randomUUID(),p.id,null,locationId,quantity,"replacement","replacement",replacementId,user.id,note||"Company replacement received");
    audit.run(randomUUID(),user.id,"replacement_received","replacement",replacementId,JSON.stringify({
      damageRecordId:damage.id,productId:p.id,quantity,unitCostMinor,deviceId,imei:imei||null,companyName
    }));
    return {replacementId,replacementNumber,quantity,deviceId,replayed:false};
  });

  function createReplacement(token,input) {
    const user=auth.requireSession(token);
    return createReplacementTx(user,input||{});
  }

  function normalizeCategoryName(value) {
    const name=String(value||"").trim().replace(/\s+/g," ");
    if(name.length<1||name.length>100) throw new Error("Category name must contain 1 to 100 characters.");
    return name;
  }
  function ensureCatalogCategory(user,locationId,value) {
    const target=location.get(locationId);
    if(!target) throw new Error("Select a valid active location.");
    const name=normalizeCategoryName(value);
    const existing=db.prepare("SELECT id,name FROM catalog_categories WHERE location_id=? AND lower(trim(name))=lower(trim(?))").get(locationId,name);
    if(existing)return existing;
    const id=randomUUID();
    db.prepare("INSERT INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)").run(id,locationId,name,user.id);
    audit.run(randomUUID(),user.id,"catalog_category_created","catalog_category",id,JSON.stringify({locationId,name}));
    return {id,name};
  }
  function listCatalogCategories(token,locationId) {
    auth.requireOwner(token);
    if(locationId&&!location.get(locationId)) throw new Error("Select a valid active location.");
    return db.prepare(`SELECT c.id,c.location_id,c.name,l.name AS location_name,
      (SELECT COUNT(*) FROM product_location_catalog plc JOIN products p ON p.id=plc.product_id
        WHERE plc.location_id=c.location_id AND p.is_active=1 AND lower(trim(COALESCE(p.category,'')))=lower(trim(c.name))) AS linked_products
      FROM catalog_categories c JOIN locations l ON l.id=c.location_id
      WHERE l.is_active=1 AND (? IS NULL OR c.location_id=?)
      ORDER BY l.name,lower(c.name),c.id`).all(locationId||null,locationId||null);
  }
  function syncCatalogCategories(token,entries=[]) {
    const user=auth.requireOwner(token);
    if(!Array.isArray(entries)||entries.length>1000) throw new Error("Category sync must contain at most 1,000 location/category pairs.");
    const sync=db.transaction(()=>{
      let created=0;
      for(const entry of entries){
        if(!entry||typeof entry!=="object")continue;
        const target=location.get(String(entry.locationId||""));
        if(!target)continue;
        const name=normalizeCategoryName(entry.name);
        const result=db.prepare("INSERT OR IGNORE INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)")
          .run(randomUUID(),entry.locationId,name,user.id);
        created+=result.changes;
      }
      if(created)audit.run(randomUUID(),user.id,"catalog_categories_synced","catalog_category",null,JSON.stringify({created}));
      return {created,categories:listCatalogCategories(token)};
    });
    return sync();
  }
  function createCatalogCategory(token,input={}) {
    const user=auth.requireOwner(token),locationId=String(input.locationId||""),name=normalizeCategoryName(input.name);
    if(!location.get(locationId))throw new Error("Select a valid active location.");
    if(db.prepare("SELECT id FROM catalog_categories WHERE location_id=? AND lower(trim(name))=lower(trim(?))").get(locationId,name))throw new Error("A category with this name already exists at this location.");
    return ensureCatalogCategory(user,locationId,name);
  }
  function renameCatalogCategory(token,input={}) {
    const user=auth.requireOwner(token),locationId=String(input.locationId||""),categoryId=String(input.categoryId||"");
    if(!location.get(locationId)||!categoryId)throw new Error("Select a valid location and category.");
    const current=db.prepare("SELECT id,name FROM catalog_categories WHERE id=? AND location_id=?").get(categoryId,locationId);
    if(!current)throw new Error("Category was not found at this location.");
    const linked=db.prepare("SELECT COUNT(*) AS count FROM product_location_catalog plc JOIN products p ON p.id=plc.product_id WHERE plc.location_id=? AND p.is_active=1 AND lower(trim(COALESCE(p.category,'')))=lower(trim(?))").get(locationId,current.name).count;
    if(linked)throw new Error("This category is linked to "+linked+" product(s). Change their categories first.");
    const name=normalizeCategoryName(input.name);
    if(db.prepare("SELECT id FROM catalog_categories WHERE location_id=? AND id<>? AND lower(trim(name))=lower(trim(?))").get(locationId,categoryId,name))throw new Error("A category with this name already exists at this location.");
    db.prepare("UPDATE catalog_categories SET name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(name,categoryId);
    audit.run(randomUUID(),user.id,"catalog_category_renamed","catalog_category",categoryId,JSON.stringify({locationId,from:current.name,to:name}));
    return {id:categoryId,locationId,name};
  }
  function deleteCatalogCategory(token,input={}) {
    const user=auth.requireOwner(token),locationId=String(input.locationId||""),categoryId=String(input.categoryId||"");
    if(!location.get(locationId)||!categoryId)throw new Error("Select a valid location and category.");
    const current=db.prepare("SELECT id,name FROM catalog_categories WHERE id=? AND location_id=?").get(categoryId,locationId);
    if(!current)throw new Error("Category was not found at this location.");
    const linked=db.prepare("SELECT COUNT(*) AS count FROM product_location_catalog plc JOIN products p ON p.id=plc.product_id WHERE plc.location_id=? AND p.is_active=1 AND lower(trim(COALESCE(p.category,'')))=lower(trim(?))").get(locationId,current.name).count;
    if(linked)throw new Error("This category is linked to "+linked+" product(s). Change their categories first.");
    db.prepare("DELETE FROM catalog_categories WHERE id=?").run(categoryId);
    audit.run(randomUUID(),user.id,"catalog_category_deleted","catalog_category",categoryId,JSON.stringify({locationId,name:current.name}));
    return {id:categoryId,locationId,deleted:true};
  }

  function createLocation(token,input){
    const user=auth.requireOwner(token);
    const name=String(input.name||"").trim();
    const type=input.type;
    const gstin=String(input.gstin||"").trim().toUpperCase();
    const gstinPattern=/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if(name.length<2||name.length>80||!["shop","godown"].includes(type)) throw new Error("Enter a valid location name and type.");
    if(gstin&&(type!=="shop"||!gstinPattern.test(gstin))) throw new Error("Enter a valid 15-character GSTIN for a shop.");
    const id=randomUUID();
    db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES (?,?,?,?)").run(id,name,type,gstin||null);
    audit.run(randomUUID(),user.id,"location_created","location",id,JSON.stringify({name,type,gstin:gstin||null}));
    return {id,name,type,gstin:gstin||null};
  }
  function deactivateLocation(token,locationId) {
    const user=auth.requireOwner(token);
    const target=location.get(locationId);
    if(!target)throw new Error("Select a valid active location.");
    const remaining=db.prepare("SELECT COUNT(*) AS count FROM locations WHERE type=? AND is_active=1 AND id<>?").get(target.type,locationId).count;
    if(!remaining)throw new Error("At least one active "+(target.type==="shop"?"shop":"godown")+" must remain.");
    const usage=db.prepare(`SELECT
      (SELECT COUNT(*) FROM inventory_balances WHERE location_id=? AND quantity>0) AS balances,
      (SELECT COUNT(*) FROM batches WHERE location_id=? AND quantity_remaining>0) AS batches,
      (SELECT COUNT(*) FROM devices WHERE location_id=? AND status IN ('in_stock','returned')) AS devices,
      (SELECT COUNT(*) FROM purchases WHERE location_id=?) AS purchases,
      (SELECT COUNT(*) FROM sales WHERE location_id=?) AS sales,
      (SELECT COUNT(*) FROM sale_returns WHERE location_id=?) AS sale_returns,
      (SELECT COUNT(*) FROM purchase_returns WHERE location_id=?) AS purchase_returns,
      (SELECT COUNT(*) FROM damage_records WHERE location_id=?) AS damages,
      (SELECT COUNT(*) FROM replacement_receipts WHERE location_id=?) AS replacements,
      (SELECT COUNT(*) FROM transfers WHERE from_location_id=? OR to_location_id=?) AS transfers,
      (SELECT COUNT(*) FROM stock_movements WHERE from_location_id=? OR to_location_id=?) AS movements,
      (SELECT COUNT(*) FROM stock_adjustments WHERE location_id=?) AS adjustments,
      (SELECT COUNT(*) FROM stock_outs WHERE location_id=?) AS stock_outs`)
      .get(locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId,locationId);
    const activeStaff=db.prepare("SELECT COUNT(*) AS count FROM users WHERE assigned_location_id=? AND is_active=1 AND role='staff'").get(locationId).count;
    if(Number(activeStaff)>0)throw new Error("This location still has active staff assigned. Reassign or deactivate those staff accounts first.");
    if(Object.values(usage).some(value=>Number(value)>0))throw new Error("This location has stock or transaction history and cannot be deactivated. Transfer or resolve its records first.");
    db.prepare("UPDATE locations SET is_active=0 WHERE id=?").run(locationId);
    audit.run(randomUUID(),user.id,"location_deactivated","location",locationId,JSON.stringify({name:db.prepare("SELECT name FROM locations WHERE id=?").get(locationId).name,type:target.type}));
    return {locationId,deactivated:true};
  }

  function updateLocationGstin(token,locationId,value){
    const user=auth.requireOwner(token);
    const target=db.prepare("SELECT id,type FROM locations WHERE id=? AND is_active=1").get(locationId);
    if(!target||target.type!=="shop") throw new Error("Select a valid active shop.");
    const gstin=String(value||"").trim().toUpperCase();
    const gstinPattern=/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if(gstin&&!gstinPattern.test(gstin)) throw new Error("Enter a valid 15-character GSTIN.");
    db.prepare("UPDATE locations SET gstin=? WHERE id=?").run(gstin||null,locationId);
    audit.run(randomUUID(),user.id,"location_gstin_updated","location",locationId,JSON.stringify({gstin:gstin||null}));
    return {locationId,gstin:gstin||null};
  }
  function createProduct(token,input){
    const user=auth.requireOwner(token);
    const name=String(input.name||"").trim();
    const type=input.productType||"accessory";
    const purchase=input.purchasePriceMinor??0,selling=input.sellingPriceMinor??0,gst=input.gstPercent??0,low=input.lowStockLimit??0;
    const icon=String(input.icon||"box").trim()||"box",hsnCode=String(input.hsnCode||"").trim(),saleTaxType=input.saleTaxType||"exclusive";
    if(name.length<2||name.length>160||!["mobile","accessory","service","other"].includes(type)) throw new Error("Enter a valid product name and type.");
    if(!Number.isSafeInteger(purchase)||purchase<0||!Number.isSafeInteger(selling)||selling<0||!Number.isFinite(gst)||gst<0||gst>100||!Number.isFinite(low)||low<0||icon.length>8||hsnCode.length>20||!["exclusive","inclusive"].includes(saleTaxType)) throw new Error("Product price, tax metadata or low-stock limit is invalid.");
    const id=randomUUID();
    const barcode=String(input.barcode||"").trim().toUpperCase()||null;
    if(barcode&&db.prepare("SELECT id FROM batches WHERE barcode=?").get(barcode)) throw new Error("This barcode is already assigned to a stock batch.");
    db.prepare(`INSERT INTO products(id,sku,barcode,name,brand,model,category,product_type,purchase_price_minor,selling_price_minor,gst_percent,low_stock_limit,icon,hsn_code,sale_tax_type)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,input.sku||null,barcode,name,String(input.brand||""),String(input.model||""),String(input.category||""),type,purchase,selling,gst,low,icon,hsnCode,saleTaxType);
    audit.run(randomUUID(),user.id,"product_created","product",id,JSON.stringify({name,type,barcode:input.barcode||null,icon,hsnCode,saleTaxType}));
    return {id,name,productType:type};
  }
  function updateProduct(token,productId,input={}) {
    const user=auth.requireOwner(token);
    if(typeof productId!=="string"||!productId.trim()) throw new Error("Select a valid product.");
    const current=db.prepare("SELECT * FROM products WHERE id=? AND is_active=1").get(productId);
    if(!current) throw new Error("Active product was not found.");
    const name=String(input.name??current.name).trim();
    const brand=String(input.brand??current.brand??"").trim();
    const model=String(input.model??current.model??"").trim();
    const category=String(input.category??current.category??"").trim();
    const barcode=input.barcode===undefined?current.barcode:(String(input.barcode||"").trim().toUpperCase()||null);
    const purchase=input.purchasePriceMinor==null?current.purchase_price_minor:input.purchasePriceMinor;
    const selling=input.sellingPriceMinor==null?current.selling_price_minor:input.sellingPriceMinor;
    const gst=input.gstPercent==null?current.gst_percent:input.gstPercent;
    const low=input.lowStockLimit==null?current.low_stock_limit:input.lowStockLimit;
    const icon=String(input.icon??current.icon??"box").trim()||"box",hsnCode=String(input.hsnCode??current.hsn_code??"").trim(),saleTaxType=input.saleTaxType??current.sale_tax_type??"exclusive";
    if(name.length<2||name.length>160) throw new Error("Product name must contain 2 to 160 characters.");
    if(brand.length>120||model.length>120||category.length>100||String(barcode||"").length>120||icon.length>8||hsnCode.length>20) throw new Error("Product details exceed the allowed length.");
    if(!Number.isSafeInteger(purchase)||purchase<0||!Number.isSafeInteger(selling)||selling<0||!Number.isFinite(gst)||gst<0||gst>100||!Number.isFinite(low)||low<0||!["exclusive","inclusive"].includes(saleTaxType)) throw new Error("Product price, tax metadata or low-stock limit is invalid.");
    if(barcode&&(db.prepare("SELECT id FROM products WHERE barcode=? AND id<>?").get(barcode,productId)||db.prepare("SELECT id FROM batches WHERE barcode=?").get(barcode))) throw new Error("This barcode is already assigned to another product or stock batch.");
    db.prepare(`UPDATE products SET barcode=?,name=?,brand=?,model=?,category=?,purchase_price_minor=?,selling_price_minor=?,gst_percent=?,low_stock_limit=?,icon=?,hsn_code=?,sale_tax_type=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(barcode,name,brand,model,category,purchase,selling,gst,low,icon,hsnCode,saleTaxType,productId);
    const scopes=db.prepare("SELECT location_id FROM product_location_catalog WHERE product_id=?").all(productId);
    for(const scope of scopes)ensureCatalogCategory(user,scope.location_id,category||"Uncategorized");
    audit.run(randomUUID(),user.id,"product_updated","product",productId,JSON.stringify({name,barcode,category,purchasePriceMinor:purchase,sellingPriceMinor:selling,gstPercent:gst,lowStockLimit:low,icon,hsnCode,saleTaxType}));
    return {id:productId,name,productType:current.product_type};
  }
  function deactivateProduct(token,productId) {
    const user=auth.requireOwner(token);
    if(typeof productId!=="string"||!productId.trim()) throw new Error("Select a valid product.");
    const current=db.prepare("SELECT id,name FROM products WHERE id=? AND is_active=1").get(productId);
    if(!current) throw new Error("Active product was not found.");
    const stock=db.prepare(`SELECT
      (SELECT COALESCE(SUM(quantity),0) FROM inventory_balances WHERE product_id=?) AS balance,
      (SELECT COALESCE(SUM(quantity_remaining),0) FROM batches WHERE product_id=?) AS batch_units,
      (SELECT COUNT(*) FROM devices d WHERE d.product_id=? AND d.status IN ('in_stock','returned')
        AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=d.id)) AS active_devices`)
      .get(productId,productId,productId);
    if(Number(stock.balance)>0||Number(stock.batch_units)>0||Number(stock.active_devices)>0) throw new Error("This product still has usable stock. Clear or transfer its stock before deactivating it.");
    const history=db.prepare(`SELECT EXISTS(
      SELECT 1 FROM stock_movements WHERE product_id=?
      UNION ALL SELECT 1 FROM purchase_items WHERE product_id=?
      UNION ALL SELECT 1 FROM sale_items WHERE product_id=?
      UNION ALL SELECT 1 FROM transfer_items WHERE product_id=?
      UNION ALL SELECT 1 FROM stock_out_items WHERE product_id=?
      UNION ALL SELECT 1 FROM stock_adjustment_items WHERE product_id=?
      UNION ALL SELECT 1 FROM damage_records WHERE product_id=?
      UNION ALL SELECT 1 FROM replacement_receipts WHERE product_id=?
    ) AS used`).get(productId,productId,productId,productId,productId,productId,productId,productId).used;
    if(history) throw new Error("This product has transaction history and cannot be deactivated.");
    db.prepare("UPDATE products SET is_active=0,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(productId);
    audit.run(randomUUID(),user.id,"product_deactivated","product",productId,JSON.stringify({name:current.name}));
    return {id:productId,deactivated:true};
  }

  function createProductWithOpeningStock(token,input){
    const user=auth.requireOwner(token);
    return db.transaction(()=>{
      const created=createProduct(token,input.product||{});
      db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(created.id,input.locationId);
      ensureCatalogCategory(user,input.locationId,input.product?.category||"Uncategorized");
      const opening=input.openingStock||{};
      let purchase=null;
      if(Number(opening.quantity||0)>0){
        purchase=createPurchaseTx(user,{
          locationId:input.locationId,
          supplierName:"Opening Stock",
          purchaseNumber:"OPEN-"+created.id.slice(0,8).toUpperCase(),
          idempotencyKey:"opening-stock-"+created.id,
          items:[{productId:created.id,quantity:opening.quantity,
            unitCostMinor:Math.round(Number(input.product?.purchasePriceMinor||0)),
            unitSellingPriceMinor:Math.round(Number(input.product?.sellingPriceMinor||0)),
            gstPercent:Number(input.product?.gstPercent??0),
            imeis:Array.isArray(opening.imeis)?opening.imeis:[]}]
        });
      }
      return {product:created,purchase};
    })();
  }

  function getLocations(token){
    const user=auth.requireSession(token);
    if(user.role==="owner") return db.prepare("SELECT id,name,type,is_active,gstin FROM locations WHERE is_active=1 ORDER BY type,name").all();
    // Staff need source-location names to submit a request to their assigned shop.
    // Do not expose GSTINs or any other shop's inventory or valuation.
    return db.prepare("SELECT id,name,type,is_active FROM locations WHERE is_active=1 ORDER BY type,name").all();
  }
  function getAvailableDevices(token,filters={}){
    const user=auth.requireSession(token),locationId=String(filters.locationId||""),productId=filters.productId?String(filters.productId):null;
    if(!locationId)throw new Error("Select a location.");
    if(user.role!=="owner"&&user.locationId!==locationId)throw new Error("Staff can view devices only for their assigned shop.");
    if(!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active location.");
    const args=[locationId];let productWhere="";
    if(productId){if(!product.get(productId))throw new Error("Select a valid active product.");productWhere=" AND d.product_id=?";args.push(productId);}
    return db.prepare("SELECT d.id,d.imei,d.product_id,p.name AS product_name,d.status FROM devices d JOIN products p ON p.id=d.product_id WHERE d.location_id=? AND d.status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=d.id) AND NOT EXISTS (SELECT 1 FROM transfer_device_items tdi JOIN transfer_items ti ON ti.id=tdi.transfer_item_id JOIN transfers tr ON tr.id=ti.transfer_id WHERE tdi.device_id=d.id AND tdi.status IN ('requested','dispatched') AND tr.status IN ('requested','approved','dispatched','partially_received'))"+productWhere+" ORDER BY p.name,d.imei").all(...args);
  }
  function getProducts(token){
    const user=auth.requireSession(token);
    if(user.role==="owner") return db.prepare("SELECT * FROM products WHERE is_active=1 ORDER BY category,name").all();
    return db.prepare("SELECT id,sku,barcode,name,brand,model,category,product_type,selling_price_minor,gst_percent,low_stock_limit,icon,hsn_code,sale_tax_type,is_active FROM products WHERE is_active=1 ORDER BY category,name").all();
  }

  function createPurchase(token,input){const user=auth.requireSession(token);return createPurchaseTx(user,input);}
  function createReturn(token,input){const user=auth.requireSession(token);return createReturnTx(user,input);}
  function createDamage(token,input){const user=auth.requireSession(token);return createDamageTx(user,input);}
  function createSale(token,input){const user=auth.requireSession(token);return createSaleTx(user,input);}
  function getSalesHistory(token,filters={}) {
    const user=auth.requireSession(token);
    const locationId=user.role==="owner"?(filters.locationId||null):user.locationId;
    const from=filters.from||null,to=filters.to||null;
    const rows=db.prepare(`SELECT s.id,s.invoice_number,s.location_id,s.customer_name,s.customer_phone,s.subtotal_minor,s.discount_minor,s.tax_minor,s.total_minor,s.taxable_total_minor,s.invoice_type,s.payment_method,s.status,s.created_at,l.name AS location_name
      FROM sales s JOIN locations l ON l.id=s.location_id
      WHERE s.status='completed' AND (? IS NULL OR s.location_id=?) AND (? IS NULL OR ${businessDate("s.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("s.created_at")}<=date(?))
      ORDER BY s.created_at DESC LIMIT 500`).all(locationId,locationId,from,from,to,to);
    return rows;
  }
  function getProfitSummary(token,filters={}) {
    const user=auth.requireOwner(token);
    const validDate=value=>{
      if(value==null||value==="")return true;
      if(typeof value!=="string")return false;
      const match=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
      if(!match)return false;
      const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
      const parsed=new Date(Date.UTC(year,month-1,day));
      return parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day;
    };
    const from=filters.from||null,to=filters.to||null,locationId=filters.locationId||null;
    if(!validDate(from)||!validDate(to))throw new Error("Profit dates must use YYYY-MM-DD.");
    if(from&&to&&from>to)throw new Error("Profit start date cannot be after its end date.");
    if(locationId&&!location.get(locationId))throw new Error("Select a valid active profit location.");
    const sales=db.prepare(`SELECT COUNT(*) AS invoice_count,
      COALESCE(SUM(s.taxable_total_minor),0) AS revenue_minor,
      COALESCE(SUM((SELECT SUM(COALESCE(si.cost_total_minor,si.quantity*si.unit_cost_minor)) FROM sale_items si WHERE si.sale_id=s.id AND si.cost_status='verified')),0) AS cogs_minor
      FROM sales s WHERE s.status='completed' AND (? IS NULL OR s.location_id=?) AND (? IS NULL OR ${businessDate("s.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("s.created_at")}<=date(?))`)
      .get(locationId,locationId,from,from,to,to);
    const returns=db.prepare(`WITH allocated_returns AS (
      SELECT ri.quantity,ri.item_condition,COALESCE(ri.cost_total_minor,ri.quantity*ri.unit_cost_minor) AS cost_credit_minor,si.cost_status,
        CAST(ROUND(1.0*SUM(ri.quantity) OVER (
          PARTITION BY ri.sale_item_id ORDER BY r.created_at,ri.rowid
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )*si.taxable_line_minor/si.quantity) AS INTEGER)
        - CAST(ROUND(1.0*(SUM(ri.quantity) OVER (
          PARTITION BY ri.sale_item_id ORDER BY r.created_at,ri.rowid
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )-ri.quantity)*si.taxable_line_minor/si.quantity) AS INTEGER) AS revenue_credit_minor,
        r.location_id,r.created_at
      FROM sale_return_items ri
      JOIN sale_returns r ON r.id=ri.return_id
      JOIN sale_items si ON si.id=ri.sale_item_id
    )
    SELECT COUNT(*) AS return_count,
      COALESCE(SUM(revenue_credit_minor),0) AS revenue_credit_minor,
      COALESCE(SUM(CASE WHEN cost_status='verified' THEN cost_credit_minor ELSE 0 END),0) AS cost_credit_minor,
      COALESCE(SUM(CASE WHEN cost_status<>'verified' THEN 1 ELSE 0 END),0) AS unverified_item_count
    FROM allocated_returns
    WHERE (? IS NULL OR location_id=?) AND (? IS NULL OR ${businessDate("created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("created_at")}<=date(?))`)
      .get(locationId,locationId,from,from,to,to);
    const unknown=db.prepare(`SELECT COUNT(*) AS item_count,COALESCE(SUM(si.quantity),0) AS units
      FROM sale_items si JOIN sales s ON s.id=si.sale_id
      WHERE s.status='completed' AND si.cost_status<>'verified'
        AND (? IS NULL OR s.location_id=?) AND (? IS NULL OR ${businessDate("s.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("s.created_at")}<=date(?))`)
      .get(locationId,locationId,from,from,to,to);
    const damage=db.prepare(`SELECT COUNT(*) AS record_count,
      COALESCE(SUM(d.total_cost_minor),0) AS loss_minor
      FROM damage_records d WHERE (? IS NULL OR d.location_id=?) AND (? IS NULL OR ${businessDate("d.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("d.created_at")}<=date(?))`)
      .get(locationId,locationId,from,from,to,to);
    const unverifiedItems=unknown.item_count+returns.unverified_item_count;
    const netRevenue=sales.revenue_minor-returns.revenue_credit_minor;
    const netCogs=sales.cogs_minor-returns.cost_credit_minor;
    return {
      from,to,locationId,
      invoice_count:sales.invoice_count,
      sales_revenue_minor:sales.revenue_minor,
      customer_return_revenue_minor:returns.revenue_credit_minor,
      net_revenue_minor:netRevenue,
      verified_cogs_minor:sales.cogs_minor,
      returned_cost_credit_minor:returns.cost_credit_minor,
      net_cogs_minor:netCogs,
      cost_data_complete:unverifiedItems===0,
      unverified_sale_item_count:unknown.item_count,
      unverified_sale_units:unknown.units,
      unverified_return_item_count:returns.unverified_item_count,
      gross_profit_minor:unverifiedItems===0?netRevenue-netCogs:null,
      damage_loss_minor:damage.loss_minor,
      damage_record_count:damage.record_count,
      damage_is_separate:true
    };
  }

  function getBatchInventoryOverview(token) {
    auth.requireOwner(token);
    const batches=db.prepare(`SELECT b.id,b.product_id,b.location_id,b.batch_number,b.quantity_received,b.quantity_remaining,
      b.unit_cost_minor,b.unit_selling_price_minor,b.barcode,b.received_at,b.supplier_name,
      p.name AS product_name,p.product_type,p.category,l.name AS location_name
      FROM batches b JOIN products p ON p.id=b.product_id JOIN locations l ON l.id=b.location_id
      WHERE b.quantity_remaining>0 AND p.is_active=1 AND l.is_active=1
      ORDER BY b.received_at,b.rowid`).all();
    const devices=db.prepare(`SELECT d.id,d.imei,d.product_id,d.location_id,d.batch_id,d.status,d.purchase_price_minor,d.selling_price_minor,l.name AS location_name
      FROM devices d JOIN products p ON p.id=d.product_id JOIN locations l ON l.id=d.location_id
      WHERE p.is_active=1 AND l.is_active=1 AND d.status IN ('in_stock','returned')
      ORDER BY l.name,p.name,d.imei`).all();
    const scopes=db.prepare("SELECT product_id,location_id FROM product_location_catalog").all();
    return {batches,devices,scopes};
  }

  function getProductBatchHistory(token,productId,filters={}) {
    const user=auth.requireSession(token),selected=db.prepare("SELECT id,name,product_type FROM products WHERE id=?").get(productId);
    if(!selected)throw new Error("Product not found.");
    let locationId=filters.locationId?String(filters.locationId):null;
    if(user.role!=="owner"){if(!user.locationId)throw new Error("Staff account is not assigned to an active shop.");if(locationId&&locationId!==user.locationId)throw new Error("Staff can view product history only for their assigned shop.");locationId=user.locationId;}
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active location.");
    const rows=db.prepare(`SELECT b.id,b.location_id,l.name AS location_name,b.batch_number,b.quantity_received,b.quantity_remaining,
      b.unit_cost_minor,b.unit_selling_price_minor,b.received_at,b.reference_id,b.source_batch_id,b.source_purchase_id,
      b.source_supplier_name,b.source_batch_number,b.source_received_at,COALESCE(source_batch.quantity_received,b.quantity_received) AS source_original_quantity,purchase.id AS direct_purchase_id,
      purchase.purchase_number AS direct_purchase_number,purchase.created_at AS direct_purchase_date,
      source_purchase.purchase_number AS source_purchase_number,source_purchase.created_at AS source_purchase_date,replacement.company_name AS replacement_company_name,
      COALESCE(b.source_supplier_name,b.supplier_name,purchase.supplier_name,source_purchase.supplier_name) AS resolved_supplier_name,
      CASE WHEN purchase.id IS NOT NULL THEN 'purchase' WHEN sale_return.id IS NOT NULL THEN 'customer_return' WHEN replacement.id IS NOT NULL THEN 'replacement' WHEN b.source_batch_id IS NOT NULL THEN 'transfer' WHEN b.reference_id IS NULL THEN 'legacy/opening' ELSE 'other' END AS source_type
      FROM batches b JOIN locations l ON l.id=b.location_id LEFT JOIN purchases purchase ON purchase.id=b.reference_id
      LEFT JOIN purchases source_purchase ON source_purchase.id=b.source_purchase_id
      LEFT JOIN sale_returns sale_return ON sale_return.id=b.reference_id
      LEFT JOIN replacement_receipts replacement ON replacement.id=b.reference_id
      LEFT JOIN batches source_batch ON source_batch.id=b.source_batch_id
      WHERE b.product_id=? AND (? IS NULL OR b.location_id=?) ORDER BY b.received_at,b.rowid`).all(selected.id,locationId,locationId);
    return {product:selected,batches:rows.map(row=>({batchId:row.id,locationId:row.location_id,locationName:row.location_name,
      batchNumber:row.source_batch_number||row.batch_number||"",originalQuantity:row.source_original_quantity??row.quantity_received,receivedQuantity:row.quantity_received,remainingQuantity:row.quantity_remaining,receivedAt:row.received_at,
      supplierName:row.resolved_supplier_name||"Legacy / Unknown",purchaseNumber:row.direct_purchase_number||row.source_purchase_number||null,
      purchaseDate:row.direct_purchase_date||row.source_purchase_date||row.source_received_at||row.received_at,sourceType:row.source_type,
      sourceBatchId:row.source_batch_id||null,sourcePurchaseId:row.source_purchase_id||row.direct_purchase_id||null,
      replacementCompany:row.replacement_company_name||null,
      ...(user.role==="owner"?{purchaseRateMinor:row.unit_cost_minor}:{}),sellingRateMinor:row.unit_selling_price_minor}))};
  }

  function getDashboardSummary(token,filters={}) {
    const user=auth.requireSession(token);
    const validDate=value=>{
      if(value==null||value==="")return true;
      if(typeof value!=="string")return false;
      const match=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
      if(!match)return false;
      const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
      const parsed=new Date(Date.UTC(year,month-1,day));
      return parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day;
    };
    const from=filters.from||null,to=filters.to||null;
    if(!validDate(from)||!validDate(to))throw new Error("Dashboard dates must use YYYY-MM-DD.");
    if(from&&to&&from>to)throw new Error("Dashboard start date cannot be after its end date.");
    let locationId=user.role==="owner"?(filters.locationId||null):user.locationId;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active dashboard location.");
    const scope=`(? IS NULL OR s.location_id=?) AND (? IS NULL OR ${businessDate("s.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("s.created_at")}<=date(?))`;
    const args=[locationId,locationId,from,from,to,to];
    const totals=db.prepare(`SELECT COUNT(*) AS invoice_count,COALESCE(SUM(s.total_minor),0) AS sales_minor,COALESCE(SUM(s.discount_minor),0) AS discount_minor,
      COALESCE((SELECT SUM(si.quantity) FROM sale_items si JOIN sales sx ON sx.id=si.sale_id
        WHERE sx.status='completed' AND (? IS NULL OR sx.location_id=?) AND (? IS NULL OR ${businessDate("sx.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("sx.created_at")}<=date(?))),0) AS units_sold
      FROM sales s WHERE s.status='completed' AND ${scope}`).get(...args,...args);
    const dailySales=db.prepare(`SELECT ${businessDate("s.created_at")} AS day,COUNT(*) AS invoice_count,
      COALESCE(SUM(s.total_minor),0) AS sales_minor,COALESCE(SUM(s.discount_minor),0) AS discount_minor,
      COALESCE(SUM((SELECT SUM(si.quantity) FROM sale_items si WHERE si.sale_id=s.id)),0) AS units_sold
      FROM sales s WHERE s.status='completed' AND ${scope}
      GROUP BY ${businessDate("s.created_at")} ORDER BY day`).all(...args);
    let dailyProfit=[];
    if(user.role==="owner"){
      dailyProfit=db.prepare(`WITH daily_sales AS (
        SELECT ${businessDate("s.created_at")} AS day,
          COALESCE(SUM(s.taxable_total_minor),0) AS revenue_minor,
          COALESCE(SUM((SELECT COALESCE(SUM(CASE WHEN si.cost_status='verified' THEN COALESCE(si.cost_total_minor,si.quantity*si.unit_cost_minor) ELSE 0 END),0)
            FROM sale_items si WHERE si.sale_id=s.id)),0) AS cogs_minor,
          COALESCE(SUM((SELECT COALESCE(SUM(CASE WHEN si.cost_status='verified' THEN 0 ELSE si.quantity END),0)
            FROM sale_items si WHERE si.sale_id=s.id)),0) AS unverified_units
        FROM sales s
        WHERE s.status='completed' AND (? IS NULL OR s.location_id=?) AND (? IS NULL OR ${businessDate("s.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("s.created_at")}<=date(?))
        GROUP BY ${businessDate("s.created_at")}
      ), allocated_return_items AS (
        SELECT sri.quantity,sri.item_condition,COALESCE(sri.cost_total_minor,sri.quantity*sri.unit_cost_minor) AS cost_credit_minor,si.cost_status,
          CAST(ROUND(1.0*SUM(sri.quantity) OVER (
            PARTITION BY sri.sale_item_id ORDER BY sr.created_at,sri.rowid
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          )*si.taxable_line_minor/si.quantity) AS INTEGER)
          - CAST(ROUND(1.0*(SUM(sri.quantity) OVER (
            PARTITION BY sri.sale_item_id ORDER BY sr.created_at,sri.rowid
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          )-sri.quantity)*si.taxable_line_minor/si.quantity) AS INTEGER) AS revenue_credit_minor,
          ${businessDate("sr.created_at")} AS day,sr.location_id,sr.created_at
        FROM sale_return_items sri
        JOIN sale_returns sr ON sr.id=sri.return_id
        JOIN sale_items si ON si.id=sri.sale_item_id
      ), daily_returns AS (
        SELECT day,COALESCE(SUM(revenue_credit_minor),0) AS revenue_credit_minor,
          COALESCE(SUM(CASE WHEN cost_status='verified' THEN cost_credit_minor ELSE 0 END),0) AS cost_credit_minor,
          COALESCE(SUM(CASE WHEN cost_status='verified' THEN 0 ELSE quantity END),0) AS unverified_units
        FROM allocated_return_items
        WHERE (? IS NULL OR location_id=?) AND (? IS NULL OR ${businessDate("created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("created_at")}<=date(?))
        GROUP BY day
      ), daily_damage AS (
        SELECT ${businessDate("d.created_at")} AS day,COALESCE(SUM(d.total_cost_minor),0) AS damage_loss_minor,COUNT(*) AS damage_record_count
        FROM damage_records d
        WHERE (? IS NULL OR d.location_id=?) AND (? IS NULL OR ${businessDate("d.created_at")}>=date(?)) AND (? IS NULL OR ${businessDate("d.created_at")}<=date(?))
        GROUP BY ${businessDate("d.created_at")}
      ), days AS (
        SELECT day FROM daily_sales UNION SELECT day FROM daily_returns UNION SELECT day FROM daily_damage
      )
      SELECT days.day,
        COALESCE(ds.revenue_minor,0)-COALESCE(dr.revenue_credit_minor,0) AS net_revenue_minor,
        COALESCE(ds.cogs_minor,0)-COALESCE(dr.cost_credit_minor,0) AS net_cogs_minor,
        COALESCE(ds.unverified_units,0)+COALESCE(dr.unverified_units,0) AS unverified_units,
        COALESCE(dd.damage_loss_minor,0) AS damage_loss_minor,COALESCE(dd.damage_record_count,0) AS damage_record_count
      FROM days LEFT JOIN daily_sales ds ON ds.day=days.day
      LEFT JOIN daily_returns dr ON dr.day=days.day
      LEFT JOIN daily_damage dd ON dd.day=days.day
      ORDER BY days.day`).all(...args,...args,...args).map(row=>({
        ...row,
        profit_minor:Number(row.unverified_units)>0?null:Number(row.net_revenue_minor)-Number(row.net_cogs_minor)
      }));
    }

    const topProducts=db.prepare(`SELECT p.id,p.name,p.brand,p.model,p.product_type,
      SUM(si.quantity) AS units_sold,SUM(si.line_total_minor) AS sales_minor
      FROM sale_items si JOIN sales s ON s.id=si.sale_id JOIN products p ON p.id=si.product_id
      WHERE s.status='completed' AND ${scope}
      GROUP BY p.id ORDER BY units_sold DESC,sales_minor DESC,p.name LIMIT 5`).all(...args);
    const recentSales=db.prepare(`SELECT s.id,s.invoice_number,s.customer_name,s.total_minor,s.created_at,l.name AS location_name,
      (SELECT COALESCE(SUM(si.quantity),0) FROM sale_items si WHERE si.sale_id=s.id) AS units_sold
      FROM sales s JOIN locations l ON l.id=s.location_id
      WHERE s.status='completed' AND ${scope}
      ORDER BY s.created_at DESC LIMIT 8`).all(...args);
    const inventoryRows=getInventoryOverview(token).filter(row=>!locationId||row.location_id===locationId);
    const inventory={
      units:inventoryRows.reduce((sum,row)=>sum+Number(row.quantity||0),0),
      locations:[...new Set(inventoryRows.map(row=>row.location_name))].length
    };
    if(user.role==="owner"){
      inventory.purchase_value_minor=inventoryRows.reduce((sum,row)=>sum+Number(row.purchase_value_minor||0),0);
      inventory.selling_value_minor=inventoryRows.reduce((sum,row)=>sum+Number(row.selling_value_minor||0),0);
    }
    const summary={from,to,locationId,totals,dailySales,topProducts,recentSales,inventory};
    if(user.role==="owner"){summary.profit=getProfitSummary(token,{from,to,locationId});summary.dailyProfit=dailyProfit;}
    return summary;
  }
  function getInventoryOverview(token) {
    const user=auth.requireSession(token);
    const locationId=user.role==="owner"?null:user.locationId;
    // Owners receive cost/selling valuation from remaining batch layers, never from
    // mutable product defaults. Staff receive only their assigned shop's quantities.
    const ownerValuation=user.role==="owner";
    const valuationJoin=ownerValuation?`LEFT JOIN (
        SELECT product_id,location_id,
          SUM(quantity_remaining*unit_cost_minor) AS purchase_value_minor,
          SUM(quantity_remaining*COALESCE(unit_selling_price_minor,0)) AS selling_value_minor
        FROM batches WHERE quantity_remaining>0 GROUP BY product_id,location_id
      ) v ON v.product_id=p.id AND v.location_id=l.id`:"";
    const valuationColumns=ownerValuation?`,COALESCE(v.purchase_value_minor,0) AS purchase_value_minor,
      COALESCE(v.selling_value_minor,0) AS selling_value_minor`:"";
    const rows=db.prepare(`SELECT p.id,p.name,p.brand,p.model,p.category,p.product_type,p.barcode,
      l.id AS location_id,l.name AS location_name,COALESCE(b.quantity,0) AS quantity,p.low_stock_limit,
      CASE WHEN COALESCE(b.quantity,0)<=p.low_stock_limit THEN 1 ELSE 0 END AS is_low_stock${valuationColumns}
      FROM products p
      JOIN locations l ON l.is_active=1 AND (? IS NULL OR l.id=?)
      LEFT JOIN inventory_balances b ON b.product_id=p.id AND b.location_id=l.id
      ${valuationJoin}
      WHERE p.is_active=1
      ORDER BY l.name,p.category,p.name`).all(locationId,locationId);
    return rows;
  }
  function getSaleDetails(token,saleId) {
    const user=auth.requireSession(token);
    if(typeof saleId!=="string"||!saleId.trim()) throw new Error("Select a valid invoice.");
    const sale=db.prepare(`SELECT s.id,s.invoice_number,s.location_id,l.name AS location_name,
      s.customer_name,s.customer_phone,s.subtotal_minor,s.discount_minor,s.tax_minor,s.total_minor,s.taxable_total_minor,
      s.invoice_type,s.seller_gstin_snapshot,s.seller_state_code,s.customer_state_code,s.payment_method,s.payment_reference,
      s.status,s.created_at,s.completed_at
      FROM sales s JOIN locations l ON l.id=s.location_id
      WHERE s.id=? AND s.status='completed' AND (?='owner' OR s.location_id=?)`)
      .get(saleId,user.role,user.locationId);
    if(!sale) throw new Error("Completed invoice was not found in your permitted shop.");
    const items=db.prepare(`SELECT si.id,si.product_id,COALESCE(NULLIF(si.product_name_snapshot,''),p.name) AS product_name,p.product_type,
      si.device_id,d.imei,si.quantity,
      CASE WHEN si.device_id IS NOT NULL THEN CASE WHEN d.status='sold' THEN 1 ELSE 0 END
        ELSE (si.quantity-COALESCE((SELECT SUM(sri.quantity) FROM sale_return_items sri WHERE sri.sale_item_id=si.id),0)) END AS returnable_quantity,
      COALESCE((SELECT SUM(sri.quantity) FROM sale_return_items sri WHERE sri.sale_item_id=si.id AND sri.item_condition='good'),0) AS returned_good_quantity,
      COALESCE((SELECT SUM(sri.quantity) FROM sale_return_items sri WHERE sri.sale_item_id=si.id AND sri.item_condition='damaged'),0) AS returned_damaged_quantity,
      si.unit_price_minor,si.unit_cost_minor,si.gst_percent,si.line_total_minor,si.taxable_line_minor,si.price_includes_gst,si.hsn_snapshot
      FROM sale_items si JOIN products p ON p.id=si.product_id
      LEFT JOIN devices d ON d.id=si.device_id
      WHERE si.sale_id=? ORDER BY si.rowid`).all(saleId).map(item=>{
        if(user.role!=="owner"){const {unit_cost_minor,...staffSafe}=item;return staffSafe;}
        return item;
      });
    return {sale,items};
  }
  function getPurchaseHistory(token,filters={}) {
    const user=auth.requireSession(token);
    if(user.role!=="owner") throw new Error("Purchase history is available to the owner only.");
    const locationId=filters.locationId||null,from=filters.from||null,to=filters.to||null;
    return db.prepare(`SELECT p.id,p.purchase_number,p.supplier_name,p.location_id,l.name AS location_name,
      p.subtotal_minor,p.tax_minor,p.total_minor,p.status,p.created_at,
      ${purchaseHasBillDate ? "p.supplier_bill_date" : "NULL AS supplier_bill_date"},
      COUNT(pi.id) AS item_count,COALESCE(SUM(pi.quantity),0) AS total_units
      FROM purchases p JOIN locations l ON l.id=p.location_id
      LEFT JOIN purchase_items pi ON pi.purchase_id=p.id
      WHERE p.status='received' AND (? IS NULL OR p.location_id=?)
        AND (? IS NULL OR ${businessDate("p.created_at")}>=date(?))
        AND (? IS NULL OR ${businessDate("p.created_at")}<=date(?))
      GROUP BY p.id ORDER BY p.created_at DESC LIMIT 500`)
      .all(locationId,locationId,from,from,to,to);
  }
  function getPurchaseDetails(token,purchaseId) {
    const user=auth.requireSession(token);
    if(user.role!=="owner") throw new Error("Purchase details are available to the owner only.");
    if(typeof purchaseId!=="string"||!purchaseId.trim()) throw new Error("Select a valid purchase.");
    const purchase=db.prepare(`SELECT p.id,p.purchase_number,p.supplier_name,p.location_id,l.name AS location_name,
      p.subtotal_minor,p.tax_minor,p.total_minor,p.status,p.created_at,
      ${purchaseHasBillDate ? "p.supplier_bill_date" : "NULL AS supplier_bill_date"}
      FROM purchases p JOIN locations l ON l.id=p.location_id
      WHERE p.id=? AND p.status='received'`).get(purchaseId);
    if(!purchase) throw new Error("Received purchase was not found.");
    const items=db.prepare(`SELECT pi.id,pi.product_id,pr.name AS product_name,pr.product_type,
      pi.batch_id,pi.quantity,pi.unit_cost_minor,pi.gst_percent,pi.line_total_minor,
      MIN(
        pi.quantity-COALESCE((SELECT SUM(pri.quantity) FROM purchase_return_items pri WHERE pri.purchase_item_id=pi.id),0),
        COALESCE(b.quantity_remaining,0)
      ) AS returnable_quantity,
      b.batch_number,b.unit_selling_price_minor,
      (SELECT GROUP_CONCAT(d.imei, ', ') FROM devices d WHERE d.batch_id=pi.batch_id) AS imeis,
      (SELECT GROUP_CONCAT(d.id || '|' || d.imei, ',') FROM devices d WHERE d.batch_id=pi.batch_id AND d.status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=d.id)) AS device_refs
      FROM purchase_items pi JOIN products pr ON pr.id=pi.product_id
      LEFT JOIN batches b ON b.id=pi.batch_id
      WHERE pi.purchase_id=? ORDER BY pi.rowid`).all(purchaseId);
    return {purchase,items};
  }
  function getOperationalHistory(token,filters={}) {
    const user=auth.requireSession(token);
    if(user.role!=="owner") throw new Error("Operational history is available to the owner only.");
    const locationId=filters.locationId||null,from=filters.from||null,to=filters.to||null;
    const dateWhere=(alias)=>`(? IS NULL OR ${businessDate(`${alias}.created_at`)}>=date(?)) AND (? IS NULL OR ${businessDate(`${alias}.created_at`)}<=date(?))`;
    const args=(locationColumn)=>locationColumn
      ? [locationId,locationId,from,from,to,to]
      : [from,from,to,to];
    const customerReturns=db.prepare(`SELECT r.id,r.return_number,r.sale_id,s.invoice_number,r.location_id,l.name AS location_name,
      r.reason,r.created_at,COUNT(ri.id) AS item_count,COALESCE(SUM(ri.quantity),0) AS total_units,
      COALESCE(SUM(COALESCE(ri.cost_total_minor,ri.quantity*ri.unit_cost_minor)),0) AS cost_credit_minor
      FROM sale_returns r JOIN sales s ON s.id=r.sale_id JOIN locations l ON l.id=r.location_id
      LEFT JOIN sale_return_items ri ON ri.return_id=r.id
      WHERE (? IS NULL OR r.location_id=?) AND ${dateWhere("r")}
      GROUP BY r.id ORDER BY r.created_at DESC LIMIT 500`).all(...args(true));
    const purchaseReturns=db.prepare(`SELECT r.id,r.return_number,r.purchase_id,r.supplier_name_snapshot,r.location_id,l.name AS location_name,
      r.reason,r.reference,r.created_at,COUNT(ri.id) AS item_count,COALESCE(SUM(ri.quantity),0) AS total_units,
      COALESCE(SUM(ri.quantity*ri.unit_cost_minor+ri.tax_minor),0) AS credit_minor
      FROM purchase_returns r JOIN locations l ON l.id=r.location_id
      LEFT JOIN purchase_return_items ri ON ri.purchase_return_id=r.id
      WHERE (? IS NULL OR r.location_id=?) AND ${dateWhere("r")}
      GROUP BY r.id ORDER BY r.created_at DESC LIMIT 500`).all(...args(true));
    const damages=db.prepare(`SELECT d.id,d.damage_number,d.location_id,l.name AS location_name,d.product_id,p.name AS product_name,
      d.device_id,dev.imei,d.quantity,d.unit_cost_minor,d.reason,d.created_at,
      d.total_cost_minor AS loss_minor
      FROM damage_records d JOIN locations l ON l.id=d.location_id JOIN products p ON p.id=d.product_id
      LEFT JOIN devices dev ON dev.id=d.device_id
      WHERE (? IS NULL OR d.location_id=?) AND ${dateWhere("d")}
      ORDER BY d.created_at DESC LIMIT 500`).all(...args(true));
    const replacements=db.prepare(`SELECT r.id,r.replacement_number,r.damage_record_id,d.damage_number,r.location_id,l.name AS location_name,
      r.product_id,p.name AS product_name,r.device_id,dev.imei,r.quantity,r.unit_cost_minor,r.company_name,r.note,r.created_at,
      CAST(ROUND(r.quantity*r.unit_cost_minor) AS INTEGER) AS replacement_cost_minor
      FROM replacement_receipts r JOIN damage_records d ON d.id=r.damage_record_id
      JOIN locations l ON l.id=r.location_id JOIN products p ON p.id=r.product_id
      LEFT JOIN devices dev ON dev.id=r.device_id
      WHERE (? IS NULL OR r.location_id=?) AND ${dateWhere("r")}
      ORDER BY r.created_at DESC LIMIT 500`).all(...args(true));
    const transfers=db.prepare(`SELECT t.id,t.transfer_number,t.from_location_id,fl.name AS from_location_name,
      t.to_location_id,tl.name AS to_location_name,t.status,t.created_at,t.dispatched_at,t.received_at,
      COUNT(ti.id) AS item_count,COALESCE(SUM(ti.requested_quantity),0) AS requested_units,
      COALESCE(SUM(ti.dispatched_quantity),0) AS dispatched_units,COALESCE(SUM(ti.received_quantity),0) AS received_units
      FROM transfers t JOIN locations fl ON fl.id=t.from_location_id JOIN locations tl ON tl.id=t.to_location_id
      LEFT JOIN transfer_items ti ON ti.transfer_id=t.id
      WHERE (? IS NULL OR t.from_location_id=? OR t.to_location_id=?) AND ${dateWhere("t")}
      GROUP BY t.id ORDER BY t.created_at DESC LIMIT 500`).all(locationId,locationId,locationId,from,from,to,to);
    const stockAdjustments=db.prepare(`SELECT a.id,a.location_id,l.name AS location_name,a.reason,a.note,a.created_at,
      COUNT(ai.id) AS item_count,COALESCE(SUM(ABS(ai.quantity_delta)),0) AS changed_units
      FROM stock_adjustments a JOIN locations l ON l.id=a.location_id
      LEFT JOIN stock_adjustment_items ai ON ai.adjustment_id=a.id
      WHERE (? IS NULL OR a.location_id=?) AND ${dateWhere("a")}
      GROUP BY a.id ORDER BY a.created_at DESC LIMIT 500`).all(...args(true));
    const stockOuts=db.prepare(`SELECT o.id,o.location_id,l.name AS location_name,o.reason,o.note,o.removal_method,o.created_at,
      COUNT(oi.id) AS item_count,COALESCE(SUM(oi.quantity),0) AS total_units,
      (SELECT GROUP_CONCAT(sod.imei_snapshot, ', ') FROM stock_out_device_items sod JOIN stock_out_items soi ON soi.id=sod.stock_out_item_id WHERE soi.stock_out_id=o.id) AS imeis
      FROM stock_outs o JOIN locations l ON l.id=o.location_id
      LEFT JOIN stock_out_items oi ON oi.stock_out_id=o.id
      WHERE (? IS NULL OR o.location_id=?) AND ${dateWhere("o")}
      GROUP BY o.id ORDER BY o.created_at DESC LIMIT 500`).all(...args(true));
    const supplierPayments=db.prepare(`SELECT sp.id,sp.supplier_id,sp.supplier_name_snapshot,sp.amount_minor,
      sp.payment_mode,sp.reference,sp.note,sp.created_at,s.name AS supplier_name
      FROM supplier_payments sp LEFT JOIN suppliers s ON s.id=sp.supplier_id
      WHERE ${dateWhere("sp")} ORDER BY sp.created_at DESC LIMIT 500`).all(from,from,to,to);
    const counts={
      customerReturns:db.prepare(`SELECT COUNT(*) AS count FROM sale_returns r WHERE (? IS NULL OR r.location_id=?) AND ${dateWhere("r")}`).get(...args(true)).count,
      damages:db.prepare(`SELECT COUNT(*) AS count FROM damage_records d WHERE (? IS NULL OR d.location_id=?) AND ${dateWhere("d")}`).get(...args(true)).count
    };
    return {counts,customerReturns,purchaseReturns,damages,replacements,transfers,stockAdjustments,stockOuts,supplierPayments};
  }
  function getSupplierBatchHistory(token,supplierId) {
    auth.requireOwner(token);
    const supplier=db.prepare("SELECT id,name FROM suppliers WHERE id=? AND is_active=1").get(String(supplierId||""));
    if(!supplier)throw new Error("Active supplier was not found.");
    const rows=db.prepare(`SELECT b.id,b.product_id,b.location_id,b.batch_number,b.quantity_received,b.quantity_remaining,
      b.unit_cost_minor,b.unit_selling_price_minor,b.barcode,b.received_at,
      p.name AS product_name,p.product_type,p.category,l.name AS location_name,
      COALESCE(direct_purchase.purchase_number,source_purchase.purchase_number) AS purchase_number,
      COALESCE(direct_purchase.supplier_id,source_purchase.supplier_id) AS resolved_supplier_id,
      COALESCE(b.source_supplier_name,b.supplier_name,direct_purchase.supplier_name,source_purchase.supplier_name) AS resolved_supplier_name
      FROM batches b
      JOIN products p ON p.id=b.product_id
      JOIN locations l ON l.id=b.location_id
      LEFT JOIN purchases direct_purchase ON direct_purchase.id=b.reference_id
      LEFT JOIN purchases source_purchase ON source_purchase.id=b.source_purchase_id
      WHERE COALESCE(direct_purchase.supplier_id,source_purchase.supplier_id)=?
        OR (COALESCE(direct_purchase.supplier_id,source_purchase.supplier_id) IS NULL
          AND lower(trim(COALESCE(b.source_supplier_name,b.supplier_name,direct_purchase.supplier_name,source_purchase.supplier_name,'')))=lower(trim(?)))
      ORDER BY b.received_at DESC,b.rowid DESC`).all(supplier.id,supplier.name);
    return rows.map(row=>({
      batchId:row.id,productId:row.product_id,productName:row.product_name,productType:row.product_type,category:row.category,
      locationId:row.location_id,locationName:row.location_name,batchNumber:row.batch_number||"",
      receivedQuantity:row.quantity_received,remainingQuantity:row.quantity_remaining,receivedAt:row.received_at,
      barcode:row.barcode||"",purchaseNumber:row.purchase_number||null,supplierName:row.resolved_supplier_name||supplier.name,
      purchaseRateMinor:row.unit_cost_minor,sellingRateMinor:row.unit_selling_price_minor
    }));
  }

  function getSupplierAccountSummary(token) {
    const user=auth.requireSession(token);
    if(user.role!=="owner") throw new Error("Supplier account summary is available to the owner only.");
    return db.prepare(`SELECT s.id,s.name,
      COALESCE((SELECT SUM(p.total_minor) FROM purchases p
        WHERE p.status='received' AND (p.supplier_id=s.id OR (p.supplier_id IS NULL AND lower(trim(COALESCE(p.supplier_name,'')))=lower(trim(s.name))))),0) AS purchases_minor,
      COALESCE((SELECT SUM(CAST(ROUND(ri.quantity*ri.unit_cost_minor) AS INTEGER)+ri.tax_minor)
        FROM purchase_return_items ri JOIN purchase_returns pr ON pr.id=ri.purchase_return_id
        WHERE pr.supplier_id=s.id OR (pr.supplier_id IS NULL AND lower(trim(COALESCE(pr.supplier_name_snapshot,'')))=lower(trim(s.name)))),0) AS returns_minor,
      COALESCE((SELECT SUM(sp.amount_minor) FROM supplier_payments sp
        WHERE sp.supplier_id=s.id OR (sp.supplier_id IS NULL AND lower(trim(sp.supplier_name_snapshot))=lower(trim(s.name)))),0) AS payments_minor,
      (SELECT COUNT(*) FROM purchases p WHERE p.status='received'
        AND (p.supplier_id=s.id OR (p.supplier_id IS NULL AND lower(trim(COALESCE(p.supplier_name,'')))=lower(trim(s.name))))) AS purchase_count,
      (SELECT COUNT(*) FROM purchase_returns pr
        WHERE pr.supplier_id=s.id OR (pr.supplier_id IS NULL AND lower(trim(COALESCE(pr.supplier_name_snapshot,'')))=lower(trim(s.name)))) AS return_count,
      (SELECT COUNT(*) FROM supplier_payments sp
        WHERE sp.supplier_id=s.id OR (sp.supplier_id IS NULL AND lower(trim(sp.supplier_name_snapshot))=lower(trim(s.name)))) AS payment_count
      FROM suppliers s WHERE s.is_active=1 ORDER BY lower(s.name),s.id`).all();
  }
  return {createLocation,deactivateLocation,updateLocationGstin,createProduct,updateProduct,deactivateProduct,createProductWithOpeningStock,listCatalogCategories,syncCatalogCategories,createCatalogCategory,renameCatalogCategory,deleteCatalogCategory,getLocations,getProducts,getAvailableDevices,createPurchase,createSale,createReturn,createDamage,createReplacement,getSalesHistory,getInventoryOverview,getBatchInventoryOverview,getProductBatchHistory,getSupplierBatchHistory,getDashboardSummary,getProfitSummary,getSaleDetails,getPurchaseHistory,getPurchaseDetails,getSupplierAccountSummary,getOperationalHistory};
}
module.exports={createCommerceService};
