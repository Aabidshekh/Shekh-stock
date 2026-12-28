const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3-multiple-ciphers");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createCommerceService } = require("../electron/commerce/service.cjs");
const { createSupplierLedgerService } = require("../electron/commerce/supplier-ledger.cjs");
const TEST_PASSWORD = ["Correct","Horse","42!"].join("-");

function setup() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
  for (const file of [
    "002_batches_and_immutability.sql","003_persistent_app_storage.sql","004_returns_and_damage.sql",
    "005_transfer_batch_cost.sql","006_purchase_idempotency.sql","007_batch_selling_price.sql",
    "008_transfer_batch_price_layers.sql","009_legacy_import_archive.sql","010_legacy_commerce_ledgers.sql",
    "011_legacy_catalog_mapping.sql","012_legacy_transaction_staging.sql","013_legacy_operational_history.sql",
    "016_imei_transfers.sql","017_sale_cost_confidence.sql","018_sale_invoice_snapshots.sql","019_imei_stock_out.sql","020_replacement_receipts.sql","021_owner_notifications.sql","022_damaged_customer_returns.sql"
  ]) db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations",file),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","023_batch_barcodes.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","024_sale_taxable_revenue.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","025_location_categories.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","026_purchase_supplier_links.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","027_purchase_return_gst.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","028_product_tax_metadata.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","029_persistent_login_throttling.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","030_sale_request_fingerprints.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","033_exact_damage_cost.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","034_damage_idempotency.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","035_supplier_legacy_link_immutability.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","036_exact_sale_cost_layers.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","037_sale_hsn_snapshot.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","038_sale_product_name_snapshot.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","041_batch_source_provenance.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations","042_damage_source_layers.sql"),"utf8"));
  if(!db.pragma("table_info(batches)").some(column=>column.name==="barcode")) throw new Error("Batch barcode migration was not applied.");
  const auth=createAuthService(db);
  return {db,auth};
}

async function loginStaff(auth,username,password){
  const first=await auth.login({username,password});
  if(first.user.role!=="staff"||!first.user.mustChangePassword)return first.token;
  const changedPassword=password+"-Changed!";
  await auth.changePassword(first.token,password,changedPassword);
  return (await auth.login({username,password:changedPassword})).token;
}

test("owner can record supplier payment and purchase return with stock, batch and audit updates", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500}]});
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id,reference_type FROM stock_movements WHERE reference_id=?").get(purchase.purchaseId), {
    movement_type:"purchase",quantity:5,from_location_id:null,to_location_id:"shop-a",reference_type:"purchase"
  });
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const returnInput={purchaseId:purchase.purchaseId,supplierId:"sup-a",reason:"Defective",idempotencyKey:"purchase-return-once",items:[{purchaseItemId:purchaseItem.id,quantity:2}]};
  const returned=ledger.createPurchaseReturn(owner,returnInput);
  const returnReplay=ledger.createPurchaseReturn(owner,returnInput);
  assert.equal(returned.creditMinor,472);
  assert.equal(returnReplay.returnId,returned.returnId);
  assert.equal(returnReplay.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE reference_id=?").get(purchase.purchaseId).quantity_remaining,3);
  const paymentInput={supplierId:"sup-a",amountMinor:250,paymentMode:"UPI",reference:"TXN-1",idempotencyKey:"supplier-payment-once"};
  const payment=ledger.recordSupplierPayment(owner,paymentInput);
  const paymentReplay=ledger.recordSupplierPayment(owner,paymentInput);
  assert.equal(payment.amountMinor,250);
  assert.equal(paymentReplay.paymentId,payment.paymentId);
  assert.equal(paymentReplay.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,1);
  const summary=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="sup-a");
  assert.equal(summary.purchases_minor,1180);
  assert.equal(summary.returns_minor,472);
  assert.equal(summary.payments_minor,250);
  assert.equal(summary.purchases_minor-summary.returns_minor-summary.payments_minor,458);
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id,reference_type FROM stock_movements WHERE reference_id=?").get(returned.returnId), {
    movement_type:"adjustment",quantity:2,from_location_id:"shop-a",to_location_id:null,reference_type:"purchase_return"
  });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='purchase_return_recorded' AND entity_id=?").get(returned.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id IN (?,?)").get(returned.returnId,payment.paymentId).n,2);
  const directory=createSupplierLedgerService(db,auth);
  directory.updateSupplier(owner,{supplierId:"sup-a",name:"Supplier A Renamed",phone:"9876543210"});
  const renamedSummary=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="sup-a");
  assert.equal(renamedSummary.purchases_minor,1180);
  assert.equal(renamedSummary.returns_minor,472);
  assert.equal(renamedSummary.payments_minor,250);
  assert.equal(renamedSummary.purchase_count,1);
  assert.equal(renamedSummary.return_count,1);
  assert.equal(renamedSummary.payment_count,1);
  const ledgerRows=directory.getSupplierLedger(owner,"sup-a");
  assert.deepEqual(ledgerRows.map(row=>row.type).sort(),["Payment","Purchase","Purchase Return"].sort());
  assert.equal(ledgerRows.find(row=>row.type==="Purchase").debit_minor,1180);
  db.close();
});


