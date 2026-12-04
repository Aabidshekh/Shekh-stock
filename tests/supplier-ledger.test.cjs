const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createCommerceService } = require("../electron/commerce/service.cjs");
const { createSupplierLedgerService } = require("../electron/commerce/supplier-ledger.cjs");

function setup() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
  for (const file of [
    "002_batches_and_immutability.sql","003_persistent_app_storage.sql","004_returns_and_damage.sql",
    "005_transfer_batch_cost.sql","006_purchase_idempotency.sql","007_batch_selling_price.sql",
    "008_transfer_batch_price_layers.sql","009_legacy_import_archive.sql","010_legacy_commerce_ledgers.sql",
    "011_legacy_catalog_mapping.sql","012_legacy_transaction_staging.sql","013_legacy_operational_history.sql"
  ]) db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations",file),"utf8"));
  const auth=createAuthService(db);
  return {db,auth};
}

test("owner can record supplier payment and purchase return with stock, batch and audit updates", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const returned=ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,supplierId:"sup-a",reason:"Defective",items:[{purchaseItemId:purchaseItem.id,quantity:2}]});
  assert.equal(returned.creditMinor,400);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE reference_id=?").get(purchase.purchaseId).quantity_remaining,3);
  const payment=ledger.recordSupplierPayment(owner,{supplierId:"sup-a",amountMinor:250,paymentMode:"UPI",reference:"TXN-1"});
  assert.equal(payment.amountMinor,250);
  const summary=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="sup-a");
  assert.equal(summary.purchases_minor,1000);
  assert.equal(summary.returns_minor,400);
  assert.equal(summary.payments_minor,250);
  assert.equal(summary.purchases_minor-summary.returns_minor-summary.payments_minor,350);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_id=? AND movement_type='adjustment'").get(returned.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id IN (?,?)").get(returned.returnId,payment.paymentId).n,2);
  db.close();
});

test("supplier ledger writes reject staff, invalid amounts and over-returns without partial stock changes", async () => {
  const {db,auth}=setup();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','USB Cable','accessory')").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:2,unitCostMinor:200}]});
  const item=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  await auth.createStaff(owner,{username:"staff",displayName:"Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=(await auth.login({username:"staff",password:"Staff-Password-42!"})).token;
  assert.throws(()=>ledger.recordSupplierPayment(staff,{supplierId:"sup-a",amountMinor:100}),/owner/);
  assert.throws(()=>ledger.createPurchaseReturn(staff,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:1}]}),/owner/);
  assert.throws(()=>ledger.recordSupplierPayment(owner,{supplierId:"sup-a",amountMinor:0}),/greater than zero/);
  assert.throws(()=>ledger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:3}]}),/cannot exceed/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,0);
  db.close();
});
