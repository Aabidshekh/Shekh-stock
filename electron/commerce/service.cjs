const { randomUUID } = require("node:crypto");

function createCommerceService(db, auth) {
  const location = db.prepare("SELECT id,type FROM locations WHERE id=? AND is_active=1");
  const product = db.prepare("SELECT * FROM products WHERE id=? AND is_active=1");
  const balance = db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?");
  const setBalance = db.prepare(`INSERT INTO inventory_balances(product_id,location_id,quantity,updated_at)
    VALUES (?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=excluded.quantity,updated_at=CURRENT_TIMESTAMP`);
  const audit = db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)");
  const movement = db.prepare(`INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,created_by,note)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);

  const createPurchaseTx = db.transaction((user, input) => {
    if (user.role !== "owner") throw new Error("Only the owner can record purchases.");
    const target = location.get(input.locationId);
    if (!target) throw new Error("Select a valid active shop or godown.");
    if (!Array.isArray(input.items) || input.items.length === 0) throw new Error("Purchase must contain at least one item.");
    const purchaseId = randomUUID();
    const purchaseNumber = String(input.purchaseNumber || "").trim() || "PO-" + Date.now().toString(36).toUpperCase();
    const prepared = input.items.map(item => {
      const p = product.get(item.productId);
      if (!p || !Number.isFinite(item.quantity) || item.quantity <= 0 ||
          !Number.isSafeInteger(item.unitCostMinor) || item.unitCostMinor < 0) {
        throw new Error("Purchase contains an invalid product, quantity or purchase price.");
      }
      const gst = item.gstPercent === undefined ? p.gst_percent : item.gstPercent;
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) throw new Error("GST rate must be between 0 and 100.");
      if (p.product_type === "mobile" && (!Array.isArray(item.imeis) || item.imeis.length !== item.quantity ||
          !Number.isInteger(item.quantity) || item.imeis.some(imei => typeof imei !== "string" || !/^\\d{15}$/.test(imei)) ||
          new Set(item.imeis).size !== item.imeis.length)) {
        throw new Error("Every purchased mobile phone must have one unique 15-digit IMEI.");
      }
      return { ...item, gst, line: Math.round(item.quantity * item.unitCostMinor) };
    });
    const subtotal = prepared.reduce((sum,item)=>sum+item.line,0);
    const tax = prepared.reduce((sum,item)=>sum+Math.round(item.line*item.gst/100),0);
    db.prepare(`INSERT INTO purchases(id,purchase_number,location_id,supplier_name,subtotal_minor,tax_minor,total_minor,status,created_by)
      VALUES (?,?,?,?,?,?,?,'received',?)`).run(purchaseId,purchaseNumber,input.locationId,String(input.supplierName||""),subtotal,tax,subtotal+tax,user.id);
    for (const item of prepared) {
      const batchId = randomUUID(), purchaseItemId = randomUUID();
      db.prepare(`INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,supplier_name,reference_id)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(batchId,item.productId,input.locationId,String(item.batchNumber||""),item.quantity,item.quantity,item.unitCostMinor,String(input.supplierName||""),purchaseId);
      db.prepare(`INSERT INTO purchase_items(id,purchase_id,product_id,batch_id,quantity,unit_cost_minor,gst_percent,line_total_minor)
        VALUES (?,?,?,?,?,?,?,?)`).run(purchaseItemId,purchaseId,item.productId,batchId,item.quantity,item.unitCostMinor,item.gst,item.line);
      const current=balance.get(item.productId,input.locationId)?.quantity||0;
      setBalance.run(item.productId,input.locationId,current+item.quantity);
      movement.run(randomUUID(),item.productId,null,input.locationId,item.quantity,"purchase","purchase",purchaseId,user.id,"Purchase received");
      if (product.get(item.productId).product_type === "mobile") {
        for (const imei of item.imeis) {
          db.prepare(`INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor)
            VALUES (?,?,?,?,?,'in_stock',?,?)`).run(randomUUID(),imei,item.productId,input.locationId,batchId,item.unitCostMinor,product.get(item.productId).selling_price_minor);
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
    const saleId = randomUUID();
    const invoiceNumber = String(input.invoiceNumber||"").trim() || "INV-" + Date.now().toString(36).toUpperCase();
    const prepared = input.items.map(item => {
      const p=product.get(item.productId);
      if (!p || !Number.isFinite(item.quantity) || item.quantity<=0 ||
          !Number.isSafeInteger(item.unitPriceMinor) || item.unitPriceMinor<0) throw new Error("Sale contains an invalid product, quantity or price.");
      if (p.product_type==="mobile" && (!item.deviceId || item.quantity!==1)) throw new Error("Each mobile phone sale must include its unique IMEI and quantity must be 1.");
      const gst=item.gstPercent===undefined?p.gst_percent:item.gstPercent;
      if (!Number.isFinite(gst)||gst<0||gst>100) throw new Error("GST rate must be between 0 and 100.");
      return {...item,gst,line:Math.round(item.quantity*item.unitPriceMinor)};
    });
    const subtotal=prepared.reduce((sum,item)=>sum+item.line,0);
    const discount=input.discountMinor===undefined?0:input.discountMinor;
    if (!Number.isSafeInteger(discount)||discount<0||discount>subtotal) throw new Error("Discount must be a valid amount not greater than the subtotal.");
    const taxable=subtotal-discount;
    const tax=prepared.reduce((sum,item)=>sum+Math.round((item.line-(subtotal?discount*item.line/subtotal:0))*item.gst/100),0);
    const total=taxable+tax;
    db.prepare(`INSERT INTO sales(id,invoice_number,location_id,customer_name,customer_phone,subtotal_minor,discount_minor,tax_minor,total_minor,status,created_by,idempotency_key,completed_at)
      VALUES (?,?,?,?,?,?,?,?,?,'draft',?,?,CURRENT_TIMESTAMP)`)
      .run(saleId,invoiceNumber,locationId,String(input.customerName||""),String(input.customerPhone||""),subtotal,discount,tax,total,user.id,input.idempotencyKey||null);
    for (const item of prepared) {
      const current=balance.get(item.productId,locationId)?.quantity||0;
      if (current<item.quantity) throw new Error("Insufficient stock for product: "+product.get(item.productId).name);
      let unitCost=0;
      if (item.deviceId) {
        const device=db.prepare("SELECT * FROM devices WHERE id=? AND product_id=? AND location_id=? AND status='in_stock'").get(item.deviceId,item.productId,locationId);
        if (!device) throw new Error("Selected IMEI is not available at this shop.");
        unitCost=device.purchase_price_minor;
        db.prepare("UPDATE devices SET status='sold',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.id);
        if (device.batch_id) db.prepare("UPDATE batches SET quantity_remaining=MAX(0,quantity_remaining-1) WHERE id=?").run(device.batch_id);
      } else {
        let remaining=item.quantity;
        const batches=db.prepare("SELECT * FROM batches WHERE product_id=? AND location_id=? AND quantity_remaining>0 ORDER BY received_at,id").all(item.productId,locationId);
        for (const batch of batches) {
          if (remaining<=0) break;
          const take=Math.min(remaining,batch.quantity_remaining);
          if (item.batchId && batch.id!==item.batchId) continue;
          db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(take,batch.id);
          unitCost += take*batch.unit_cost_minor;
          remaining -= take;
        }
        if (remaining>0) {
          if (item.batchId) throw new Error("Selected batch does not contain enough stock.");
          throw new Error("Stock batches are missing for this product. Reconcile opening stock before sale.");
        }
        unitCost=Math.round(unitCost/item.quantity);
      }
      const lineTotal=item.line+Math.round((item.line-(subtotal?discount*item.line/subtotal:0))*item.gst/100);
      db.prepare(`INSERT INTO sale_items(id,sale_id,product_id,device_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(),saleId,item.productId,item.deviceId||null,item.quantity,item.unitPriceMinor,unitCost,item.gst,lineTotal);
      setBalance.run(item.productId,locationId,current-item.quantity);
      movement.run(randomUUID(),item.productId,locationId,null,item.quantity,"sale","sale",saleId,user.id,"Sale completed");
    }
    db.prepare("UPDATE sales SET status='completed' WHERE id=?").run(saleId);
    audit.run(randomUUID(),user.id,"sale_completed","sale",saleId,JSON.stringify({invoiceNumber,itemCount:prepared.length,totalMinor:total}));
    return {saleId,invoiceNumber,subtotalMinor:subtotal,discountMinor:discount,taxMinor:tax,totalMinor:total};
  });

  function createPurchase(token,input){const user=auth.requireSession(token);return createPurchaseTx(user,input);}
  function createSale(token,input){const user=auth.requireSession(token);return createSaleTx(user,input);}
  function getSalesHistory(token,filters={}) {
    const user=auth.requireSession(token);
    const locationId=user.role==="owner"?(filters.locationId||null):user.locationId;
    const from=filters.from||null,to=filters.to||null;
    const rows=db.prepare(`SELECT s.id,s.invoice_number,s.location_id,s.customer_name,s.customer_phone,s.subtotal_minor,s.discount_minor,s.tax_minor,s.total_minor,s.status,s.created_at,l.name AS location_name
      FROM sales s JOIN locations l ON l.id=s.location_id
      WHERE (? IS NULL OR s.location_id=?) AND (? IS NULL OR date(s.created_at)>=date(?)) AND (? IS NULL OR date(s.created_at)<=date(?))
      ORDER BY s.created_at DESC LIMIT 500`).all(locationId,locationId,from,from,to,to);
    return rows;
  }
  function getInventoryOverview(token) {
    const user=auth.requireSession(token);
    const locationId=user.role==="owner"?null:user.locationId;
    const rows=db.prepare(`SELECT p.id,p.name,p.brand,p.model,p.category,p.product_type,p.barcode,
      b.location_id,l.name AS location_name,b.quantity,p.low_stock_limit,
      CASE WHEN b.quantity<=p.low_stock_limit THEN 1 ELSE 0 END AS is_low_stock
      FROM inventory_balances b JOIN products p ON p.id=b.product_id JOIN locations l ON l.id=b.location_id
      WHERE (? IS NULL OR b.location_id=?) AND p.is_active=1 ORDER BY l.name,p.category,p.name`).all(locationId,locationId);
    return rows;
  }
  return {createPurchase,createSale,getSalesHistory,getInventoryOverview};
}
module.exports={createCommerceService};