test("partial supplier returns allocate original purchase GST cumulatively without losing paise", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-supplier-rounding",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-supplier-rounding",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-supplier-rounding','Shop Supplier Rounding','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('supplier-rounding-item','Supplier Rounding Item','accessory',18)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('supplier-rounding','Supplier Rounding')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-supplier-rounding",supplierName:"Supplier Rounding",items:[
    {productId:"supplier-rounding-item",quantity:3,unitCostMinor:1,gstPercent:18}
  ]});
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const credits=[];
  for(let i=0;i<3;i++){
    const returned=ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,supplierId:"supplier-rounding",idempotencyKey:"supplier-rounding-return-"+i,items:[
      {purchaseItemId:purchaseItem.id,quantity:1}
    ]});
    credits.push(returned.creditMinor);
  }
  assert.deepEqual(credits,[1,2,1]);
  assert.equal(credits.reduce((sum,value)=>sum+value,0),4);
  const summary=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="supplier-rounding");
  assert.equal(summary.purchases_minor,4);
  assert.equal(summary.returns_minor,4);
  assert.equal(summary.purchases_minor-summary.returns_minor,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='supplier-rounding-item' AND location_id='shop-supplier-rounding'").get().quantity,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE reference_id=?").get(purchase.purchaseId).quantity_remaining,0);
  db.close();
});


test("supplier ledger includes legacy payments matched by supplier-name snapshot", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-legacy-supplier-payment",displayName:"Owner",password:TEST_PASSWORD});
  const ownerToken=(await auth.login({username:"owner-legacy-supplier-payment",password:TEST_PASSWORD})).token;
  const owner=auth.requireSession(ownerToken);
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('legacy-supplier','Legacy Supplier')").run();
  db.prepare("INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor,payment_mode,reference,note,created_by) VALUES ('legacy-payment',NULL,'Legacy Supplier',725,'Cash','OLD-REF','Imported payment',?)").run(owner.id);
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  ledger.updateSupplier(ownerToken,{supplierId:"legacy-supplier",name:"Renamed Legacy Supplier"});
  assert.equal(db.prepare("SELECT supplier_id FROM supplier_payments WHERE id='legacy-payment'").get().supplier_id,"legacy-supplier");
  const summary=commerce.getSupplierAccountSummary(ownerToken).find(row=>row.id==="legacy-supplier");
  const rows=ledger.getSupplierLedger(ownerToken,"legacy-supplier");
  assert.equal(summary.payments_minor,725);
  assert.equal(rows.length,1);
  assert.equal(rows[0].type,"Payment");
  assert.equal(rows[0].credit_minor,725);
  db.close();
});


