const { randomUUID } = require("node:crypto");

function createSupplierLedgerService(db, auth) {
  const createPurchaseReturnTx = db.transaction((user, input) => {
    if (user.role !== "owner") throw new Error("Only the owner can record purchase returns.");
    const purchase = db.prepare("SELECT * FROM purchases WHERE id=? AND status='received'").get(input.purchaseId);
    if (!purchase) throw new Error("Select a valid received purchase.");
    const location = db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(purchase.location_id);
    if (!location) throw new Error("The purchase location is no longer active.");
    if (!Array.isArray(input.items) || input.items.length === 0) throw new Error("Purchase return must contain at least one item.");
    if (new Set(input.items.map(entry => entry.purchaseItemId)).size !== input.items.length) throw new Error("Each purchased item can appear only once in a purchase return.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();
    if(idempotencyKey.length>160)throw new Error("Purchase return request key is too long.");
    const requestFingerprint=JSON.stringify({purchaseId:purchase.id,supplierId:input.supplierId||null,reason:String(input.reason||""),reference:String(input.reference||""),items:input.items.map(x=>({purchaseItemId:x.purchaseItemId,quantity:x.quantity,deviceId:x.deviceId||null})).sort((a,b)=>String(a.purchaseItemId).localeCompare(String(b.purchaseItemId)))});
    if(idempotencyKey){
      const existing=db.prepare("SELECT id,return_number,legacy_metadata_json FROM purchase_returns WHERE legacy_source_id=?").get(idempotencyKey);
      if(existing){
        let metadata={};try{metadata=JSON.parse(existing.legacy_metadata_json||"{}");}catch{}
        if(metadata.requestFingerprint!==requestFingerprint)throw new Error("This purchase return request key was already used for a different return.");
        const creditMinor=db.prepare("SELECT COALESCE(SUM(quantity*unit_cost_minor+tax_minor),0) AS amount FROM purchase_return_items WHERE purchase_return_id=?").get(existing.id).amount;
        return {returnId:existing.id,returnNumber:existing.return_number,creditMinor,itemCount:db.prepare("SELECT COUNT(*) AS n FROM purchase_return_items WHERE purchase_return_id=?").get(existing.id).n,replayed:true};
      }
    }
    const prepared = input.items.map(entry => {
      const purchaseItem = db.prepare(`SELECT pi.*,p.product_type FROM purchase_items pi
        JOIN products p ON p.id=pi.product_id WHERE pi.id=? AND pi.purchase_id=?`).get(entry.purchaseItemId, purchase.id);
      if (!purchaseItem || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) {
        throw new Error("Purchase return contains an invalid purchase item or quantity.");
      }
      const returnedSoFar = db.prepare("SELECT COALESCE(SUM(quantity),0) AS quantity,COALESCE(SUM(tax_minor),0) AS tax_minor FROM purchase_return_items WHERE purchase_item_id=?").get(purchaseItem.id);
      const alreadyReturned = returnedSoFar.quantity;
      if (!Number.isSafeInteger(alreadyReturned + entry.quantity) || alreadyReturned + entry.quantity > purchaseItem.quantity) throw new Error("Purchase return quantity cannot exceed the quantity purchased.");
      const originalTaxMinor = Math.round(Number(purchaseItem.line_total_minor||0) * Number(purchaseItem.gst_percent||0) / 100);
      const cumulativeTaxMinor = Math.round(originalTaxMinor * (alreadyReturned + entry.quantity) / purchaseItem.quantity);
      const taxMinor = cumulativeTaxMinor - returnedSoFar.tax_minor;
      if (!Number.isSafeInteger(taxMinor) || taxMinor < 0) throw new Error("Purchase return GST allocation is invalid.");
      const batch = db.prepare("SELECT * FROM batches WHERE id=? AND product_id=? AND location_id=?").get(purchaseItem.batch_id, purchaseItem.product_id, purchase.location_id);
      if (!batch || batch.quantity_remaining < entry.quantity) throw new Error("The selected purchase batch does not have enough remaining stock to return.");
      let device = null;
      if (purchaseItem.product_type === "mobile") {
        if (entry.quantity !== 1 || typeof entry.deviceId !== "string") throw new Error("Mobile purchase returns must select the original IMEI.");
        device = db.prepare("SELECT * FROM devices WHERE id=? AND product_id=? AND batch_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id)").get(entry.deviceId, purchaseItem.product_id, batch.id, purchase.location_id);
        if (!device) throw new Error("The selected IMEI is not available in the original purchase batch.");
      } else if (entry.deviceId) {
        throw new Error("IMEI selection is only valid for mobile products.");
      }
      return { purchaseItem, batch, device, quantity: entry.quantity, taxMinor };
    });
    const returnId = randomUUID();
    const returnNumber = String(input.returnNumber || "").trim() || "PR-" + Date.now().toString(36).toUpperCase() + "-" + randomUUID().slice(0,6).toUpperCase();
    if(input.supplierId&&purchase.supplier_id&&String(input.supplierId)!==purchase.supplier_id)throw new Error("Purchase return supplier must match the supplier on the original purchase.");
    const supplierId = input.supplierId || purchase.supplier_id || null;
    const supplier = supplierId ? db.prepare("SELECT id,name FROM suppliers WHERE id=? AND is_active=1").get(supplierId) : null;
    if (supplierId && !supplier) throw new Error("Select a valid active supplier.");
    if (input.supplierId && !purchase.supplier_id &&
        String(supplier?.name || "").trim().toLowerCase() !== String(purchase.supplier_name || "").trim().toLowerCase()) {
      throw new Error("Purchase return supplier must match the supplier name on the original purchase.");
    }
    const supplierName = supplier?.name || purchase.supplier_name || "";
    db.prepare(`INSERT INTO purchase_returns(id,return_number,purchase_id,supplier_id,supplier_name_snapshot,location_id,reason,reference,created_by,legacy_source_id,legacy_metadata_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(returnId, returnNumber, purchase.id, supplierId, supplierName, purchase.location_id,
      String(input.reason || ""), String(input.reference || ""), user.id,idempotencyKey||null,JSON.stringify({requestFingerprint}));
    let creditMinor = 0;
    for (const entry of prepared) {
      const { purchaseItem, batch, device, quantity, taxMinor } = entry;
      const lineCredit = quantity * purchaseItem.unit_cost_minor + taxMinor;
      if (!Number.isSafeInteger(lineCredit) || !Number.isSafeInteger(creditMinor + lineCredit)) throw new Error("Purchase return credit exceeds the supported money limit.");
      creditMinor += lineCredit;
      db.prepare("UPDATE batches SET quantity_remaining=quantity_remaining-? WHERE id=?").run(quantity, batch.id);
      const current = db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?").get(purchaseItem.product_id, purchase.location_id)?.quantity || 0;
      if (!Number.isSafeInteger(current - quantity) || current < quantity) throw new Error("Location stock is lower than the selected purchase return quantity.");
      db.prepare("UPDATE inventory_balances SET quantity=quantity-?,updated_at=CURRENT_TIMESTAMP WHERE product_id=? AND location_id=?")
        .run(quantity, purchaseItem.product_id, purchase.location_id);
      if (device) db.prepare("UPDATE devices SET status='transferred',location_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(device.id);
      db.prepare(`INSERT INTO purchase_return_items(id,purchase_return_id,purchase_item_id,batch_id,product_id,device_id,quantity,unit_cost_minor,tax_minor)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(randomUUID(), returnId, purchaseItem.id, batch.id, purchaseItem.product_id, device?.id || null, quantity, purchaseItem.unit_cost_minor, taxMinor);
      db.prepare(`INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,created_by,note)
        VALUES (?,?,?,NULL,?,'adjustment','purchase_return',?,?,?)`).run(randomUUID(), purchaseItem.product_id, purchase.location_id, quantity, returnId, user.id, "Purchase return");
    }
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), user.id, "purchase_return_recorded", "purchase_return", returnId,
        JSON.stringify({ returnNumber, purchaseId: purchase.id, itemCount: prepared.length, creditMinor }));
    return { returnId, returnNumber, creditMinor, itemCount: prepared.length };
  });

  const recordSupplierPaymentTx = db.transaction((user, input) => {
    if (user.role !== "owner") throw new Error("Only the owner can record supplier payments.");
    const supplier = db.prepare("SELECT id,name FROM suppliers WHERE id=? AND is_active=1").get(input.supplierId);
    if (!supplier) throw new Error("Select a valid active supplier.");
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new Error("Supplier payment amount must be greater than zero.");
    const paymentMode=String(input.paymentMode||"").trim(),reference=String(input.reference||"").trim(),note=String(input.note||"").trim();
    if(!["Cash","UPI","Bank Transfer","Cheque","Other"].includes(paymentMode))throw new Error("Choose a valid supplier payment mode.");
    if(reference.length>100||note.length>200)throw new Error("Supplier payment reference or note exceeds the allowed length.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();
    if(idempotencyKey.length>160)throw new Error("Supplier payment request key is too long.");
    if(idempotencyKey){
      const existing=db.prepare("SELECT * FROM supplier_payments WHERE legacy_source_id=?").get(idempotencyKey);
      if(existing){
        if(existing.supplier_id!==supplier.id||existing.amount_minor!==input.amountMinor||existing.payment_mode!==paymentMode||existing.reference!==reference||existing.note!==note||existing.created_by!==user.id)throw new Error("This supplier payment request key was already used for a different payment.");
        return {paymentId:existing.id,supplierId:supplier.id,amountMinor:input.amountMinor,replayed:true};
      }
    }
    const paymentId = randomUUID();
    db.prepare(`INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor,payment_mode,reference,note,created_by,legacy_source_id)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(paymentId, supplier.id, supplier.name, input.amountMinor,
        paymentMode, reference, note, user.id,idempotencyKey||null);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(), user.id, "supplier_payment_recorded", "supplier_payment", paymentId,
        JSON.stringify({ supplierId: supplier.id, amountMinor: input.amountMinor, paymentMode: String(input.paymentMode || "") }));
    return { paymentId, supplierId: supplier.id, amountMinor: input.amountMinor };
  });

  function validateSupplierInput(input={},current={}) {
    const name=String(input.name??current.name??"").trim();
    const phone=String(input.phone??current.phone??"").trim();
    const gstin=String(input.gstin??current.gstin??"").trim().toUpperCase();
    const address=String(input.address??current.address??"").trim();
    const note=String(input.note??current.note??"").trim();
    const gstinPattern=/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if(name.length<2||name.length>120)throw new Error("Supplier name must contain 2 to 120 characters.");
    if(phone.length>20||address.length>300||note.length>500)throw new Error("Supplier contact details exceed the allowed length.");
    if(gstin&&!gstinPattern.test(gstin))throw new Error("Enter a valid 15-character GSTIN.");
    return {name,phone:phone||null,gstin:gstin||null,address:address||null,note:note||null};
  }
  function listSuppliers(token) {
    auth.requireOwner(token);
    return db.prepare("SELECT id,name,phone,gstin,address,note,is_active,created_at FROM suppliers WHERE is_active=1 ORDER BY lower(name),id").all();
  }
  function createSupplier(token,input={}) {
    const user=auth.requireOwner(token),supplier=validateSupplierInput(input);
    if(db.prepare("SELECT id FROM suppliers WHERE is_active=1 AND lower(trim(name))=lower(trim(?))").get(supplier.name))throw new Error("A supplier with this name already exists.");
    const id=randomUUID();
    db.prepare("INSERT INTO suppliers(id,name,phone,gstin,address,note) VALUES (?,?,?,?,?,?)").run(id,supplier.name,supplier.phone,supplier.gstin,supplier.address,supplier.note);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"supplier_created","supplier",id,JSON.stringify({name:supplier.name}));
    return {id,...supplier,is_active:1};
  }
  const updateSupplierTx=db.transaction((user,id,oldName,supplier)=>{
    // Attach legacy name-only rows before the supplier's display name changes.
    db.prepare("UPDATE purchases SET supplier_id=? WHERE supplier_id IS NULL AND lower(trim(COALESCE(supplier_name,'')))=lower(trim(?))").run(id,oldName);
    db.prepare("UPDATE purchase_returns SET supplier_id=? WHERE supplier_id IS NULL AND lower(trim(COALESCE(supplier_name_snapshot,'')))=lower(trim(?))").run(id,oldName);
    db.prepare("UPDATE supplier_payments SET supplier_id=? WHERE supplier_id IS NULL AND lower(trim(COALESCE(supplier_name_snapshot,'')))=lower(trim(?))").run(id,oldName);
    db.prepare("UPDATE suppliers SET name=?,phone=?,gstin=?,address=?,note=? WHERE id=?").run(supplier.name,supplier.phone,supplier.gstin,supplier.address,supplier.note,id);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"supplier_updated","supplier",id,JSON.stringify({name:supplier.name}));
    return {id,...supplier,is_active:1};
  });
  function updateSupplier(token,input={}) {
    const user=auth.requireOwner(token),id=String(input.supplierId||"");
    const current=db.prepare("SELECT * FROM suppliers WHERE id=? AND is_active=1").get(id);
    if(!current)throw new Error("Active supplier was not found.");
    const supplier=validateSupplierInput(input,current);
    if(db.prepare("SELECT id FROM suppliers WHERE is_active=1 AND id<>? AND lower(trim(name))=lower(trim(?))").get(id,supplier.name))throw new Error("A supplier with this name already exists.");
    return updateSupplierTx(user,id,current.name,supplier);
  }
  function getSupplierLedger(token,supplierId) {
    auth.requireOwner(token);
    const supplier=db.prepare("SELECT id,name FROM suppliers WHERE id=? AND is_active=1").get(supplierId);
    if(!supplier)throw new Error("Active supplier was not found.");
    const purchases=db.prepare("SELECT p.id,p.purchase_number,p.created_at,p.total_minor,l.name AS location_name FROM purchases p JOIN locations l ON l.id=p.location_id WHERE p.status='received' AND (p.supplier_id=? OR (p.supplier_id IS NULL AND lower(trim(p.supplier_name))=lower(trim(?)))) ORDER BY p.created_at,p.id").all(supplier.id,supplier.name);
    const returns=db.prepare(`SELECT pr.id,pr.return_number,pr.created_at,l.name AS location_name,
      COALESCE((SELECT SUM(pri.quantity*pri.unit_cost_minor+pri.tax_minor) FROM purchase_return_items pri WHERE pri.purchase_return_id=pr.id),0) AS credit_minor
      FROM purchase_returns pr JOIN locations l ON l.id=pr.location_id
      WHERE pr.supplier_id=? OR (pr.supplier_id IS NULL AND lower(trim(COALESCE(pr.supplier_name_snapshot,'')))=lower(trim(?)))
      ORDER BY pr.created_at,pr.id`).all(supplier.id,supplier.name);
    const payments=db.prepare("SELECT id,created_at,amount_minor,payment_mode,reference FROM supplier_payments WHERE supplier_id=? OR (supplier_id IS NULL AND lower(trim(COALESCE(supplier_name_snapshot,'')))=lower(trim(?))) ORDER BY created_at,id").all(supplier.id,supplier.name);
    return [
      ...purchases.map(row=>({id:row.id,at:row.created_at,type:"Purchase",reference:row.purchase_number,location:row.location_name,debit_minor:row.total_minor,credit_minor:0})),
      ...returns.map(row=>({id:row.id,at:row.created_at,type:"Purchase Return",reference:row.return_number,location:row.location_name,debit_minor:0,credit_minor:row.credit_minor})),
      ...payments.map(row=>({id:row.id,at:row.created_at,type:"Payment",reference:[row.payment_mode,row.reference].filter(Boolean).join(" · "),location:"All Locations",debit_minor:0,credit_minor:row.amount_minor}))
    ].sort((a,b)=>String(a.at).localeCompare(String(b.at))||a.id.localeCompare(b.id));
  }

  return {
    listSuppliers(token) { return listSuppliers(token); },
    createSupplier(token,input) { return createSupplier(token,input||{}); },
    updateSupplier(token,input) { return updateSupplier(token,input||{}); },
    getSupplierLedger(token,supplierId) { return getSupplierLedger(token,supplierId); },
    createPurchaseReturn(token, input) {
      return createPurchaseReturnTx(auth.requireSession(token), input || {});
    },
    recordSupplierPayment(token, input) {
      return recordSupplierPaymentTx(auth.requireSession(token), input || {});
    }
  };
}

module.exports = { createSupplierLedgerService };