test("supplier return ledger prefers its stable supplier ID over an old name snapshot", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-supplier-id-priority",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-supplier-id-priority",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-supplier-id','Shop Supplier ID','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('supplier-id-item','Supplier ID Item','accessory')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('supplier-a','Supplier A'),('supplier-b','Supplier B')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-supplier-id",supplierName:"Supplier B",items:[
    {productId:"supplier-id-item",quantity:1,unitCostMinor:100}
  ]});
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const purchaseRow=db.prepare("SELECT batch_id,product_id,unit_cost_minor FROM purchase_items WHERE id=?").get(purchaseItem.id);
  const ownerId=auth.requireSession(owner).id;
  db.prepare(`INSERT INTO purchase_returns(id,return_number,purchase_id,supplier_id,supplier_name_snapshot,location_id,created_by)
    VALUES ('conflicting-return','PR-CONFLICT',?,'supplier-b','Supplier A','shop-supplier-id',?)`).run(purchase.purchaseId,ownerId);
  db.prepare(`INSERT INTO purchase_return_items(id,purchase_return_id,purchase_item_id,batch_id,product_id,quantity,unit_cost_minor,tax_minor)
    VALUES ('conflicting-return-item','conflicting-return',?,?,?,1,?,0)`).run(purchaseItem.id,purchaseRow.batch_id,purchaseRow.product_id,purchaseRow.unit_cost_minor);
  const supplierA=ledger.getSupplierLedger(owner,"supplier-a");
  const supplierB=ledger.getSupplierLedger(owner,"supplier-b");
  assert.equal(supplierA.some(row=>row.type==="Purchase Return"),false);
  assert.equal(supplierB.filter(row=>row.type==="Purchase Return").length,1);
  assert.equal(commerce.getSupplierAccountSummary(owner).find(row=>row.id==="supplier-a").returns_minor,0);
  assert.equal(commerce.getSupplierAccountSummary(owner).find(row=>row.id==="supplier-b").returns_minor,100);
  db.close();
});

test("supplier directory and ledger are normalized, audited and owner-only", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const ledger=createSupplierLedgerService(db,auth);
  const created=ledger.createSupplier(owner,{name:"Vendor A",phone:"9876543210",gstin:"27AAPFU0939F1ZV",address:"Jaipur",note:"Primary vendor"});
  assert.equal(created.name,"Vendor A");
  assert.equal(ledger.listSuppliers(owner).length,1);
  assert.throws(()=>ledger.createSupplier(owner,{name:" vendor a "}),/already exists/);
  const updated=ledger.updateSupplier(owner,{supplierId:created.id,name:"Vendor A Updated",phone:"9876543211",gstin:"",address:"Jaipur City"});
  assert.equal(updated.name,"Vendor A Updated");
  assert.equal(ledger.listSuppliers(owner)[0].phone,"9876543211");
  assert.deepEqual(ledger.getSupplierLedger(owner,created.id),[]);
  await auth.createStaff(owner,{username:"staff",displayName:"Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff","Staff-Password-42!");
  assert.throws(()=>ledger.listSuppliers(staff),/Owner permission/);
  assert.throws(()=>ledger.createSupplier(staff,{name:"Nope"}),/Owner permission/);
  assert.throws(()=>ledger.updateSupplier(staff,{supplierId:created.id,name:"Nope"}),/Owner permission/);
  assert.throws(()=>ledger.getSupplierLedger(staff,created.id),/Owner permission/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_type='supplier'").get().n,2);
  db.close();
});

test("supplier ledger writes reject staff, invalid amounts and over-returns without partial stock changes", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','USB Cable','accessory')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:2,unitCostMinor:200}]});
  const item=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  await auth.createStaff(owner,{username:"staff",displayName:"Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff","Staff-Password-42!");
  assert.throws(()=>ledger.recordSupplierPayment(staff,{supplierId:"sup-a",amountMinor:100}),/owner/);
  assert.throws(()=>ledger.createPurchaseReturn(staff,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:1}]}),/owner/);
  assert.throws(()=>ledger.recordSupplierPayment(owner,{supplierId:"sup-a",amountMinor:0}),/greater than zero/);
  assert.throws(()=>ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:3}]}),/cannot exceed/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,0);
  db.close();
});


test("supplier return can send a customer-returned mobile IMEI back to the original supplier", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Phone','mobile')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth),ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"phone",quantity:1,unitCostMinor:100000,imeis:["123456789012345"]}]});
  const item=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const device=db.prepare("SELECT id FROM devices WHERE imei='123456789012345'").get();
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:120000}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  const customerReturn=commerce.createReturn(owner,{saleId:sale.saleId,items:[{saleItemId:saleItem.id,deviceId:device.id,quantity:1}]});
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"returned");
  const returned=ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,supplierId:"sup-a",reason:"Customer return sent to supplier",items:[{purchaseItemId:item.id,deviceId:device.id,quantity:1}]});
  assert.equal(returned.creditMinor,100000);
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"transferred");
  assert.equal(db.prepare("SELECT location_id FROM devices WHERE id=?").get(device.id).location_id,null);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE reference_id=?").get(purchase.purchaseId).quantity_remaining,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale' AND reference_id=?").get(sale.saleId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale_return' AND reference_id=?").get(customerReturn.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='purchase_return' AND reference_id=?").get(returned.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='customer_return_received' AND entity_id=?").get(customerReturn.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='purchase_return_recorded' AND entity_id=?").get(returned.returnId).n,1);
  db.close();
});


test("supplier purchase return rejects a mobile IMEI already removed through stock out", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Phone','mobile')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth),ledger=createSupplierLedgerService(db,auth);
  const {createInventoryService}=require("../electron/inventory/service.cjs");
  const inventory=createInventoryService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"phone",quantity:1,unitCostMinor:100000,imeis:["323456789012345"]}]});
  const item=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const device=db.prepare("SELECT id FROM devices WHERE imei='323456789012345'").get();
  inventory.createStockOut(owner,{locationId:"shop-a",reason:"Internal sample",idempotencyKey:"supplier-return-stockout",items:[{productId:"phone",quantity:1,deviceIds:[device.id]}]});
  assert.throws(()=>ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,supplierId:"sup-a",items:[{purchaseItemId:item.id,deviceId:device.id,quantity:1}]}),/batch does not have enough remaining stock/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  db.close();
});

test("normalized purchase automatically creates and reuses a case-insensitive supplier master", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','USB Cable','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:1,unitCostMinor:100}]});
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:" supplier a ",items:[{productId:"p1",quantity:1,unitCostMinor:100}]});
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM suppliers WHERE lower(trim(name))='supplier a'").get().n,1);
  assert.equal(commerce.getSupplierAccountSummary(owner).length,1);
  db.close();
});


test("GST-exclusive taxable revenue drives profit and dashboard profit, not the GST-inclusive grand total",async()=>{
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-gst",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-gst",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-gst','Shop GST','shop')").run();
  db.prepare("UPDATE locations SET gstin='08ABCDE1234F1Z5' WHERE id='shop-gst'").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor,gst_percent) VALUES ('gst-product','GST Accessory','accessory',10000,11800,18)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-gst",supplierName:"GST Supplier",items:[{productId:"gst-product",quantity:2,unitCostMinor:10000,unitSellingPriceMinor:11800}]});
  const sale=commerce.createSale(owner,{locationId:"shop-gst",invoiceType:"gst",customerStateCode:"08",items:[{productId:"gst-product",quantity:1,unitPriceMinor:11800,gstPercent:18}]});
  const stored=db.prepare("SELECT subtotal_minor,discount_minor,tax_minor,total_minor,taxable_total_minor FROM sales WHERE id=?").get(sale.saleId);
  const line=db.prepare("SELECT line_total_minor,taxable_line_minor FROM sale_items WHERE sale_id=?").get(sale.saleId);
  assert.deepEqual(stored,{subtotal_minor:11800,discount_minor:0,tax_minor:2124,total_minor:13924,taxable_total_minor:11800});
  assert.deepEqual(line,{line_total_minor:13924,taxable_line_minor:11800});
  const profit=commerce.getProfitSummary(owner);
  assert.equal(profit.sales_revenue_minor,11800);
  assert.equal(profit.verified_cogs_minor,10000);
  assert.equal(profit.gross_profit_minor,1800);
  const today=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
  const dashboard=commerce.getDashboardSummary(owner,{from:today,to:today,locationId:"shop-gst"});
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_revenue_minor||0),0),11800);
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_cogs_minor||0),0),10000);
  assert.equal(dashboard.totals.discount_minor,0);
  assert.equal(dashboard.dailySales.reduce((sum,row)=>sum+Number(row.units_sold||0),0),1);
  assert.equal(dashboard.dailySales.reduce((sum,row)=>sum+Number(row.discount_minor||0),0),0);
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.damage_loss_minor||0),0),0);
  const details=commerce.getSaleDetails(owner,sale.saleId);
  assert.equal(details.sale.taxable_total_minor,11800);
  assert.equal(details.items[0].taxable_line_minor,11800);
});


test("partial customer returns allocate GST-inclusive taxable revenue cumulatively without losing paise",async()=>{
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-partial-return-rounding",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-partial-return-rounding",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES ('shop-partial-return','Shop Partial Return','shop','08ABCDE1234F1Z5')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor,gst_percent) VALUES ('partial-return-item','Partial Return Item','accessory',1,5,18)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-partial-return",supplierName:"Supplier",items:[
    {productId:"partial-return-item",quantity:3,unitCostMinor:1,unitSellingPriceMinor:5}
  ]});
  const sale=commerce.createSale(owner,{locationId:"shop-partial-return",invoiceType:"gst",customerStateCode:"08",items:[
    {productId:"partial-return-item",quantity:3,unitPriceMinor:5,gstPercent:18,priceIncludesGst:true}
  ]});
  const saleItem=db.prepare("SELECT id,taxable_line_minor FROM sale_items WHERE sale_id=?").get(sale.saleId);
  assert.equal(saleItem.taxable_line_minor,13);
  for(let i=0;i<3;i++){
    commerce.createReturn(owner,{saleId:sale.saleId,idempotencyKey:"partial-return-"+i,items:[
      {saleItemId:saleItem.id,quantity:1,condition:"good"}
    ]});
  }
  const profit=commerce.getProfitSummary(owner,{locationId:"shop-partial-return"});
  assert.equal(profit.customer_return_revenue_minor,13);
  assert.equal(profit.net_revenue_minor,0);
  assert.equal(profit.returned_cost_credit_minor,3);
  assert.equal(profit.net_cogs_minor,0);
  const today=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
  const dashboard=commerce.getDashboardSummary(owner,{from:today,to:today,locationId:"shop-partial-return"});
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_revenue_minor||0),0),0);
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_cogs_minor||0),0),0);
  db.close();
});

test("discount allocation keeps GST, taxable line values and invoice totals in exact paise balance",async()=>{
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-rounding",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-rounding",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES ('shop-rounding','Shop Rounding','shop','08ABCDE1234F1Z5')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor,gst_percent) VALUES ('round-p1','Accessory 18','accessory',5000,10000,18),('round-p2','Accessory 5','accessory',6000,11800,5)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-rounding",supplierName:"Supplier",items:[
    {productId:"round-p1",quantity:1,unitCostMinor:5000,unitSellingPriceMinor:10000},
    {productId:"round-p2",quantity:1,unitCostMinor:6000,unitSellingPriceMinor:11800}
  ]});
  const sale=commerce.createSale(owner,{locationId:"shop-rounding",invoiceType:"gst",discountMinor:1000,customerStateCode:"08",items:[
    {productId:"round-p1",quantity:1,unitPriceMinor:10000,gstPercent:18},
    {productId:"round-p2",quantity:1,unitPriceMinor:11800,gstPercent:5}
  ]});
  const header=db.prepare("SELECT subtotal_minor,discount_minor,tax_minor,total_minor,taxable_total_minor FROM sales WHERE id=?").get(sale.saleId);
  const lines=db.prepare("SELECT line_total_minor,taxable_line_minor FROM sale_items WHERE sale_id=? ORDER BY rowid").all(sale.saleId);
  assert.deepEqual(header,{subtotal_minor:21800,discount_minor:1000,tax_minor:2280,total_minor:23080,taxable_total_minor:20800});
  assert.equal(lines.reduce((sum,row)=>sum+row.taxable_line_minor,0),header.taxable_total_minor);
  assert.equal(lines.reduce((sum,row)=>sum+row.line_total_minor,0),header.total_minor);
  const today=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
  const dashboard=commerce.getDashboardSummary(owner,{from:today,to:today,locationId:"shop-rounding"});
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_revenue_minor||0),0),header.taxable_total_minor);
  assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_cogs_minor||0),0),11000);
});


test("tiny multi-line discounts never create negative allocations or inflate an invoice line",async()=>{
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-tiny-discount",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-tiny-discount",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-tiny','Shop Tiny','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor,gst_percent) VALUES ('tiny-p1','Tiny Item','accessory',0,1,0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-tiny",supplierName:"Supplier",items:[{productId:"tiny-p1",quantity:4,unitCostMinor:0,unitSellingPriceMinor:1}]});
  const sale=commerce.createSale(owner,{locationId:"shop-tiny",discountMinor:2,items:[
    {productId:"tiny-p1",quantity:1,unitPriceMinor:1,gstPercent:0},
    {productId:"tiny-p1",quantity:1,unitPriceMinor:1,gstPercent:0},
    {productId:"tiny-p1",quantity:1,unitPriceMinor:1,gstPercent:0},
    {productId:"tiny-p1",quantity:1,unitPriceMinor:1,gstPercent:0}
  ]});
  const header=db.prepare("SELECT subtotal_minor,discount_minor,total_minor,taxable_total_minor FROM sales WHERE id=?").get(sale.saleId);
  const lines=db.prepare("SELECT line_total_minor,taxable_line_minor FROM sale_items WHERE sale_id=? ORDER BY rowid").all(sale.saleId);
  assert.deepEqual(header,{subtotal_minor:4,discount_minor:2,total_minor:2,taxable_total_minor:2});
  assert.ok(lines.every(row=>row.taxable_line_minor>=0&&row.taxable_line_minor<=1));
  assert.equal(lines.reduce((sum,row)=>sum+row.taxable_line_minor,0),header.taxable_total_minor);
  assert.equal(lines.reduce((sum,row)=>sum+row.line_total_minor,0),header.total_minor);
});


test("supplier purchase return GST is allocated cumulatively without losing paise across partial returns", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-gst-return",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-gst-return",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-gst','GST Shop','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('gst-item','GST Item','accessory',18,200)").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-gst",supplierName:"GST Supplier",items:[{productId:"gst-item",quantity:3,unitCostMinor:101,unitSellingPriceMinor:200}]});
  assert.equal(purchase.totalMinor,358);
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const credits=[];
  for(let i=0;i<3;i++){
    const result=ledger.createPurchaseReturn(owner,{
      purchaseId:purchase.purchaseId,
      reason:"Partial GST return "+i,
      idempotencyKey:"gst-return-"+i,
      items:[{purchaseItemId:purchaseItem.id,quantity:1}]
    });
    credits.push(result.creditMinor);
  }
  assert.deepEqual(credits,[119,120,119]);
  assert.equal(db.prepare("SELECT SUM(tax_minor) AS tax FROM purchase_return_items WHERE purchase_item_id=?").get(purchaseItem.id).tax,55);
  const summary=commerce.getSupplierAccountSummary(owner).find(row=>row.name==="GST Supplier");
  assert.equal(summary.purchases_minor,358);
  assert.equal(summary.returns_minor,358);
  assert.equal(summary.purchases_minor-summary.returns_minor-summary.payments_minor,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='gst-item' AND location_id='shop-gst'").get().quantity,0);
  db.close();
});

test("schema v27 backfills partial supplier return GST with cumulative paise allocation", () => {
  const db=new Database(":memory:");
  db.exec(`
    CREATE TABLE purchase_items(id TEXT PRIMARY KEY,quantity REAL NOT NULL,line_total_minor INTEGER NOT NULL,gst_percent REAL NOT NULL);
    CREATE TABLE purchase_returns(id TEXT PRIMARY KEY,created_at TEXT NOT NULL);
    CREATE TABLE purchase_return_items(id TEXT PRIMARY KEY,purchase_return_id TEXT NOT NULL,purchase_item_id TEXT,quantity REAL NOT NULL,unit_cost_minor INTEGER NOT NULL);
    INSERT INTO purchase_items VALUES ('pi-1',3,303,18);
    INSERT INTO purchase_returns VALUES ('pr-1','2026-01-01'),('pr-2','2026-01-02'),('pr-3','2026-01-03');
    INSERT INTO purchase_return_items VALUES ('pri-1','pr-1','pi-1',1,101),('pri-2','pr-2','pi-1',1,101),('pri-3','pr-3','pi-1',1,101);
  `);
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/027_purchase_return_gst.sql"),"utf8"));
  assert.deepEqual(db.prepare("SELECT tax_minor FROM purchase_return_items ORDER BY id").all().map(row=>row.tax_minor),[18,19,18]);
  db.close();
});


test("commerce rejects unsafe integer quantities before writing purchases or invoices", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('p1','USB Cable','accessory',500)").run();
  const commerce=createCommerceService(db,auth),unsafe=Number.MAX_SAFE_INTEGER+1;
  assert.throws(()=>commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"p1",quantity:unsafe,unitCostMinor:1}]}),/invalid product, quantity or purchase price/i);
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"p1",quantity:unsafe,unitPriceMinor:500}]}),/invalid product, quantity or price/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sales").get().n,0);
  db.close();
});


test("legacy purchase return cannot be reassigned to a different supplier", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-legacy-return-supplier",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-legacy-return-supplier",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('legacy-return-shop','Legacy Return Shop','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('legacy-return-item','Legacy Return Item','accessory')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('legacy-return-supplier-a','Supplier A'),('legacy-return-supplier-b','Supplier B')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"legacy-return-shop",supplierName:"Supplier A",items:[
    {productId:"legacy-return-item",quantity:2,unitCostMinor:100}
  ]});
  db.prepare("UPDATE purchases SET supplier_id=NULL WHERE id=?").run(purchase.purchaseId);
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  assert.throws(()=>ledger.createPurchaseReturn(owner,{
    purchaseId:purchase.purchaseId,supplierId:"legacy-return-supplier-b",
    items:[{purchaseItemId:purchaseItem.id,quantity:1}]
  }),/must match the supplier name on the original purchase/);
  const returned=ledger.createPurchaseReturn(owner,{
    purchaseId:purchase.purchaseId,supplierId:"legacy-return-supplier-a",
    items:[{purchaseItemId:purchaseItem.id,quantity:1}]
  });
  assert.equal(returned.creditMinor,100);
  assert.equal(db.prepare("SELECT supplier_id FROM purchase_returns WHERE id=?").get(returned.returnId).supplier_id,"legacy-return-supplier-a");
  const summaryA=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="legacy-return-supplier-a");
  const summaryB=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="legacy-return-supplier-b");
  assert.equal(summaryA.returns_minor,100);
  assert.equal(summaryB.returns_minor,0);
  db.close();
});


test("SQLite supplier account summary labels invoice totals as GST-inclusive", () => {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.match(html, /Purchase balances include GST, matching the supplier invoice total/);
  assert.ok(html.includes("Purchases (Incl. GST)"));
  assert.ok(!html.includes("Purchases (Excl. GST)"));
});


test("supplier ledger excludes draft and cancelled purchases to match account summary", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-purchase-status",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-purchase-status",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-purchase-status','Shop Purchase Status','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('purchase-status-item','Purchase Status Item','accessory')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('purchase-status-supplier','Purchase Status Supplier')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const received=commerce.createPurchase(owner,{locationId:"shop-purchase-status",supplierName:"Purchase Status Supplier",items:[{productId:"purchase-status-item",quantity:1,unitCostMinor:500}]});
  const draft=commerce.createPurchase(owner,{locationId:"shop-purchase-status",supplierName:"Purchase Status Supplier",items:[{productId:"purchase-status-item",quantity:1,unitCostMinor:700}]});
  const cancelled=commerce.createPurchase(owner,{locationId:"shop-purchase-status",supplierName:"Purchase Status Supplier",items:[{productId:"purchase-status-item",quantity:1,unitCostMinor:900}]});
  db.prepare("UPDATE purchases SET status='draft' WHERE id=?").run(draft.purchaseId);
  db.prepare("UPDATE purchases SET status='cancelled' WHERE id=?").run(cancelled.purchaseId);
  const summary=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="purchase-status-supplier");
  const rows=ledger.getSupplierLedger(owner,"purchase-status-supplier");
  assert.equal(summary.purchases_minor,500);
  assert.equal(rows.length,1);
  assert.equal(rows[0].reference,db.prepare("SELECT purchase_number FROM purchases WHERE id=?").get(received.purchaseId).purchase_number);
  assert.equal(rows.reduce((total,row)=>total+row.debit_minor-row.credit_minor,0),summary.purchases_minor-summary.returns_minor-summary.payments_minor);
  db.close();
});


test("supplier payment validates its mode and bounded text fields before writing", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-payment-validation",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-payment-validation",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('payment-validation-supplier','Payment Validation Supplier')").run();
  const ledger=createSupplierLedgerService(db,auth);
  const base={supplierId:"payment-validation-supplier",amountMinor:100,paymentMode:"UPI",reference:"TX-1",note:"Supplier payment"};
  assert.throws(()=>ledger.recordSupplierPayment(owner,{...base,paymentMode:"Bitcoin"}),/valid supplier payment mode/i);
  assert.throws(()=>ledger.recordSupplierPayment(owner,{...base,reference:"x".repeat(101)}),/exceeds the allowed length/i);
  assert.throws(()=>ledger.recordSupplierPayment(owner,{...base,note:"x".repeat(201)}),/exceeds the allowed length/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,0);
  const payment=ledger.recordSupplierPayment(owner,{...base,paymentMode:" UPI ",reference:" TX-1 ",note:" Supplier payment ",idempotencyKey:"normalized-payment"});
  const replay=ledger.recordSupplierPayment(owner,{...base,idempotencyKey:"normalized-payment"});
  assert.equal(replay.paymentId,payment.paymentId);
  assert.equal(replay.replayed,true);
  assert.deepEqual(db.prepare("SELECT payment_mode,reference,note FROM supplier_payments WHERE id=?").get(payment.paymentId),{
    payment_mode:"UPI",reference:"TX-1",note:"Supplier payment"
  });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,1);
  db.close();
});

test("supplier directory, ledger, payments and purchase returns are owner-only", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-supplier-permissions",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-supplier-permissions",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('supplier-permission-shop','Supplier Permission Shop','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('supplier-permission-item','Supplier Permission Item','accessory',500)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('supplier-permission-id','Supplier Permission')").run();
  await auth.createStaff(owner,{username:"supplier.staff",displayName:"Supplier Staff",password:"SupplierStaff123!",locationId:"supplier-permission-shop"});
  const staff=await loginStaff(auth,"supplier.staff","SupplierStaff123!");
  const commerce=createCommerceService(db,auth),ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"supplier-permission-shop",supplierName:"Supplier Permission",items:[{productId:"supplier-permission-item",quantity:2,unitCostMinor:100}]});
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  assert.throws(()=>ledger.listSuppliers(staff),/owner permission/i);
  assert.throws(()=>ledger.createSupplier(staff,{name:"Forbidden Supplier"}),/owner permission/i);
  assert.throws(()=>ledger.updateSupplier(staff,{supplierId:"supplier-permission-id",name:"Renamed Supplier"}),/owner permission/i);
  assert.throws(()=>ledger.getSupplierLedger(staff,"supplier-permission-id"),/owner permission/i);
  assert.throws(()=>ledger.createPurchaseReturn(staff,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:purchaseItem.id,quantity:1}]}),/owner/i);
  assert.throws(()=>ledger.recordSupplierPayment(staff,{supplierId:"supplier-permission-id",amountMinor:100,paymentMode:"Cash"}),/owner/i);
  assert.throws(()=>commerce.getSupplierAccountSummary(staff),/owner only/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='supplier-permission-item' AND location_id='supplier-permission-shop'").get().quantity,2);
  db.close();
});


test("supplier batch history is owner-scoped and follows the original supplier through purchase provenance", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner-supplier-batches",displayName:"Owner",password:TEST_PASSWORD});
  const owner=(await auth.login({username:"owner-supplier-batches",password:TEST_PASSWORD})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-batches','Shop Batches','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('batch-item','Batch Item','accessory',18,900)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('supplier-batches','Batch Supplier')").run();
  const commerce=createCommerceService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-batches",supplierName:"Batch Supplier",items:[
    {productId:"batch-item",quantity:7,unitCostMinor:350,unitSellingPriceMinor:900}
  ]});
  db.prepare("UPDATE batches SET reference_id=NULL,source_purchase_id=?,source_supplier_name=? WHERE reference_id=?").run(purchase.purchaseId,"Batch Supplier",purchase.purchaseId);
  const batches=commerce.getSupplierBatchHistory(owner,"supplier-batches");
  assert.equal(batches.length,1);
  assert.equal(batches[0].purchaseNumber,purchase.purchaseNumber);
  assert.equal(batches[0].productName,"Batch Item");
  assert.equal(batches[0].locationName,"Shop Batches");
  assert.equal(batches[0].receivedQuantity,7);
  assert.equal(batches[0].remainingQuantity,7);
  assert.equal(batches[0].purchaseRateMinor,350);
  await auth.createStaff(owner,{username:"supplier-batch-staff",displayName:"Staff",locationId:"shop-batches",password:TEST_PASSWORD});
  const staffToken=await loginStaff(auth,"supplier-batch-staff",TEST_PASSWORD);
  assert.throws(()=>commerce.getSupplierBatchHistory(staffToken,"supplier-batches"),/Owner permission is required/);
  assert.throws(()=>commerce.getSupplierBatchHistory(owner,"missing-supplier"),/Active supplier was not found/);
  db.close();
});
