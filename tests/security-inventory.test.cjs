// Covers normalized inventory, batch pricing, partial transfer layers, and restore safety.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { openDatabase } = require("../electron/database/database.cjs");
const { validateLegacyBackup } = require("../electron/import/validate-backup.cjs");
const Database = require("better-sqlite3-multiple-ciphers");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createInventoryService } = require("../electron/inventory/service.cjs");
const { createCommerceService } = require("../electron/commerce/service.cjs");
const { registerInventoryTransactionHandlers } = require("../electron/ipc/inventory-transactions.cjs");
const { createSupplierLedgerService } = require("../electron/commerce/supplier-ledger.cjs");
const { planLegacyCatalog, migrateLegacyCatalog } = require("../electron/import/migrate-legacy-catalog.cjs");
const { planLegacyStock } = require("../electron/import/plan-legacy-stock.cjs");

function fixture() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/003_persistent_app_storage.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/004_returns_and_damage.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/005_transfer_batch_cost.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/006_purchase_idempotency.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/007_batch_selling_price.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/008_transfer_batch_price_layers.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/009_legacy_import_archive.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/010_legacy_commerce_ledgers.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/011_legacy_catalog_mapping.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/012_legacy_transaction_staging.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/013_legacy_operational_history.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/016_imei_transfers.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/017_sale_cost_confidence.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/018_sale_invoice_snapshots.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/019_imei_stock_out.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/020_replacement_receipts.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/021_owner_notifications.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/022_damaged_customer_returns.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/023_batch_barcodes.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/024_sale_taxable_revenue.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/025_location_categories.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/026_purchase_supplier_links.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/027_purchase_return_gst.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/028_product_tax_metadata.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/029_persistent_login_throttling.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/030_sale_request_fingerprints.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/033_exact_damage_cost.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/034_damage_idempotency.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/035_supplier_legacy_link_immutability.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/036_exact_sale_cost_layers.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/037_sale_hsn_snapshot.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/038_sale_product_name_snapshot.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/041_batch_source_provenance.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/042_damage_source_layers.sql"),"utf8"));
  const auth = createAuthService(db);
  const inventory = createInventoryService(db,auth);
  return {db,auth,inventory};
}

async function loginStaff(auth,username,password){
  const first=await auth.login({username,password});
  if(first.user.role!=="staff"||!first.user.mustChangePassword)return first.token;
  const changedPassword=password+"-Changed!";
  await auth.changePassword(first.token,password,changedPassword);
  return (await auth.login({username,password:changedPassword})).token;
}

test("owner setup is one-time and password is not stored as plaintext", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const stored=db.prepare("SELECT password_hash FROM users WHERE username='owner'").get().password_hash;
  assert.notEqual(stored,"Correct-Horse-42!");
  await assert.rejects(auth.setupFirstOwner({username:"second",displayName:"Second",password:"Correct-Horse-42!"}));
  const login=await auth.login({username:"owner",password:"Correct-Horse-42!"});
  assert.equal(auth.requireOwner(login.token).role,"owner");
  await assert.rejects(auth.login({username:"owner",password:"wrong-password"}));
  db.close();
});

test("changing owner password invalidates all existing sessions", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const first=await loginStaff(auth,"owner","Correct-Horse-42!");
  const second=await loginStaff(auth,"owner","Correct-Horse-42!");
  await auth.changePassword(first,"Correct-Horse-42!","New-Correct-Horse-43!");
  assert.throws(()=>auth.requireOwner(first),/Session expired/);
  assert.throws(()=>auth.requireOwner(second),/Session expired/);
  const fresh=await auth.login({username:"owner",password:"New-Correct-Horse-43!"});
  assert.equal(auth.requireOwner(fresh.token).role,"owner");
  db.close();
});

test("repeated failed sign-ins temporarily lock the username", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  for (let i=0;i<5;i++) await assert.rejects(auth.login({username:"owner",password:"Wrong-Password-42!"}),/incorrect/);
  await assert.rejects(auth.login({username:"owner",password:"Correct-Horse-42!"}),/Too many failed/);
  db.close();
});

test("staff creation and its audit record commit atomically", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.exec(`CREATE TRIGGER reject_staff_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action = 'staff_created'
    BEGIN SELECT RAISE(ABORT, 'audit write blocked'); END;`);
  await assert.rejects(
    auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"}),
    /audit write blocked/
  );
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM users WHERE username='staff-a'").get().n,0);
  db.close();
});

test("shop staff can request, dispatch and partially receive only their transfer", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('p1','Test Accessory','accessory',2000)").run();
  await auth.createStaff(owner,{username:"staff-b",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
  const staffB=await loginStaff(auth,"staff-b","Staff-Password-42!");
  inventory.adjustStock(owner,{productId:"p1",toLocationId:"shop-a",quantity:2,movementType:"opening"});
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"transfer-price-purchase",items:[{productId:"p1",quantity:3,unitCostMinor:1000,unitSellingPriceMinor:3000}]});
  const transferInput={fromLocationId:"shop-a",toLocationId:"shop-b",idempotencyKey:"transfer-request-once",items:[{productId:"p1",quantity:4}]};
  const transfer=inventory.createTransfer(staffB,transferInput);
  const transferReplay=inventory.createTransfer(staffB,transferInput);
  assert.equal(transferReplay.transferId,transfer.transferId);
  assert.equal(transferReplay.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfers").get().n,1);
  const transferDetails=inventory.getTransferDetails(staffB,transfer.transferId);
  assert.equal(transferDetails.transfer.to_location_id,"shop-b");
  assert.equal(transferDetails.items[0].requested_quantity,4);
  assert.throws(()=>inventory.getTransferDetails(staffB,"missing-transfer"),/permitted locations/);
  const item=db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(transfer.transferId);
  assert.throws(()=>inventory.approveTransfer(staffB,transfer.transferId),/Owner permission/);
  assert.throws(()=>inventory.dispatchTransfer(owner,transfer.transferId),/approved by the owner/);
  assert.equal(inventory.approveTransfer(owner,transfer.transferId).status,"approved");
  assert.throws(()=>inventory.approveTransfer(owner,transfer.transferId),/pending transfer request/);
  inventory.dispatchTransfer(owner,transfer.transferId);
  assert.throws(()=>inventory.receiveTransfer(staffB,transfer.transferId,[{itemId:"not-an-item",quantity:1}]),/does not belong/);
  inventory.receiveTransfer(staffB,transfer.transferId,[{itemId:item.id,quantity:2}]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"partially_received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-b'").get().quantity,2);
  inventory.receiveTransfer(staffB,transfer.transferId,[{itemId:item.id,quantity:2}]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-b'").get().quantity,4);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM product_location_catalog WHERE product_id='p1' AND location_id='shop-b'").get().n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM catalog_categories WHERE location_id='shop-b' AND name='Uncategorized'").get().n,1);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS q FROM batches WHERE product_id='p1' AND location_id='shop-a'").get().q,1);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS q FROM batches WHERE product_id='p1' AND location_id='shop-b'").get().q,4);
  const destinationPriceLayers=db.prepare("SELECT unit_selling_price_minor, SUM(quantity_remaining) AS quantity FROM batches WHERE product_id='p1' AND location_id='shop-b' GROUP BY unit_selling_price_minor ORDER BY unit_selling_price_minor").all();
  assert.deepEqual(destinationPriceLayers.map(row=>({price:row.unit_selling_price_minor,quantity:row.quantity})),[{price:2000,quantity:2},{price:3000,quantity:2}]);
  db.close();
});

test("staff transfer requests require owner approval and can be rejected without moving stock", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','Test Accessory','accessory')").run();
  await auth.createStaff(owner,{username:"staff-b",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
  const staff=await loginStaff(auth,"staff-b","Staff-Password-42!");
  const request=inventory.createTransfer(staff,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"p1",quantity:1}]});
  assert.equal(request.status,"requested");
  assert.throws(()=>inventory.dispatchTransfer(owner,request.transferId),/approved by the owner/);
  assert.equal(inventory.rejectTransfer(owner,request.transferId,"Not available").status,"rejected");
  assert.throws(()=>inventory.approveTransfer(owner,request.transferId),/pending transfer request/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get(),undefined);
  const ownerTransfer=inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"p1",quantity:1}]});
  assert.equal(ownerTransfer.status,"approved");
  assert.equal(inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"p1",quantity:1}],idempotencyKey:"owner-transfer-replay"}).status,"approved");
  db.close();
});

test("staff cannot perform owner-only stock adjustments", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','Test Accessory','accessory')").run();
  await auth.createStaff(owner,{username:"staff",displayName:"Shop Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff","Staff-Password-42!");
  assert.throws(()=>inventory.adjustStock(staff,{productId:"p1",toLocationId:"shop-a",quantity:2,movementType:"opening"}),/owner/);
  assert.throws(()=>inventory.createStockOut(staff,{locationId:"shop-a",reason:"Unapproved removal",items:[{productId:"p1",quantity:1}]}),/Only the owner can record manual stock out/);
  inventory.adjustStock(owner,{productId:"p1",toLocationId:"shop-a",quantity:5,movementType:"opening"});
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,5);
  db.close();
});

test("owner controls product and location setup while staff cannot see purchase costs or other shops", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  const commerce=createCommerceService(db,auth);
  const shopA=commerce.createLocation(owner,{name:"Shop A",type:"shop"});
  commerce.createLocation(owner,{name:"Main Godown",type:"godown"});
  const product=commerce.createProduct(owner,{name:"USB Cable",productType:"accessory",purchasePriceMinor:100,sellingPriceMinor:200,gstPercent:18,lowStockLimit:5});
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:shopA.id});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  const staffLocations=commerce.getLocations(staff);
  assert.equal(staffLocations.length,2);
  assert.ok(staffLocations.some(row=>row.id===shopA.id));
  assert.ok(staffLocations.some(row=>row.name==="Main Godown"));
  assert.equal("gstin" in staffLocations[0],false);
  assert.equal(commerce.getProducts(staff)[0].id,product.id);
  assert.equal("purchase_price_minor" in commerce.getProducts(staff)[0],false);
  const ownerOverview=commerce.getInventoryOverview(owner);
  assert.equal(ownerOverview.length,2);
  assert.ok(ownerOverview.every(row=>row.quantity===0));
  const staffOverview=commerce.getInventoryOverview(staff);
  assert.equal(staffOverview.length,1);
  assert.equal(staffOverview[0].location_id,shopA.id);
  assert.equal(staffOverview[0].quantity,0);
  assert.equal("purchase_price_minor" in staffOverview[0],false);
  assert.throws(()=>commerce.createLocation(staff,{name:"Shop C",type:"shop"}),/Owner permission/);
  assert.throws(()=>commerce.createProduct(staff,{name:"Secret",productType:"other"}),/Owner permission/);
  db.close();
});


test("owner inventory overview values remaining batch layers separately by location and hides cost from staff", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('p1','USB Cable','accessory',999,1999)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"p1",quantity:4,unitCostMinor:1000,unitSellingPriceMinor:1500}]});
  const overview=commerce.getInventoryOverview(owner);
  const shopA=overview.find(row=>row.location_id==="shop-a");
  const shopB=overview.find(row=>row.location_id==="shop-b");
  assert.equal(shopA.quantity,4);
  assert.equal(shopA.purchase_value_minor,4000);
  assert.equal(shopA.selling_value_minor,6000);
  assert.equal(shopB.quantity,0);
  assert.equal(shopB.purchase_value_minor,0);
  assert.equal(shopB.selling_value_minor,0);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  const staffRows=commerce.getInventoryOverview(staff);
  assert.equal(staffRows.length,1);
  assert.equal(staffRows[0].location_id,"shop-a");
  assert.equal("purchase_value_minor" in staffRows[0],false);
  assert.equal("selling_value_minor" in staffRows[0],false);
  db.close();
});

test("purchase receipt creates a batch and sale consumes FIFO cost with immutable invoice", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('p1','Charger','accessory',18)").run();
  const commerce=createCommerceService(db,auth);
  const purchaseInput={locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"purchase-request-001",items:[{productId:"p1",quantity:5,unitCostMinor:1000}]};
  const purchase=commerce.createPurchase(owner,purchaseInput);
  assert.equal(purchase.totalMinor,5900);
  const purchaseReplay=commerce.createPurchase(owner,purchaseInput);
  assert.equal(purchaseReplay.purchaseId,purchase.purchaseId);
  assert.equal(purchaseReplay.replayed,true);
  assert.throws(()=>commerce.createPurchase(owner,{...purchaseInput,items:[{productId:"p1",quantity:4,unitCostMinor:1000}]}),/different purchase/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,5);
  const saleInput={locationId:"shop-a",idempotencyKey:"sale-request-001",items:[{productId:"p1",quantity:2,unitPriceMinor:1500}]};
  const sale=commerce.createSale(owner,saleInput);
  assert.equal(sale.totalMinor,3540);
  const replay=commerce.createSale(owner,saleInput);
  assert.equal(replay.saleId,sale.saleId);
  assert.equal(replay.replayed,true);
  assert.throws(()=>commerce.createSale(owner,{...saleInput,items:[{productId:"p1",quantity:1,unitPriceMinor:1500}]}),/different sale/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='p1'").get().quantity_remaining,3);
  assert.equal(db.prepare("SELECT unit_cost_minor FROM sale_items WHERE sale_id=?").get(sale.saleId).unit_cost_minor,1000);
  assert.throws(()=>db.prepare("UPDATE sales SET total_minor=1 WHERE id=?").run(sale.saleId),/read-only/);
  db.close();
});

test("mobile stock cannot enter an accessory-only transfer request", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Test Phone','mobile'),('p1','Test Accessory','accessory')").run();
  assert.throws(()=>inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:1}]}),/Owner-created mobile transfers require one unique IMEI per unit/);
  assert.throws(()=>inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"p1",quantity:1,deviceId:"device-1"}]}),/Device IDs can only be used/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfers").get().n,0);
  db.close();
});

test("mobile stock out removes exact IMEIs from balances, batches and all available-device workflows", async () => {
  const {db,auth,inventory}=fixture(),commerce=createCommerceService(db,auth);
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('phone','Test Phone','mobile',150000)").run();
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:2,unitCostMinor:100000,unitSellingPriceMinor:150000,imeis:["223456789012345","223456789012346"]}]});
  const devices=db.prepare("SELECT id,imei,batch_id FROM devices WHERE product_id='phone' ORDER BY imei").all();
  const input={locationId:"shop-a",reason:"Internal demo unit",idempotencyKey:"mobile-stockout-once",items:[{productId:"phone",quantity:1,deviceIds:[devices[0].id]}]};
  const first=inventory.createStockOut(owner,input);
  const replay=inventory.createStockOut(owner,input);
  assert.equal(replay.stockOutId,first.stockOutId);
  assert.equal(replay.replayed,true);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(devices[0].batch_id).quantity_remaining,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_out_device_items WHERE device_id=?").get(devices[0].id).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_out_device_items").get().n,1);
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id,reference_type FROM stock_movements WHERE reference_id=?").get(first.stockOutId), {
    movement_type:"adjustment",quantity:1,from_location_id:"shop-a",to_location_id:null,reference_type:"stock_out"
  });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='stock_out_recorded' AND entity_id=?").get(first.stockOutId).n,1);
  const operational=commerce.getOperationalHistory(owner);
  assert.equal(operational.stockOuts.find(row=>row.id===first.stockOutId).imeis,devices[0].imei);
  assert.throws(()=>db.prepare("UPDATE stock_out_device_items SET imei_snapshot='000000000000000' WHERE device_id=?").run(devices[0].id),/immutable/);
  assert.throws(()=>db.prepare("DELETE FROM stock_out_device_items WHERE device_id=?").run(devices[0].id),/immutable/);
  const available=commerce.getAvailableDevices(owner,{locationId:"shop-a",productId:"phone"});
  assert.deepEqual(available.map(d=>d.id),[devices[1].id]);
  assert.throws(()=>inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:1,deviceIds:[devices[0].id]}]}),/IMEI-level|available/i);
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,deviceId:devices[0].id,unitPriceMinor:150000}]}),/IMEI is not available/i);
  assert.throws(()=>commerce.createDamage(owner,{locationId:"shop-a",productId:"phone",quantity:1,deviceId:devices[0].id,reason:"not available"}),/IMEI is not available/i);
  assert.throws(()=>inventory.createStockOut(owner,{...input,idempotencyKey:"mobile-stockout-invalid",items:[{productId:"phone",quantity:2,deviceIds:[devices[1].id]}]}),/one unique selected IMEI/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs").get().n,1);
  db.close();
});

test("mobile IMEI transfer supports dispatch and partial receipt without losing device or batch identity", async () => {
  const {db,auth,inventory}=fixture(),commerce=createCommerceService(db,auth);
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('phone','Test Phone','mobile',150000)").run();
  await auth.createStaff(owner,{username:"staff-b",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
  const staffB=await loginStaff(auth,"staff-b","Staff-Password-42!");
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:2,unitCostMinor:100000,unitSellingPriceMinor:150000,imeis:["123456789012345","123456789012346"]}]});
  const devices=db.prepare("SELECT id,imei,batch_id FROM devices WHERE product_id='phone' ORDER BY imei").all();
  const input={fromLocationId:"shop-a",toLocationId:"shop-b",idempotencyKey:"mobile-transfer-once",items:[{productId:"phone",quantity:2}]};
  const transfer=inventory.createTransfer(staffB,input),replay=inventory.createTransfer(staffB,input);
  assert.equal(replay.replayed,true);
  assert.throws(()=>inventory.dispatchTransfer(staffB,transfer.transferId),/approved by the owner/);
  const pending=inventory.getTransferDetails(owner,transfer.transferId).items[0];
  assert.equal(inventory.approveTransfer(owner,transfer.transferId,[{itemId:pending.id,deviceIds:devices.map(x=>x.id)}]).status,"approved");
  assert.throws(()=>inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:1,deviceIds:[devices[0].id]}]}),/not available/i);
  assert.throws(()=>inventory.dispatchTransfer(staffB,transfer.transferId),/sending shop or owner/);
  inventory.dispatchTransfer(owner,transfer.transferId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE product_id='phone' AND status='transferred' AND location_id IS NULL").get().n,2);
  const detail=inventory.getTransferDetails(staffB,transfer.transferId),itemId=detail.items[0].id;
  assert.deepEqual(detail.items[0].devices.map(x=>x.imei).sort(),["123456789012345","123456789012346"]);
  assert.throws(()=>inventory.receiveTransfer(staffB,transfer.transferId,[{itemId,quantity:1}]),/exact IMEIs/);
  inventory.receiveTransfer(staffB,transfer.transferId,[{itemId,quantity:1,deviceIds:[devices[0].id]}]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"partially_received");
  const received=db.prepare("SELECT * FROM devices WHERE id=?").get(devices[0].id);
  assert.equal(received.location_id,"shop-b");assert.equal(received.status,"in_stock");assert.notEqual(received.batch_id,devices[0].batch_id);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-b'").get().quantity,1);
  inventory.receiveTransfer(staffB,transfer.transferId,[{itemId,quantity:1,deviceIds:[devices[1].id]}]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"received");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches WHERE product_id='phone' AND location_id='shop-b' AND quantity_remaining=1").get().n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE imei IN ('123456789012345','123456789012346')").get().n,2);
  const returnTransfer=inventory.createTransfer(owner,{fromLocationId:"shop-b",toLocationId:"shop-a",items:[{productId:"phone",quantity:1,deviceIds:[devices[0].id]}]});
  inventory.dispatchTransfer(staffB,returnTransfer.transferId);
  const returnItem=inventory.getTransferDetails(owner,returnTransfer.transferId).items[0];
  inventory.receiveTransfer(owner,returnTransfer.transferId,[{itemId:returnItem.id,quantity:1,deviceIds:[devices[0].id]}]);
  assert.equal(db.prepare("SELECT location_id FROM devices WHERE id=?").get(devices[0].id).location_id,"shop-a");
  db.close();
});

test("mobile purchase requires unique IMEIs and sale consumes the matching device", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Phone','mobile')").run();
  const commerce=createCommerceService(db,auth);
  assert.throws(()=>commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,unitCostMinor:100000}]}),/IMEI/);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,unitCostMinor:100000,imeis:["123456789012345"]}]});
  const device=db.prepare("SELECT id FROM devices WHERE imei='123456789012345'").get();
  const available=commerce.getAvailableDevices(owner,{locationId:"shop-a",productId:"phone"});
  assert.equal(available.length,1);
  assert.equal(available[0].id,device.id);
  assert.equal("purchase_price_minor" in available[0],false);
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:120000}]});
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"sold");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT unit_cost_minor FROM sale_items WHERE sale_id=?").get(sale.saleId).unit_cost_minor,100000);
  db.close();
});

test("customer return must match original sold IMEI and does not edit the sale", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/004_returns_and_damage.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Phone','mobile')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,unitCostMinor:100000,imeis:["123456789012345"]}]});
  const device=db.prepare("SELECT id FROM devices WHERE imei='123456789012345'").get();
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:120000}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  assert.equal(commerce.getSaleDetails(owner,sale.saleId).items[0].returnable_quantity,1);
  assert.throws(()=>commerce.createReturn(owner,{saleId:sale.saleId,items:[{saleItemId:saleItem.id,deviceId:"wrong",quantity:1}]}),/original sold IMEI/);
  const returnInput={saleId:sale.saleId,idempotencyKey:"customer-return-once",items:[{saleItemId:saleItem.id,deviceId:device.id,quantity:1}]};
  const returned=commerce.createReturn(owner,returnInput);
  const replay=commerce.createReturn(owner,returnInput);
  assert.equal(replay.returnId,returned.returnId);
  assert.equal(replay.replayed,true);
  assert.equal(replay.goodItemCount,1);
  assert.equal(replay.damagedItemCount,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns").get().n,1);
  assert.equal(commerce.getSaleDetails(owner,sale.saleId).items[0].returnable_quantity,0);
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"returned");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT status FROM sales WHERE id=?").get(sale.saleId).status,"completed");
  db.close();
});

test("damage write-off is separately recorded and reduces FIFO stock", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/004_returns_and_damage.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:4,unitCostMinor:250}]});
  const damageInput={locationId:"shop-a",productId:"case",quantity:1,reason:"Broken",idempotencyKey:"damage-writeoff-once"};
  const damage=commerce.createDamage(owner,damageInput);
  const replay=commerce.createDamage(owner,damageInput);
  assert.equal(replay.damageId,damage.damageId);
  assert.equal(replay.replayed,true);
  assert.throws(()=>commerce.createDamage(owner,{...damageInput,quantity:2}),/already used for a different write-off/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE idempotency_key='damage-writeoff-once'").get().n,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='case'").get().quantity_remaining,3);
  assert.equal(db.prepare("SELECT unit_cost_minor FROM damage_records WHERE id=?").get(damage.damageId).unit_cost_minor,250);
  assert.equal(db.prepare("SELECT movement_type FROM stock_movements WHERE reference_id=?").get(damage.damageId).movement_type,"damage");
  db.close();
});

test("migration 002 protects completed sales and append-only audit history", () => {
  const {db}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/002_batches_and_immutability.sql"),"utf8"));
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,status) VALUES ('s1','INV-1','shop-a','completed')").run();
  assert.throws(()=>db.prepare("UPDATE sales SET total_minor=100 WHERE id='s1'").run(),/read-only/);
  db.prepare("INSERT INTO audit_logs(id,action,entity_type) VALUES ('a1','test','sale')").run();
  assert.throws(()=>db.prepare("DELETE FROM audit_logs WHERE id='a1'").run(),/immutable/);
  db.close();
});

test("duplicate IMEI values are rejected by the database", () => {
  const {db}=fixture();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','Phone','mobile')").run();
  db.prepare("INSERT INTO devices(id,imei,product_id,status) VALUES ('d1','123456789012345','p1','in_stock')").run();
  assert.throws(()=>db.prepare("INSERT INTO devices(id,imei,product_id,status) VALUES ('d2','123456789012345','p1','in_stock')").run(),/UNIQUE/);
  db.close();
});

test("database migrations reach version 43 and app data survives reopening", () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-test-"));
  let opened=openDatabase(folder);
  assert.equal(opened.schemaVersion,43);
  assert.ok(opened.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='customer_account_allocations'").get());
  assert.ok(opened.db.pragma("table_info(sale_items)").some(column=>column.name==="cost_total_minor"));
  assert.ok(opened.db.pragma("table_info(sale_items)").some(column=>column.name==="cost_layers_json"));
  assert.ok(opened.db.pragma("table_info(sale_return_items)").some(column=>column.name==="cost_total_minor"));
  opened.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("shekh-stock-v3",JSON.stringify({products:[{id:"p1"}]}));
  opened.close();
  opened=openDatabase(folder);
  assert.equal(opened.schemaVersion,43);
  assert.deepEqual(JSON.parse(opened.db.prepare("SELECT value FROM app_kv WHERE key=?").get("shekh-stock-v3").value),{products:[{id:"p1"}]});
  opened.close();
  fs.rmSync(folder,{recursive:true,force:true});
});

test("legacy JSON import preview rejects duplicate IMEIs", () => {
  const result=validateLegacyBackup({
    app:"Shekh Stock",
    version:1,
    data:{
      products:[{id:"phone-1"}],
      devices:[
        {imei:"123456789012345",productId:"phone-1"},
        {imei:"123456789012345",productId:"phone-1"}
      ]
    }
  });
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(message=>message.includes("duplicate IMEI")));
});

test("commerce rejects fractional quantities for unit-count inventory", async () => {
  const {db,auth}=fixture();
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/migrations/004_returns_and_damage.sql"),"utf8"));
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  assert.throws(()=>commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:1.5,unitCostMinor:250}]}),/invalid product, quantity or purchase price/);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:2,unitCostMinor:250}]});
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"case",quantity:0.5,unitPriceMinor:500}]}),/invalid product, quantity or price/);
  assert.throws(()=>commerce.createDamage(owner,{locationId:"shop-a",productId:"case",quantity:0.5,reason:"Invalid fractional damage"}),/Invalid damaged product or quantity/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);
  db.close();
});


test("product creation and opening stock are atomic, with IMEIs validated before commit", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const commerce=createCommerceService(db,auth);

  assert.throws(()=>commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-a",
    product:{name:"Invalid Phone",productType:"mobile",purchasePriceMinor:100000,sellingPriceMinor:120000},
    openingStock:{quantity:1,imeis:[]}
  }),/unique 15-digit IMEI/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,0);

  const result=commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-a",
    product:{name:"Verified Phone",productType:"mobile",purchasePriceMinor:100000,sellingPriceMinor:120000,gstPercent:18},
    openingStock:{quantity:2,imeis:["356789012345671","356789012345672"]}
  });
  assert.equal(result.purchase.itemCount,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id='shop-a'").get(result.product.id).quantity,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE product_id=? AND status='in_stock'").get(result.product.id).n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches WHERE product_id=? AND quantity_remaining=2 AND unit_cost_minor=100000").get(result.product.id).n,1);
  db.close();
});


test("SQLite purchase batches receive unique Code 39 barcodes and can be looked up at the correct shop", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,barcode,selling_price_minor) VALUES ('p1','USB Cable','accessory','SKU-CABLE',200)").run();
  const commerce=createCommerceService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"p1",quantity:3,unitCostMinor:100,unitSellingPriceMinor:200}]});
  const batch=db.prepare("SELECT id,barcode FROM batches WHERE reference_id=?").get(purchase.purchaseId);
  assert.match(batch.barcode,/^SHB[A-F0-9]{12}$/);
  const available=inventory.getAvailableBatches(owner,{locationId:"shop-a",productId:"p1"});
  assert.equal(available.length,1);
  assert.equal(available[0].barcode,batch.barcode);
  const lookup=inventory.getBatchByBarcode(owner,{locationId:"shop-a",barcode:batch.barcode});
  assert.equal(lookup.id,batch.id);
  assert.equal(lookup.product_id,"p1");
  assert.equal(inventory.getBatchByBarcode(owner,{locationId:"shop-b",barcode:batch.barcode}),null);
  const relabeled=inventory.setBatchBarcode(owner,{batchId:batch.id,barcode:"MANUAL-001"});
  assert.equal(relabeled.barcode,"MANUAL-001");
  assert.equal(inventory.getBatchByBarcode(owner,{locationId:"shop-a",barcode:"MANUAL-001"}).id,batch.id);
  assert.throws(()=>inventory.setBatchBarcode(owner,{batchId:batch.id,barcode:"SKU-CABLE"}),/already assigned/);
  assert.throws(()=>inventory.setBatchBarcode(owner,{batchId:batch.id,barcode:"bad@code"}),/Code 39/);
  const replay=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"batch-barcode-replay",items:[{productId:"p1",quantity:1,unitCostMinor:100,unitSellingPriceMinor:200}]});
  const replayed=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"batch-barcode-replay",items:[{productId:"p1",quantity:1,unitCostMinor:100,unitSellingPriceMinor:200}]});
  assert.equal(replayed.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches WHERE reference_id=?").get(replay.purchaseId).n,1);
  const barcodes=db.prepare("SELECT barcode FROM batches ORDER BY rowid").all().map(row=>row.barcode);
  assert.equal(new Set(barcodes).size,barcodes.length);
  assert.equal(commerce.getBatchInventoryOverview(owner).batches.length,2);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Staff A",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>inventory.setBatchBarcode(staff,{batchId:batch.id,barcode:"STAFF-001"}),/Owner permission/);
  assert.equal(inventory.getBatchByBarcode(staff,{locationId:"shop-a",barcode:"MANUAL-001"}).id,batch.id);
  assert.throws(()=>inventory.getBatchByBarcode(staff,{locationId:"shop-b",barcode:"MANUAL-001"}),/assigned shop/);
  db.close();
});


test("product edits update the normalized catalog without changing existing batch costs and unused products are archived", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const commerce=createCommerceService(db,auth);
  const created=commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-a",
    product:{name:"USB Cable",productType:"accessory",barcode:"CABLE-001",purchasePriceMinor:100,sellingPriceMinor:200,gstPercent:18,lowStockLimit:2},
    openingStock:{quantity:2}
  });
  const batchBefore=db.prepare("SELECT unit_cost_minor,unit_selling_price_minor FROM batches WHERE product_id=?").get(created.product.id);
  const updated=commerce.updateProduct(owner,created.product.id,{
    name:"Fast USB Cable",brand:"Shekh",model:"Type-C",category:"Cables",barcode:"CABLE-002",
    purchasePriceMinor:150,sellingPriceMinor:250,gstPercent:12,lowStockLimit:3
  });
  assert.equal(updated.name,"Fast USB Cable");
  const stored=db.prepare("SELECT name,brand,model,category,barcode,purchase_price_minor,selling_price_minor,gst_percent,low_stock_limit FROM products WHERE id=?").get(created.product.id);
  assert.deepEqual(stored,{name:"Fast USB Cable",brand:"Shekh",model:"Type-C",category:"Cables",barcode:"CABLE-002",purchase_price_minor:150,selling_price_minor:250,gst_percent:12,low_stock_limit:3});
  const batchAfter=db.prepare("SELECT unit_cost_minor,unit_selling_price_minor FROM batches WHERE product_id=?").get(created.product.id);
  assert.deepEqual(batchAfter,batchBefore,"editing product defaults must not rewrite historical purchase batches");
  const conflicting=commerce.createProduct(owner,{name:"Second Cable",productType:"accessory",barcode:"CABLE-003"});
  assert.throws(()=>commerce.updateProduct(owner,conflicting.id,{barcode:"CABLE-002",name:"Conflict"}),/already assigned/);
  assert.equal(db.prepare("SELECT name FROM products WHERE id=?").get(created.product.id).name,"Fast USB Cable");
  assert.equal(db.prepare("SELECT name FROM products WHERE id=?").get(conflicting.id).name,"Second Cable");
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>commerce.updateProduct(staff,created.product.id,{name:"Staff Edit"}),/Owner permission/);
  assert.throws(()=>commerce.deactivateProduct(owner,created.product.id),/still has usable stock/);
  const unused=commerce.createProduct(owner,{name:"Unused Accessory",productType:"accessory",barcode:"UNUSED-001"});
  assert.deepEqual(commerce.deactivateProduct(owner,unused.id),{id:unused.id,deactivated:true});
  assert.equal(db.prepare("SELECT is_active FROM products WHERE id=?").get(unused.id).is_active,0);
  assert.equal(commerce.getProducts(owner).some(product=>product.id===unused.id),false);
  assert.ok(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id=? AND action='product_deactivated'").get(unused.id).n===1);
  db.close();
});


test("all privileged IPC handlers reject frames outside the trusted local application", () => {
  const mainSource=fs.readFileSync(path.join(__dirname,"../electron/main.cjs"),"utf8");
  const adapterSource=fs.readFileSync(path.join(__dirname,"../electron/host/command-dispatcher.cjs"),"utf8");
  assert.match(mainSource,/const trustedAppUrl\s*=\s*pathToFileURL\(path\.join\(__dirname, "\.\.", "index\.html"\)\)\.href/);
  assert.match(mainSource,/event\.senderFrame\s*===\s*event\.sender\.mainFrame\s*&&\s*\(event\.senderFrame\?\.url\s*===\s*trustedAppUrl\s*\|\|\s*event\.senderFrame\?\.url\s*===\s*clientSetupUrl\)/);
  assert.match(mainSource,/createElectronCommandAdapter\(\{\s*ipcMain,\s*isTrustedAppFrame,\s*dispatcher:\s*hostCommands\s*\}\)/);
  assert.match(adapterSource,/ipcMain\.handle\(command,\s*\(event,\s*\.\.\.args\)\s*=>\s*\{/);
  assert.match(adapterSource,/if\s*\(!isTrustedAppFrame\(event\)\)\s*throw new Error\("Untrusted application frame\."/);
  const rawHandlers=mainSource.match(/ipcMain\.handle\(/g)||[];
  assert.equal(rawHandlers.length,2,"Only the trusted IPC wrapper and isolated first-run shop pairing endpoint may register handlers directly");
  assert.match(mainSource,/ipcMain\.handle\("network:client:pair"/);
  const adapterHandlers=adapterSource.match(/ipcMain\.handle\(/g)||[];
  assert.equal(adapterHandlers.length,1,"Only the command adapter may call ipcMain.handle directly");
  const privilegedCalls=mainSource.match(/^\s*handleTrusted\(/gm)||[];
  assert.ok(privilegedCalls.length>=15,"Expected all privileged IPC endpoints to use the trusted wrapper");
});


test("renderer escapes imported identifiers before inserting them into HTML", () => {
  const renderer=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8")+"\n"+
    ["renderer/storage-bridge.js","renderer/auth-ui.js","renderer/app-ui.js"]
      .map(file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8")).join("\n");
  assert.ok(renderer.includes('value="${esc(d.id)}">${esc(d.imei)}'));
  assert.ok(renderer.includes('value="${esc(p.id)}">${esc(pname(p))}'));
  assert.ok(renderer.includes("value=\"'+esc(p.id)+'\">"));
  assert.ok(renderer.includes('data-print-invoice="1"'));
  assert.ok(renderer.includes('preview.querySelector("[data-print-invoice]")?.addEventListener("click",()=>printInvoice(savedSale.id))'));
  assert.equal(renderer.includes('value="${d.id}"'),false);
  assert.equal(renderer.includes('value="${p.id}"'),false);
  assert.equal(renderer.includes("onclick=\"printInvoice('${savedSale.id}')\""),false);
});

test("schema version 5 upgrades to version 43 without losing existing locations or invoice fields", () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-v5-upgrade-"));
  const file=path.join(folder,"shekh-stock.sqlite");
  const legacy=new Database(file);
  legacy.pragma("foreign_keys = ON");
  legacy.exec("CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  legacy.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
  legacy.prepare("INSERT INTO schema_migrations(version) VALUES (1)").run();
  const migrationNames={2:"batches_and_immutability",3:"persistent_app_storage",4:"returns_and_damage",5:"transfer_batch_cost"};
  for (const version of [2,3,4,5]) {
    const migration=fs.readFileSync(path.join(__dirname,"../electron/database/migrations/00"+version+"_"+migrationNames[version]+".sql"),"utf8");
    legacy.exec(migration);
    legacy.prepare("INSERT INTO schema_migrations(version) VALUES (?)").run(version);
  }
  legacy.prepare("INSERT INTO locations(id,name,type) VALUES ('legacy-shop','Legacy Shop','shop')").run();
  legacy.prepare("INSERT INTO products(id,name,product_type) VALUES ('legacy-product','Legacy Product','accessory')").run();
  legacy.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor) VALUES ('legacy-batch','legacy-product','legacy-shop','OLD-BATCH',2,2,100)").run();
  legacy.close();

  const upgraded=openDatabase(folder);
  assert.equal(upgraded.schemaVersion,43);
  assert.equal(upgraded.db.prepare("SELECT name FROM locations WHERE id='legacy-shop'").get().name,"Legacy Shop");
  const purchaseColumns=upgraded.db.pragma("table_info(purchases)").map(column=>column.name);
  assert.ok(purchaseColumns.includes("supplier_bill_date"));
  assert.ok(purchaseColumns.includes("idempotency_key"));
  assert.ok(purchaseColumns.includes("request_fingerprint"));
  const batchColumns=upgraded.db.pragma("table_info(batches)").map(column=>column.name);
  assert.ok(batchColumns.includes("unit_selling_price_minor"));
  assert.ok(batchColumns.includes("barcode"));
  assert.match(upgraded.db.prepare("SELECT barcode FROM batches WHERE id='legacy-batch'").get().barcode,/^SHB[A-F0-9]{12}$/);
  const transferColumns=upgraded.db.pragma("table_info(transfer_items)").map(column=>column.name);
  assert.ok(transferColumns.includes("batch_layers_json"));
  const damageColumns=upgraded.db.pragma("table_info(damage_records)").map(column=>column.name);
  assert.ok(damageColumns.includes("total_cost_minor"));
  const upgradedSaleItemColumns=upgraded.db.pragma("table_info(sale_items)").map(column=>column.name);
  assert.ok(upgradedSaleItemColumns.includes("cost_total_minor"));
  assert.ok(upgradedSaleItemColumns.includes("cost_layers_json"));
  assert.ok(upgraded.db.pragma("table_info(sale_return_items)").some(column=>column.name==="cost_total_minor"));
  assert.ok(damageColumns.includes("idempotency_key"));
  assert.ok(damageColumns.includes("request_fingerprint"));
  const damageIdempotencyIndex=upgraded.db.pragma("index_list(damage_records)").find(index=>index.name==="idx_damage_records_idempotency");
  assert.ok(damageIdempotencyIndex?.unique,"damage request keys must have a unique database constraint");
  const saleColumns=upgraded.db.pragma("table_info(sales)").map(column=>column.name);
  for (const column of ["invoice_type","seller_gstin_snapshot","seller_state_code","customer_state_code","payment_method","payment_reference"]) {
    assert.ok(saleColumns.includes(column), "Expected schema v18 sales column: " + column);
  }
  const saleItemColumns=upgraded.db.pragma("table_info(sale_items)").map(column=>column.name);
  assert.ok(saleItemColumns.includes("cost_status"));
  const stockOutDeviceColumns=upgraded.db.pragma("table_info(stock_out_device_items)").map(column=>column.name);
  for (const column of ["stock_out_item_id","device_id","location_id","imei_snapshot","purchase_cost_minor"]) assert.ok(stockOutDeviceColumns.includes(column));
  upgraded.close();
  fs.rmSync(folder,{recursive:true,force:true});
});

test("SQLite backup restores application data and passes integrity check", async () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-backup-"));
  const backupPath=path.join(folder,"restored.sqlite");
  const opened=openDatabase(folder);
  opened.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("shekh-stock-v3",JSON.stringify({products:[{id:"backup-product"}]}));
  await opened.backup(backupPath);
  opened.close();

  const restored=new Database(backupPath);
  const stored=restored.prepare("SELECT value FROM app_kv WHERE key=?").get("shekh-stock-v3");
  assert.deepEqual(JSON.parse(stored.value),{products:[{id:"backup-product"}]});
  assert.equal(restored.pragma("quick_check")[0].quick_check,"ok");
  restored.close();
  fs.rmSync(folder,{recursive:true,force:true});
});


test("legacy backup preview counts all business ledgers and rejects orphan stock", () => {
  const payload={
    app:"Shekh Stock",
    version:1,
    data:{
      locations:["Shop 1"],
      products:[{id:"p1"}],
      devices:[{id:"d1",productId:"p1",imei:"123456789012345",location:"Shop 1"}],
      accessories:[{productId:"p1",location:"Shop 1",qty:2}],
      batches:[{id:"b1",productId:"p1",location:"Shop 1",qty:2}],
      transfers:[{productId:"p1",qty:1}],
      stockOuts:[{productId:"p1",qty:1}],
      sales:[{id:"s1",location:"Shop 1"}],
      returns:[{productId:"p1",qty:1}],
      damages:[{productId:"p1",qty:1}],
      adjustments:[{productId:"p1",qty:1}],
      suppliers:[{id:"sup1"}],
      supplierPayments:[{supplierId:"sup1",amount:100}],
      purchases:[{productId:"p1",qty:2}],
      purchaseReturns:[{productId:"p1",qty:1}],
      categories:["Mobile"]
    }
  };
  const valid=validateLegacyBackup(payload);
  assert.equal(valid.valid,true);
  assert.equal(valid.counts.supplierPayments,1);
  assert.equal(valid.counts.purchaseReturns,1);
  assert.equal(valid.counts.damages,1);
  assert.equal(valid.counts.orphanProductReferences,0);

  const orphan=validateLegacyBackup({...payload,data:{...payload.data,accessories:[{productId:"missing",location:"Shop 1",qty:1}]}});
  assert.equal(orphan.valid,false);
  assert.ok(orphan.errors.some(message=>message.includes("accessories record(s) refer to missing products")));

  const fractional=validateLegacyBackup({...payload,data:{...payload.data,accessories:[{productId:"p1",location:"Shop 1",qty:1.5}]}});
  assert.equal(fractional.valid,false);
  assert.ok(fractional.errors.some(message=>message.includes("fractional unit quantity")));
});


test("sales consume FIFO batches by default and honor an explicit batch choice", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('p1','Charger','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  const first=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",idempotencyKey:"fifo-purchase-1",items:[{productId:"p1",quantity:2,unitCostMinor:1000}]});
  const second=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",idempotencyKey:"fifo-purchase-2",items:[{productId:"p1",quantity:3,unitCostMinor:2000}]});
  const firstBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(first.purchaseId).batch_id;
  const secondBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(second.purchaseId).batch_id;

  const fifoSale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"fifo-sale-1",items:[{productId:"p1",quantity:1,unitPriceMinor:3000}]});
  assert.equal(db.prepare("SELECT unit_cost_minor FROM sale_items WHERE sale_id=?").get(fifoSale.saleId).unit_cost_minor,1000);

  const manualSale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"manual-batch-sale-1",items:[{productId:"p1",quantity:1,unitPriceMinor:3000,batchId:secondBatch}]});
  assert.equal(db.prepare("SELECT unit_cost_minor FROM sale_items WHERE sale_id=?").get(manualSale.saleId).unit_cost_minor,2000);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(firstBatch).quantity_remaining,1);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(secondBatch).quantity_remaining,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,3);
  db.close();
});


test("sale retry replays the original invoice after FIFO stock has moved to a different batch", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('p1','Charger','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  const first=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",idempotencyKey:"retry-purchase-a",items:[{productId:"p1",quantity:1,unitCostMinor:1000,unitSellingPriceMinor:1500}]});
  const second=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",idempotencyKey:"retry-purchase-b",items:[{productId:"p1",quantity:2,unitCostMinor:2000,unitSellingPriceMinor:2500}]});
  const firstBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(first.purchaseId).batch_id;
  const secondBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(second.purchaseId).batch_id;
  const saleInput={locationId:"shop-a",idempotencyKey:"sale-retry-after-timeout",items:[{productId:"p1",quantity:1}]};
  const original=commerce.createSale(owner,saleInput);
  assert.equal(db.prepare("SELECT unit_price_minor FROM sale_items WHERE sale_id=?").get(original.saleId).unit_price_minor,1500);
  const replay=commerce.createSale(owner,saleInput);
  assert.equal(replay.replayed,true);
  assert.equal(replay.saleId,original.saleId);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sales").get().n,1);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(firstBatch).quantity_remaining,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(secondBatch).quantity_remaining,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,2);
  assert.throws(()=>commerce.createSale(owner,{...saleInput,items:[{productId:"p1",quantity:2}]}),/already used for a different sale/i);
  db.close();
});


test("SQLite sales use stored batch selling prices unless the caller explicitly overrides", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','Charger','accessory',0,30000)").run();
  const commerce=createCommerceService(db,auth);
  const first=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",idempotencyKey:"price-purchase-1",items:[{productId:"p1",quantity:2,unitCostMinor:10000,unitSellingPriceMinor:20000}]});
  const second=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",idempotencyKey:"price-purchase-2",items:[{productId:"p1",quantity:2,unitCostMinor:15000,unitSellingPriceMinor:25000}]});
  const firstBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(first.purchaseId).batch_id;
  const secondBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(second.purchaseId).batch_id;
  assert.equal(db.prepare("SELECT unit_selling_price_minor FROM batches WHERE id=?").get(firstBatch).unit_selling_price_minor,20000);
  assert.equal(db.prepare("SELECT unit_selling_price_minor FROM batches WHERE id=?").get(secondBatch).unit_selling_price_minor,25000);

  const oldPriceSale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"price-sale-old",items:[{productId:"p1",quantity:1,batchId:firstBatch}]});
  const newPriceSale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"price-sale-new",items:[{productId:"p1",quantity:1,batchId:secondBatch}]});
  const overrideSale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"price-sale-override",items:[{productId:"p1",quantity:1,batchId:firstBatch,unitPriceMinor:30000}]});
  assert.equal(db.prepare("SELECT unit_price_minor FROM sale_items WHERE sale_id=?").get(oldPriceSale.saleId).unit_price_minor,20000);
  assert.equal(db.prepare("SELECT unit_price_minor FROM sale_items WHERE sale_id=?").get(newPriceSale.saleId).unit_price_minor,25000);
  assert.equal(db.prepare("SELECT unit_price_minor FROM sale_items WHERE sale_id=?").get(overrideSale.saleId).unit_price_minor,30000);
  db.close();
});


test("FIFO sale refuses to mix different saved batch selling prices in one invoice line", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('p1','Charger','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  const first=commerce.createPurchase(owner,{locationId:"shop-a",idempotencyKey:"mixed-price-purchase-1",items:[{productId:"p1",quantity:2,unitCostMinor:1000,unitSellingPriceMinor:2000}]});
  const second=commerce.createPurchase(owner,{locationId:"shop-a",idempotencyKey:"mixed-price-purchase-2",items:[{productId:"p1",quantity:2,unitCostMinor:1500,unitSellingPriceMinor:2500}]});
  const firstBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(first.purchaseId).batch_id;
  const secondBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(second.purchaseId).batch_id;
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"mixed-price-sale-rejected",items:[{productId:"p1",quantity:3}]}),/crosses a different batch selling price/i);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,4);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS q FROM batches WHERE product_id='p1'").get().q,4);
  const split=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"mixed-price-sale-split",items:[
    {productId:"p1",quantity:2,batchId:firstBatch},
    {productId:"p1",quantity:1,batchId:secondBatch}
  ]});
  const lines=db.prepare("SELECT unit_price_minor,unit_cost_minor,quantity FROM sale_items WHERE sale_id=? ORDER BY rowid").all(split.saleId);
  assert.deepEqual(lines.map(x=>({price:x.unit_price_minor,cost:x.unit_cost_minor,quantity:x.quantity})),[
    {price:2000,cost:1000,quantity:2},
    {price:2500,cost:1500,quantity:1}
  ]);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,1);
  db.close();
});


test("schema version 15 compatibility migration remains idempotent legacy commerce ledgers and immutable history", () => {
  const {db}=fixture();
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name);
  for(const name of ["suppliers","supplier_payments","purchase_returns","purchase_return_items","stock_adjustments","stock_adjustment_items","stock_outs","stock_out_items","product_location_catalog","legacy_normalization_phases"]) {
    assert.ok(tables.includes(name), "missing "+name);
  }
  db.prepare("INSERT INTO suppliers(id,name,legacy_source_id) VALUES ('s1','Supplier A','legacy-supplier-1')").run();
  assert.throws(()=>db.prepare("INSERT INTO suppliers(id,name,legacy_source_id) VALUES ('s2','Supplier B','legacy-supplier-1')").run(),/UNIQUE/);
  db.prepare("INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor) VALUES ('pay1','s1','Supplier A',5000)").run();
  assert.throws(()=>db.prepare("UPDATE supplier_payments SET amount_minor=6000 WHERE id='pay1'").run(),/immutable/);
  assert.throws(()=>db.prepare("DELETE FROM supplier_payments WHERE id='pay1'").run(),/immutable/);
  db.close();
});


test("legacy catalog migration imports locations products suppliers atomically and is idempotent", () => {
  const {db}=fixture();
  const data={
    locations:["Main Godown","Shop 1"],
    locationTypes:{"Main Godown":"godown","Shop 1":"shop"},
    locationGstins:{"Shop 1":"08ABCDE1234F1Z5"},
    products:[{id:"legacy-p1",type:"accessory",name:"USB Cable",brand:"ABC",model:"C1",category:"Cables",barcode:"LEGACY-CABLE-1",salePrice:150,purchasePrice:80,gstRate:18,minStock:5,createdLocation:"Shop 1",catalogLocations:["Shop 1","Main Godown"]}],
    suppliers:[{id:"legacy-s1",name:"ABC Distributors",phone:"9999999999",gstin:"08ABCDE1234F1Z5",address:"Jaipur",note:"Main supplier"}]
  };
  const plan=planLegacyCatalog(db,data);
  assert.equal(plan.ready,true);
  const first=migrateLegacyCatalog(db,data);
  assert.equal(first.success,true);
  assert.equal(first.replayed,false);
  assert.deepEqual(first.counts,{locations:2,products:1,suppliers:1});
  assert.equal(db.prepare("SELECT type FROM locations WHERE name='Main Godown'").get().type,"godown");
  assert.equal(db.prepare("SELECT gstin FROM locations WHERE name='Shop 1'").get().gstin,"08ABCDE1234F1Z5");
  assert.equal(db.prepare("SELECT purchase_price_minor FROM products WHERE id='legacy-p1'").get().purchase_price_minor,8000);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM product_location_catalog WHERE product_id='legacy-p1'").get().n,2);
  assert.equal(db.prepare("SELECT legacy_source_id FROM suppliers WHERE id='legacy-s1'").get().legacy_source_id,"legacy-s1");
  const replay=migrateLegacyCatalog(db,data);
  assert.equal(replay.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products WHERE id='legacy-p1'").get().n,1);
  db.close();
});

test("legacy catalog migration refuses unknown locations and leaves SQLite unchanged", () => {
  const {db}=fixture();
  const data={
    locations:["Shop 1"],locationTypes:{"Shop 1":"shop"},
    products:[{id:"legacy-p1",type:"mobile",name:"Phone",salePrice:10000,purchasePrice:8000,createdLocation:"Missing Shop",catalogLocations:["Missing Shop"]}]
  };
  const plan=planLegacyCatalog(db,data);
  assert.equal(plan.ready,false);
  assert.ok(plan.blockers.some(message=>message.includes("unknown catalog location")));
  assert.throws(()=>migrateLegacyCatalog(db,data),/blocked/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM locations").get().n,0);
  db.close();
});


test("legacy stock planner reconciles IMEI and accessory on-hand against cost batches without double counting", () => {
  const data={
    locations:["Shop 1"],
    products:[{id:"m1",type:"mobile"},{id:"a1",type:"accessory"}],
    devices:[{id:"d1",productId:"m1",imei:"123456789012345",location:"Shop 1",batchId:"bm1"}],
    accessories:[{productId:"a1",location:"Shop 1",qty:3,batchIds:["ba1"]}],
    batches:[
      {id:"bm1",productId:"m1",location:"Shop 1",qty:1,unitCost:10000,sellingPrice:12000,costVerified:true},
      {id:"ba1",productId:"a1",location:"Shop 1",qty:3,unitCost:100,sellingPrice:200,costVerified:true}
    ]
  };
  const report=planLegacyStock(data);
  assert.equal(report.ready,true);
  assert.equal(report.summary.onHandUnits,4);
  assert.equal(report.summary.batchUnits,4);
  assert.equal(report.summary.unverifiedCostUnits,0);
  const mismatch=planLegacyStock({...data,batches:data.batches.map(b=>b.id==="ba1"?{...b,qty:2}:b)});
  assert.equal(mismatch.ready,false);
  assert.ok(mismatch.blockers.some(message=>message.includes("Batch/on-hand mismatch")));
  assert.equal(mismatch.summary.onHandUnits,4);
  assert.equal(mismatch.summary.batchUnits,3);
});


test("normalized SQLite purchase history and details are owner-only and read-only", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  const commerce=createCommerceService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:3,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const history=commerce.getPurchaseHistory(owner);
  assert.equal(history.length,1);
  assert.equal(history[0].id,purchase.purchaseId);
  assert.equal(history[0].total_units,3);
  const details=commerce.getPurchaseDetails(owner,purchase.purchaseId);
  assert.equal(details.purchase.purchase_number,purchase.purchaseNumber);
  assert.equal(details.items.length,1);
  assert.equal(details.items[0].product_name,"USB Cable");
  assert.equal(details.items[0].unit_cost_minor,200);
  assert.equal(details.items[0].imeis,null);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>commerce.getPurchaseHistory(staff),/owner only/);
  assert.throws(()=>commerce.getPurchaseDetails(staff,purchase.purchaseId),/owner only/);
  db.close();
});

test("normalized operational history returns all eight ledgers with date and owner controls", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Customer",items:[{productId:"p1",quantity:1,unitPriceMinor:500}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  commerce.createReturn(owner,{saleId:sale.saleId,reason:"Customer changed mind",items:[{saleItemId:saleItem.id,quantity:1}]});
  commerce.createDamage(owner,{locationId:"shop-a",productId:"p1",quantity:1,reason:"Broken"});
  const purchase=db.prepare("SELECT id FROM purchases WHERE supplier_name='Supplier A'").get();
  const purchaseItem=db.prepare("SELECT id,batch_id FROM purchase_items WHERE purchase_id=?").get(purchase.id);
  db.prepare("INSERT INTO purchase_returns(id,return_number,purchase_id,supplier_id,supplier_name_snapshot,location_id,reason,reference) VALUES ('pr1','PR-1',?,'sup-a','Supplier A','shop-a','Defective','DN-1')").run(purchase.id);
  db.prepare("INSERT INTO purchase_return_items(id,purchase_return_id,purchase_item_id,batch_id,product_id,quantity,unit_cost_minor,tax_minor) VALUES ('pri1','pr1',?,?,'p1',1,200,36)").run(purchaseItem.id,purchaseItem.batch_id);
  db.prepare("INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor,payment_mode,reference) VALUES ('sp1','sup-a','Supplier A',100,'UPI','TXN-1')").run();
  db.prepare("INSERT INTO stock_adjustments(id,location_id,reason,note) VALUES ('adj1','shop-a','Count correction','Cycle count')").run();
  db.prepare("INSERT INTO stock_adjustment_items(id,adjustment_id,product_id,quantity_before,quantity_after,quantity_delta) VALUES ('adji1','adj1','p1',3,4,1)").run();
  db.prepare("INSERT INTO stock_outs(id,location_id,reason,note,removal_method) VALUES ('out1','shop-a','Internal use','Shop use','FIFO')").run();
  db.prepare("INSERT INTO stock_out_items(id,stock_out_id,product_id,quantity) VALUES ('outi1','out1','p1',1)").run();
  const transfer=inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"p1",quantity:1}]});
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments").get().n,1,"fixture adjustment header should exist");
  const history=commerce.getOperationalHistory(owner);
  assert.equal(history.customerReturns.length,1);
  assert.equal(history.customerReturns[0].return_number.startsWith("RET-"),true);
  assert.equal(history.purchaseReturns.length,1);
  assert.equal(history.purchaseReturns[0].credit_minor,236);
  assert.equal(history.damages.length,1);
  assert.equal(history.damages[0].loss_minor,200);
  assert.deepEqual(history.replacements,[],"replacement receipts are returned as their own ledger");
  assert.equal(history.transfers.length,1);
  assert.equal(history.transfers[0].id,transfer.transferId);
  assert.equal(history.stockAdjustments.length,1);
  assert.equal(history.stockAdjustments[0].changed_units,1);
  assert.equal(history.stockOuts.length,1);
  assert.equal(history.stockOuts[0].total_units,1);
  assert.equal(history.supplierPayments.length,1);
  assert.equal(history.supplierPayments[0].amount_minor,100);
  const filtered=commerce.getOperationalHistory(owner,{locationId:"shop-b"});
  assert.equal(filtered.customerReturns.length,0);
  assert.equal(filtered.damages.length,0);
  assert.equal(filtered.transfers.length,1);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>commerce.getOperationalHistory(staff),/owner only/);
  db.close();
});

test("normalized SQLite supplier account summary reconciles purchases, returns and payments for owner only", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A'),('sup-b','Supplier B')").run();
  const commerce=createCommerceService(db,auth);
  const first=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"supplier a",items:[{productId:"p1",quantity:3,unitCostMinor:200,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:2,unitCostMinor:300,unitSellingPriceMinor:500}]});
  const purchaseItem=db.prepare("SELECT id,batch_id FROM purchase_items WHERE purchase_id=?").get(first.purchaseId);
  db.prepare("INSERT INTO purchase_returns(id,return_number,purchase_id,supplier_id,supplier_name_snapshot,location_id,reason) VALUES ('ret-a','PR-1',?,'sup-a','Supplier A','shop-a','Defective')").run(first.purchaseId);
  db.prepare("INSERT INTO purchase_return_items(id,purchase_return_id,purchase_item_id,batch_id,product_id,quantity,unit_cost_minor,tax_minor) VALUES ('ret-item-a','ret-a',?,?,'p1',1,200,36)").run(purchaseItem.id,purchaseItem.batch_id);
  db.prepare("INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor,payment_mode) VALUES ('pay-a','sup-a','Supplier A',100,'UPI')").run();
  const rows=commerce.getSupplierAccountSummary(owner);
  const supplier=rows.find(row=>row.id==="sup-a");
  assert.equal(rows.length,2);
  assert.equal(supplier.purchases_minor,1416);
  assert.equal(supplier.returns_minor,236);
  assert.equal(supplier.payments_minor,100);
  assert.equal(supplier.purchase_count,2);
  assert.equal(supplier.return_count,1);
  assert.equal(supplier.payment_count,1);
  assert.equal(supplier.purchases_minor-supplier.returns_minor-supplier.payments_minor,1080);
  const empty=rows.find(row=>row.id==="sup-b");
  assert.equal(empty.purchases_minor,0);
  assert.equal(empty.returns_minor,0);
  assert.equal(empty.payments_minor,0);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>commerce.getSupplierAccountSummary(staff),/owner only/);
  db.close();
});

test("normalized SQLite sales history and invoice details are read-only and shop-scoped", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',18,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"p1",quantity:2,unitCostMinor:200,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier",items:[{productId:"p1",quantity:1,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const saleA=commerce.createSale(owner,{locationId:"shop-a",customerName:"Customer A",customerPhone:"9999999999",items:[{productId:"p1",quantity:1,unitPriceMinor:500}]});
  const saleB=commerce.createSale(owner,{locationId:"shop-b",customerName:"Customer B",items:[{productId:"p1",quantity:1,unitPriceMinor:500}]});
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,status) VALUES ('draft-sale','DRAFT-1','shop-a','draft')").run();
  const ownerRows=commerce.getSalesHistory(owner);
  assert.equal(ownerRows.length,2);
  const detail=commerce.getSaleDetails(owner,saleA.saleId);
  assert.equal(detail.sale.invoice_number, saleA.invoiceNumber);
  assert.equal(detail.items.length,1);
  assert.equal(detail.items[0].product_name,"USB Cable");
  assert.equal(detail.items[0].unit_cost_minor,200);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.equal(commerce.getSalesHistory(staff).length,1);
  assert.equal(commerce.getSalesHistory(staff)[0].id,saleA.saleId);
  const staffDetail=commerce.getSaleDetails(staff,saleA.saleId);
  assert.equal(staffDetail.items.length,1);
  assert.equal("unit_cost_minor" in staffDetail.items[0],false);
  assert.throws(()=>commerce.getSaleDetails(staff,saleB.saleId),/not found/);
  assert.throws(()=>db.prepare("UPDATE sales SET total_minor=1 WHERE id=?").run(saleA.saleId),/read-only/);
  db.close();
});


test("normalized stock out is owner-only, consumes FIFO or selected batch, and is replay-safe", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",idempotencyKey:"stock-out-purchase-a",items:[{productId:"case",quantity:2,unitCostMinor:100}]});
  const second=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",idempotencyKey:"stock-out-purchase-b",items:[{productId:"case",quantity:3,unitCostMinor:200}]});
  const secondBatch=db.prepare("SELECT batch_id FROM purchase_items WHERE purchase_id=?").get(second.purchaseId).batch_id;
  const visibleBatches=inventory.getAvailableBatches(owner,{locationId:"shop-a",productId:"case"});
  assert.equal(visibleBatches.length,2);
  assert.equal("unit_cost_minor" in visibleBatches[0],false);
  const manual=inventory.createStockOut(owner,{locationId:"shop-a",reason:"Internal shop use",removalMethod:"manual",items:[{productId:"case",quantity:2,batchId:secondBatch}],idempotencyKey:"stock-out-manual-1"});
  assert.equal(manual.totalUnits,2);
  assert.equal(manual.costMinor,400);
  const replay=inventory.createStockOut(owner,{locationId:"shop-a",reason:"Internal shop use",removalMethod:"manual",items:[{productId:"case",quantity:2,batchId:secondBatch}],idempotencyKey:"stock-out-manual-1"});
  assert.equal(replay.stockOutId,manual.stockOutId);
  assert.equal(replay.replayed,true);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(secondBatch).quantity_remaining,1);
  const fifo=inventory.createStockOut(owner,{locationId:"shop-a",reason:"Demo sample",items:[{productId:"case",quantity:1}],idempotencyKey:"stock-out-fifo-1"});
  assert.equal(fifo.costMinor,100);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs").get().n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='stock_out'").get().n,2);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>inventory.createStockOut(staff,{locationId:"shop-a",reason:"Unapproved removal",items:[{productId:"case",quantity:1}]}),/Only the owner can record manual stock out/);
  assert.throws(()=>inventory.getAvailableBatches(staff,{locationId:"shop-b",productId:"case"}),/assigned shop/);
  assert.equal(inventory.getAvailableBatches(staff,{locationId:"shop-a",productId:"case"}).length,2);
  assert.throws(()=>inventory.createStockOut(owner,{locationId:"shop-a",reason:"Wrong key",removalMethod:"manual",items:[{productId:"case",quantity:1,batchId:secondBatch}],idempotencyKey:"stock-out-manual-1"}),/different request/);
  db.close();
});


test("stock out and positive stock adjustment reject unsafe extended cost totals without changing inventory", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('case','Phone Case','accessory',1,500),('case-adjust','Adjustment Case','accessory',1,500)").run();
  const maximum=Number.MAX_SAFE_INTEGER;
  db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor) VALUES ('large-batch','case','shop-a','LARGE',2,2,?,500)").run(maximum);
  db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES ('case','shop-a',2)").run();

  assert.throws(()=>inventory.createStockOut(owner,{locationId:"shop-a",reason:"Cost overflow regression",items:[{productId:"case",quantity:2}]}),/cost total exceeds the supported money limit/i);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id='large-batch'").get().quantity_remaining,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs").get().n,0);

  assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Cost overflow regression",items:[{productId:"case-adjust",quantityDelta:2,unitCostMinor:maximum}]}),/cost total exceeds the supported money limit/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM inventory_balances WHERE product_id='case-adjust'").get().n,0);
  db.close();
});


test("multi-product stock-out and stock-adjustment reject unsafe aggregate totals atomically", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner-aggregate-overflow",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-aggregate-overflow","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case-a','Case A','accessory'),('case-b','Case B','accessory'),('adjust-a','Adjust A','accessory'),('adjust-b','Adjust B','accessory')").run();
  const maximum=Number.MAX_SAFE_INTEGER;
  for(const [id,productId] of [["batch-a","case-a"],["batch-b","case-b"]]){
    db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor) VALUES (?,?, 'shop-a','LARGE',1,1,?)").run(id,productId,maximum);
    db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES (?,'shop-a',1)").run(productId);
  }
  assert.throws(()=>inventory.createStockOut(owner,{locationId:"shop-a",reason:"Aggregate overflow",items:[
    {productId:"case-a",quantity:1},{productId:"case-b",quantity:1}
  ]}),/aggregate exceeds the supported money or quantity limit/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs").get().n,0);
  assert.equal(db.prepare("SELECT SUM(quantity) AS n FROM inventory_balances WHERE location_id='shop-a' AND product_id IN ('case-a','case-b')").get().n,2);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS n FROM batches WHERE id IN ('batch-a','batch-b')").get().n,2);

  assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Aggregate overflow",items:[
    {productId:"adjust-a",quantityDelta:1,unitCostMinor:maximum},
    {productId:"adjust-b",quantityDelta:1,unitCostMinor:maximum}
  ]}),/aggregate exceeds the supported money or quantity limit/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM inventory_balances WHERE product_id IN ('adjust-a','adjust-b')").get().n,0);

  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('adjust-qty','Quantity Limit','accessory')").run();
  db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor) VALUES ('max-qty-batch','adjust-qty','shop-a','MAX',?, ?,0)").run(maximum,maximum);
  db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES ('adjust-qty','shop-a',?)").run(maximum);
  assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Quantity overflow",items:[
    {productId:"adjust-qty",quantityDelta:1,unitCostMinor:0}
  ]}),/Stock adjustment quantity exceeds the supported limit/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='adjust-qty' AND location_id='shop-a'").get().quantity,maximum);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id='max-qty-batch'").get().quantity_remaining,maximum);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments").get().n,0);
  db.close();
});

test("normalized stock adjustment records before/after quantities, cost layers and replay protection", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('case','Phone Case','accessory',250,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"adjustment-purchase",items:[{productId:"case",quantity:5,unitCostMinor:200}]});
  const reduction=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Physical count correction",idempotencyKey:"adjustment-negative",items:[{productId:"case",quantityDelta:-2}]});
  assert.equal(reduction.totalDelta,-2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='case'").get().quantity_remaining,3);
  const replay=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Physical count correction",idempotencyKey:"adjustment-negative",items:[{productId:"case",quantityDelta:-2}]});
  assert.equal(replay.adjustmentId,reduction.adjustmentId);
  assert.equal(replay.replayed,true);
  const increase=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Opening correction",idempotencyKey:"adjustment-positive",items:[{productId:"case",quantityDelta:4,unitCostMinor:250}]});
  assert.equal(increase.totalDelta,4);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,7);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS q FROM batches WHERE product_id='case'").get().q,7);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments").get().n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustment_items").get().n,2);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>inventory.createStockAdjustment(staff,{locationId:"shop-a",reason:"Not allowed",items:[{productId:"case",quantityDelta:1}]}),/owner/);
  db.close();
});

test("SQLite dashboard summary aggregates normalized sales and inventory with strict shop scoping", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',0,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",idempotencyKey:"dashboard-purchase-a",items:[{productId:"p1",quantity:4,unitCostMinor:200,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier B",idempotencyKey:"dashboard-purchase-b",items:[{productId:"p1",quantity:3,unitCostMinor:250,unitSellingPriceMinor:600}]});
  const saleA=commerce.createSale(owner,{locationId:"shop-a",customerName:"A Customer",items:[{productId:"p1",quantity:1,unitPriceMinor:500}],idempotencyKey:"dashboard-sale-a"});
  const saleB=commerce.createSale(owner,{locationId:"shop-b",customerName:"B Customer",items:[{productId:"p1",quantity:2,unitPriceMinor:600}],idempotencyKey:"dashboard-sale-b"});
  const today=db.prepare("SELECT date('now','+330 minutes') AS today,date('now','+330 minutes','-1 day') AS yesterday").get();
  // Historical fixtures must bypass the production immutability guard only while seeding test dates.
  // Separate tests verify that completed sales cannot be edited through normal application paths.
  db.exec("DROP TRIGGER completed_sales_readonly_update");
  // Store UTC timestamps corresponding to distinct Asia/Kolkata business dates.
  db.prepare("UPDATE sales SET created_at=datetime(?,'-330 minutes') WHERE id=?").run(today.yesterday+" 12:00:00",saleA.saleId);
  db.prepare("UPDATE sales SET created_at=datetime(?,'-330 minutes') WHERE id=?").run(today.today+" 12:00:00",saleB.saleId);

  const all=commerce.getDashboardSummary(owner);
  const daySummary=commerce.getDashboardSummary(owner,{from:today.today,to:today.today});
  const yesterdaySummary=commerce.getDashboardSummary(owner,{from:today.yesterday,to:today.yesterday});
  assert.equal(yesterdaySummary.totals.invoice_count,1);
  assert.equal(yesterdaySummary.totals.sales_minor,500);
  assert.equal(yesterdaySummary.dailySales.length,1);
  assert.equal(yesterdaySummary.dailySales[0].day,today.yesterday);
  const dayHistory=commerce.getSalesHistory(owner,{from:today.today,to:today.today});
  assert.equal(dayHistory.length,daySummary.totals.invoice_count);
  assert.equal(dayHistory.reduce((sum,row)=>sum+row.total_minor,0),daySummary.totals.sales_minor);
  const shopADaySummary=commerce.getDashboardSummary(owner,{from:today.today,to:today.today,locationId:"shop-a"});
  const shopADayHistory=commerce.getSalesHistory(owner,{from:today.today,to:today.today,locationId:"shop-a"});
  assert.equal(shopADayHistory.length,shopADaySummary.totals.invoice_count);
  assert.equal(shopADayHistory.reduce((sum,row)=>sum+row.total_minor,0),shopADaySummary.totals.sales_minor);
  assert.equal(all.totals.invoice_count,2);
  assert.equal(all.totals.sales_minor,1700);
  assert.equal(all.totals.units_sold,3);
  assert.equal(all.inventory.units,4);
  assert.equal(all.inventory.purchase_value_minor,850);
  assert.equal(all.inventory.selling_value_minor,2100);
  assert.equal(all.topProducts[0].units_sold,3);
  assert.equal(all.recentSales.length,2);
  assert.equal(all.profit.gross_profit_minor,1000);
  assert.equal(all.profit.cost_data_complete,true);
  assert.equal(all.dailyProfit.length,2);
  assert.deepEqual(all.dailyProfit.map(row=>row.day).sort(),[today.yesterday,today.today].sort());
  assert.equal(all.dailyProfit.reduce((sum,row)=>sum+row.profit_minor,0),1000);
  assert.equal(all.dailyProfit.find(row=>row.day===today.yesterday).profit_minor,300);
  assert.equal(all.dailyProfit.find(row=>row.day===today.today).profit_minor,700);
  assert.equal(all.dailyProfit.every(row=>row.unverified_units===0),true);

  const shopA=commerce.getDashboardSummary(owner,{locationId:"shop-a"});
  assert.equal(shopA.totals.invoice_count,1);
  assert.equal(shopA.totals.sales_minor,500);
  assert.equal(shopA.inventory.units,3);
  assert.equal(shopA.inventory.purchase_value_minor,600);
  assert.throws(()=>commerce.getDashboardSummary(owner,{locationId:"missing-shop"}),/valid active dashboard location/);
  assert.throws(()=>commerce.getDashboardSummary(owner,{from:"2026-12-10",to:"2026-12-01"}),/cannot be after/);
  assert.throws(()=>commerce.getDashboardSummary(owner,{from:"10-12-2026"}),/YYYY-MM-DD/);
  assert.throws(()=>commerce.getDashboardSummary(owner,{from:"2026-02-31"}),/YYYY-MM-DD/);
  assert.throws(()=>commerce.getDashboardSummary(owner,{from:"2026-13-01"}),/YYYY-MM-DD/);

  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  const staffSummary=commerce.getDashboardSummary(staff,{locationId:"shop-b"});
  assert.equal(staffSummary.locationId,"shop-a");
  assert.equal(staffSummary.totals.invoice_count,1);
  assert.equal(staffSummary.totals.sales_minor,500);
  assert.equal(staffSummary.inventory.units,3);
  assert.equal("dailyProfit" in staffSummary,false);
  assert.equal("profit" in staffSummary,false);
  assert.equal("purchase_value_minor" in staffSummary.inventory,false);
  assert.equal("selling_value_minor" in staffSummary.inventory,false);
  db.close();
});


test("owner profit summary uses verified purchase costs, reverses customer returns, and keeps damage separate", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','USB Cable','accessory',0,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"p1",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"p1",quantity:2,unitPriceMinor:500}],discountMinor:100});
  const details=commerce.getSaleDetails(owner,sale.saleId);
  commerce.createReturn(owner,{saleId:sale.saleId,reason:"Customer return",items:[{saleItemId:details.items[0].id,quantity:1}]});
  commerce.createReturn(owner,{saleId:sale.saleId,reason:"Damaged customer return",items:[{saleItemId:details.items[0].id,quantity:1,condition:"damaged"}]});
  commerce.createDamage(owner,{locationId:"shop-a",productId:"p1",quantity:1,reason:"Screen damaged"});
  const summary=commerce.getProfitSummary(owner);
  assert.equal(summary.sales_revenue_minor,900);
  assert.equal(summary.customer_return_revenue_minor,900);
  assert.equal(summary.net_revenue_minor,0);
  assert.equal(summary.verified_cogs_minor,400);
  assert.equal(summary.returned_cost_credit_minor,400);
  assert.equal(summary.net_cogs_minor,0);
  assert.equal(summary.gross_profit_minor,0);
  assert.equal(summary.damage_loss_minor,400);
  assert.equal(summary.damage_is_separate,true);
  db.prepare("INSERT INTO damage_records(id,damage_number,location_id,product_id,quantity,unit_cost_minor,total_cost_minor,reason,created_by) VALUES (?,?,?,?,?,?,?,?,?)").run("damage-rounding","DMG-ROUNDING","shop-a","p1",2,101,201,"Mixed FIFO batch costs",db.prepare("SELECT id FROM users WHERE username='owner'").get().id);
  const daily=commerce.getDashboardSummary(owner).dailyProfit.find(row=>row.damage_record_count>0);
  assert.ok(daily);
  assert.equal(daily.damage_loss_minor,601,"daily damage loss must use exact batch-layer total cost, not rounded average unit cost");
  assert.equal(summary.cost_data_complete,true);
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,status,created_by,legacy_source_id,legacy_metadata_json) VALUES ('legacy-sale','LEGACY-UNKNOWN','shop-a',1000,0,0,1000,'draft',(SELECT id FROM users WHERE username='owner'),'legacy-sale-source','{}')").run();
  db.prepare("INSERT INTO sale_items(id,sale_id,product_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor,cost_status,legacy_source_id,legacy_metadata_json) VALUES ('legacy-line','legacy-sale','p1',1,1000,0,0,1000,'unverified','legacy-line-source','{\\\"costVerified\\\":false}')").run();
  db.prepare("UPDATE sales SET status='completed' WHERE id='legacy-sale'").run();
  const incomplete=commerce.getProfitSummary(owner);
  assert.equal(incomplete.cost_data_complete,false);
  assert.equal(incomplete.unverified_sale_item_count,1);
  assert.equal(incomplete.gross_profit_minor,null);
  assert.throws(()=>commerce.getProfitSummary(owner,{locationId:"missing-shop"}),/valid active profit location/);
  assert.throws(()=>commerce.getProfitSummary(owner,{from:"2026-02-31"}),/YYYY-MM-DD/);
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>commerce.getProfitSummary(staff),/owner/i);
  db.close();
});


test("GST and non-GST invoices save immutable shop and payment snapshots", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES ('shop-gst','GST Shop','shop','08ABCDE1234F1Z5')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('gst-item','GST Item','accessory',18,100000)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-gst",items:[{productId:"gst-item",quantity:3,unitCostMinor:50000}]});
  const gstSale=commerce.createSale(owner,{locationId:"shop-gst",invoiceType:"gst",customerName:"Buyer",customerStateCode:"08",paymentMethod:"UPI",paymentReference:"UPI-REF-1",items:[{productId:"gst-item",quantity:1,unitPriceMinor:100000}]});
  await auth.createStaff(owner,{username:"gst-staff",displayName:"GST Shop Staff",password:"Staff-Password-42!",locationId:"shop-gst"});
  const staff=await loginStaff(auth,"gst-staff","Staff-Password-42!");
  const staffLocations=commerce.getLocations(staff);
  assert.equal(staffLocations.find(location=>location.id==="shop-gst").gstin,undefined);
  assert.ok(staffLocations.every(location=>!Object.hasOwn(location,"gstin")));
  assert.throws(()=>commerce.updateLocationGstin(staff,"shop-gst","09ABCDE1234F1Z5"),/Owner permission/);
  const addedShop=commerce.createLocation(owner,{name:"Second GST Shop",type:"shop",gstin:"09ABCDE1234F1Z5"});
  assert.equal(commerce.getLocations(owner).find(x=>x.id===addedShop.id).gstin,"09ABCDE1234F1Z5");
  commerce.updateLocationGstin(owner,addedShop.id,"10ABCDE1234F1Z5");
  assert.equal(commerce.getLocations(owner).find(x=>x.id===addedShop.id).gstin,"10ABCDE1234F1Z5");
  assert.equal(gstSale.taxMinor,18000);
  assert.equal(gstSale.totalMinor,118000);
  let detail=commerce.getSaleDetails(owner,gstSale.saleId);
  assert.equal(detail.sale.invoice_type,"gst");
  assert.equal(detail.sale.seller_gstin_snapshot,"08ABCDE1234F1Z5");
  assert.equal(detail.sale.seller_state_code,"08");
  assert.equal(detail.sale.customer_state_code,"08");
  assert.equal(detail.sale.payment_method,"UPI");
  assert.equal(detail.sale.payment_reference,"UPI-REF-1");
  db.prepare("UPDATE locations SET gstin='09ABCDE1234F1Z5' WHERE id='shop-gst'").run();
  detail=commerce.getSaleDetails(owner,gstSale.saleId);
  assert.equal(detail.sale.seller_gstin_snapshot,"08ABCDE1234F1Z5");
  const nonGst=commerce.createSale(owner,{locationId:"shop-gst",invoiceType:"non_gst",items:[{productId:"gst-item",quantity:1,unitPriceMinor:100000}]});
  assert.equal(nonGst.taxMinor,0);
  assert.equal(commerce.getSaleDetails(owner,nonGst.saleId).sale.invoice_type,"non_gst");
  db.prepare("UPDATE locations SET gstin='INVALID' WHERE id='shop-gst'").run();
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-gst",invoiceType:"gst",items:[{productId:"gst-item",quantity:1,unitPriceMinor:100000}]}),/valid GSTIN/);
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-gst",invoiceType:"non_gst",customerStateCode:"RJ",items:[{productId:"gst-item",quantity:1,unitPriceMinor:100000}]}),/exactly two digits/);
  db.close();
});


test("company accessory replacements restore only received quantity and are idempotent", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('case','Phone Case','accessory',500,1000)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"case",quantity:5,unitCostMinor:500,unitSellingPriceMinor:1000}]});
  const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"case",quantity:3,reason:"Factory defect"});
  const first=commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:2,unitCostMinor:0,companyName:"Warranty Company",idempotencyKey:"case-replacement-1"});
  const replay=commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:2,unitCostMinor:0,companyName:"Warranty Company",idempotencyKey:"case-replacement-1"});
  assert.equal(replay.replayed,true);
  assert.equal(replay.replacementId,first.replacementId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,4);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS quantity FROM batches WHERE product_id='case' AND location_id='shop-a'").get().quantity,4);
  assert.throws(()=>commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:2,unitCostMinor:0}),/cannot exceed/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,1,"replacement must not be counted as a supplier purchase");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM replacement_receipts WHERE damage_record_id=?").get(damage.damageId).n,1);
  assert.throws(()=>db.prepare("UPDATE replacement_receipts SET note='changed' WHERE id=?").run(first.replacementId),/immutable/);
  const history=commerce.getOperationalHistory(owner,{});
  assert.equal(history.replacements.length,1);
  assert.equal(history.replacements[0].replacement_number,first.replacementNumber);
  db.close();
});

test("mobile replacement must use a new IMEI and damaged device stays damaged", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('phone','Test Phone','mobile',100000,120000)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"phone",quantity:1,unitCostMinor:100000,unitSellingPriceMinor:120000,imeis:["111111111111111"]}]});
  const original=db.prepare("SELECT id FROM devices WHERE imei='111111111111111'").get();
  const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"phone",quantity:1,deviceId:original.id,reason:"Dead on arrival"});
  assert.throws(()=>commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:1,imei:"111111111111111",unitCostMinor:0}),/IMEI already exists/);
  const received=commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:1,imei:"222222222222222",unitCostMinor:0,companyName:"Brand Warranty"});
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(original.id).status,"damaged");
  const replacement=db.prepare("SELECT * FROM devices WHERE id=?").get(received.deviceId);
  assert.equal(replacement.imei,"222222222222222");
  assert.equal(replacement.status,"in_stock");
  assert.equal(replacement.purchase_price_minor,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches WHERE reference_id=?").get(received.replacementId).n,1);
  assert.throws(()=>commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:1,imei:"333333333333333",unitCostMinor:0}),/cannot exceed/);
  db.close();
});

test("staff cannot record company replacement receipts or set replacement stock cost", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"case",quantity:1,unitCostMinor:100}]});
  const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"case",quantity:1,reason:"Damaged"});
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staffA=await loginStaff(auth,"staff-a","Staff-Password-42!");
  await auth.createStaff(owner,{username:"staff-b",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
  const staffB=await loginStaff(auth,"staff-b","Staff-Password-42!");
  const replacement={damageRecordId:damage.damageId,quantity:1,unitCostMinor:1,unitSellingPriceMinor:999999,companyName:"Replacement Vendor"};
  assert.throws(()=>commerce.createReplacement(staffA,replacement),/Only the owner/);
  assert.throws(()=>commerce.createReplacement(staffB,replacement),/Only the owner/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM replacement_receipts").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,0);
  db.close();
});


test("staff can request mobile quantities and owner must assign exact available IMEIs before approval", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Test Phone','mobile')").run();
  db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor) VALUES ('batch-a','phone','shop-a','B1',2,2,10000)").run();
  db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES ('phone','shop-a',2)").run();
  db.prepare("INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor) VALUES ('dev-1','111111111111111','phone','shop-a','batch-a','in_stock',10000,15000),('dev-2','222222222222222','phone','shop-a','batch-a','in_stock',10000,15000)").run();
  await auth.createStaff(owner,{username:"staff-b",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
  const staff=await loginStaff(auth,"staff-b","Staff-Password-42!");
  assert.throws(()=>inventory.createTransfer(staff,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:1,deviceIds:["dev-1"]}]}),/quantity only/);
  const request=inventory.createTransfer(staff,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:2}]});
  assert.equal(request.status,"requested");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_device_items").get().n,0);
  assert.throws(()=>inventory.approveTransfer(owner,request.transferId),/exactly one unique available IMEI/);
  assert.throws(()=>inventory.approveTransfer(owner,request.transferId,[{itemId:"wrong-item",deviceIds:["dev-1","dev-2"]}]),/invalid or duplicate/);
  const item=db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(request.transferId);
  assert.throws(()=>inventory.approveTransfer(owner,request.transferId,[{itemId:item.id,deviceIds:["dev-1","dev-1"]}]),/exactly one unique available IMEI/);
  assert.throws(()=>inventory.approveTransfer(owner,request.transferId,[{itemId:item.id,deviceIds:["dev-1","not-at-source"]}]),/not available/);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(request.transferId).status,"requested");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,2);
  assert.equal(inventory.approveTransfer(owner,request.transferId,[{itemId:item.id,deviceIds:["dev-1","dev-2"]}]).status,"approved");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_device_items WHERE transfer_item_id=?").get(item.id).n,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,2);
  const competing=inventory.createTransfer(staff,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[{productId:"phone",quantity:1}]});
  const competingItem=db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(competing.transferId);
  assert.throws(()=>inventory.approveTransfer(owner,competing.transferId,[{itemId:competingItem.id,deviceIds:["dev-1"]}]),/not available/);
  inventory.dispatchTransfer(owner,request.transferId);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(request.transferId).status,"dispatched");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  db.close();
});


test("damaged accessory customer return is recorded separately and never re-enters usable stock", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:3,unitCostMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"case",quantity:1,unitPriceMinor:1000}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  const input={saleId:sale.saleId,idempotencyKey:"damaged-case-return",reason:"Customer returned broken",items:[{saleItemId:saleItem.id,quantity:1,condition:"damaged"}]};
  const returned=commerce.createReturn(owner,input);
  const replay=commerce.createReturn(owner,input);
  assert.equal(replay.replayed,true);
  assert.equal(replay.damagedItemCount,1);
  assert.equal(returned.damagedItemCount,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='case'").get().quantity_remaining,2);
  const damage=db.prepare("SELECT * FROM damage_records WHERE sale_return_id=?").get(returned.returnId);
  assert.equal(damage.quantity,1);
  assert.equal(damage.unit_cost_minor,500);
  assert.equal(db.prepare("SELECT item_condition FROM sale_return_items WHERE return_id=?").get(returned.returnId).item_condition,"damaged");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE sale_return_id=?").get(returned.returnId).n,1);
  const replacement=commerce.createReplacement(owner,{damageRecordId:damage.id,quantity:1,unitCostMinor:700,unitSellingPriceMinor:900,companyName:"Brand Warranty",note:"Replacement for damaged customer return",idempotencyKey:"replacement-for-return-case"});
  assert.ok(replacement.replacementId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,3);
  const returnDetail=commerce.getSaleDetails(owner,sale.saleId).items[0];
  assert.equal(returnDetail.returned_good_quantity,0);
  assert.equal(returnDetail.returned_damaged_quantity,1);
  assert.equal(returnDetail.returnable_quantity,0);
  db.close();
});


test("a good returned mobile IMEI can be sold again from the same shop", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-resell-returned-imei",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-resell-returned-imei","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('phone','Android Phone','mobile',120000)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,unitCostMinor:100000,unitSellingPriceMinor:120000,imeis:["356789012345679"]}]});
  const device=db.prepare("SELECT id,batch_id FROM devices WHERE imei='356789012345679'").get();
  const firstSale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:120000}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(firstSale.saleId);
  const returned=commerce.createReturn(owner,{saleId:firstSale.saleId,reason:"Customer changed mind",items:[
    {saleItemId:saleItem.id,deviceId:device.id,quantity:1,condition:"good"}
  ]});
  assert.equal(returned.goodItemCount,1);
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"returned");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(device.batch_id).quantity_remaining,1);
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id,reference_type FROM stock_movements WHERE reference_id=?").get(returned.returnId), {
    movement_type:"return",quantity:1,from_location_id:null,to_location_id:"shop-a",reference_type:"sale_return"
  });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='customer_return_received' AND entity_id=?").get(returned.returnId).n,1);

  const secondSale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:115000}]});
  assert.ok(secondSale.saleId);
  assert.equal(db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(device.id).status,"sold");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(device.batch_id).quantity_remaining,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale' AND reference_id IN (?,?)").get(firstSale.saleId,secondSale.saleId).n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale_return' AND reference_id=?").get(returned.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='sale_completed' AND entity_type='sale' AND entity_id IN (?,?)").get(firstSale.saleId,secondSale.saleId).n,2);
  db.close();
});

test("damaged mobile customer return retires the sold IMEI without restoring stock", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('phone','Phone','mobile')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"phone",quantity:1,unitCostMinor:100000,imeis:["123456789012346"]}]});
  const device=db.prepare("SELECT id FROM devices WHERE imei='123456789012346'").get();
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"phone",deviceId:device.id,quantity:1,unitPriceMinor:120000}]});
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  const returned=commerce.createReturn(owner,{saleId:sale.saleId,reason:"Screen broken",items:[{saleItemId:saleItem.id,deviceId:device.id,quantity:1,condition:"damaged"}]});
  const damagedDevice=db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(device.id);
  assert.equal(damagedDevice.status,"damaged");
  assert.equal(damagedDevice.location_id,null);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='phone'").get().quantity_remaining,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale_return' AND reference_id=?").get(returned.returnId).n,0,"damaged returns must not add usable stock");
  const damage=db.prepare("SELECT * FROM damage_records WHERE sale_return_id=?").get(returned.returnId);
  assert.equal(damage.device_id,device.id);
  const replacement=commerce.createReplacement(owner,{damageRecordId:damage.id,quantity:1,imei:"123456789012347",unitCostMinor:95000,unitSellingPriceMinor:120000,companyName:"Brand Warranty",idempotencyKey:"replacement-phone-return"});
  assert.ok(replacement.replacementId);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='replacement' AND reference_id=?").get(replacement.replacementId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='replacement_received' AND entity_id=?").get(replacement.replacementId).n,1);
  assert.equal(db.prepare("SELECT status FROM devices WHERE imei='123456789012347'").get().status,"in_stock");
  assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status,"damaged");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  const returnDetail=commerce.getSaleDetails(owner,sale.saleId).items[0];
  assert.equal(returnDetail.returned_good_quantity,0);
  assert.equal(returnDetail.returned_damaged_quantity,1);
  assert.equal(returnDetail.returnable_quantity,0);
  db.close();
});

test("purchase idempotency treats the purchase number as part of the saved request", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('case','Phone Case','accessory',1200)").run();
  const commerce=createCommerceService(db,auth);
  const purchaseInput={
    locationId:"shop-a",
    supplierName:"  Supplier One  ",
    purchaseNumber:"INV-100",
    idempotencyKey:"purchase-number-fingerprint",
    items:[{productId:"case",quantity:4,unitCostMinor:500,unitSellingPriceMinor:1200,gstPercent:18}]
  };
  const created=commerce.createPurchase(owner,purchaseInput);
  const replay=commerce.createPurchase(owner,{...purchaseInput,supplierName:"Supplier One"});
  assert.equal(replay.replayed,true);
  assert.equal(replay.purchaseId,created.purchaseId);
  assert.throws(
    ()=>commerce.createPurchase(owner,{...purchaseInput,purchaseNumber:"INV-101"}),
    /different purchase/
  );
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,1);
  assert.equal(db.prepare("SELECT purchase_number FROM purchases").get().purchase_number,"INV-100");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,4);
  db.close();
});

test("supplier ledger purchase returns and payments are idempotent, reconcile stock and enforce owner access", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('case','Phone Case','accessory',18,1200)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{
    locationId:"shop-a",
    supplierName:"Supplier A",
    items:[{productId:"case",quantity:5,unitCostMinor:200,unitSellingPriceMinor:1200}]
  });
  const purchaseItem=db.prepare("SELECT id,batch_id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const returnInput={
    purchaseId:purchase.purchaseId,
    supplierId:"sup-a",
    reason:"Supplier accepted defective unit",
    reference:"DN-100",
    returnNumber:"PR-100",
    idempotencyKey:"supplier-return-once",
    items:[{purchaseItemId:purchaseItem.id,quantity:1}]
  };
  const returned=ledger.createPurchaseReturn(owner,returnInput);
  const returnReplay=ledger.createPurchaseReturn(owner,returnInput);
  assert.equal(returned.creditMinor,236);
  assert.equal(returnReplay.replayed,true);
  assert.equal(returnReplay.returnId,returned.returnId);
  assert.throws(()=>ledger.createPurchaseReturn(owner,{...returnInput,reason:"Different reason"}),/different return/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns").get().n,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,4);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(purchaseItem.batch_id).quantity_remaining,4);

  const paymentInput={
    supplierId:"sup-a",
    amountMinor:100,
    paymentMode:"UPI",
    reference:"UPI-100",
    note:"Part payment",
    idempotencyKey:"supplier-payment-once"
  };
  const payment=ledger.recordSupplierPayment(owner,paymentInput);
  const paymentReplay=ledger.recordSupplierPayment(owner,paymentInput);
  assert.equal(paymentReplay.replayed,true);
  assert.equal(paymentReplay.paymentId,payment.paymentId);
  assert.throws(()=>ledger.recordSupplierPayment(owner,{...paymentInput,amountMinor:101}),/different payment/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM supplier_payments").get().n,1);

  const supplier=commerce.getSupplierAccountSummary(owner).find(row=>row.id==="sup-a");
  assert.equal(supplier.purchases_minor,1180);
  assert.equal(supplier.returns_minor,236);
  assert.equal(supplier.payments_minor,100);
  assert.equal(supplier.purchases_minor-supplier.returns_minor-supplier.payments_minor,844);

  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  assert.throws(()=>ledger.createPurchaseReturn(staff,returnInput),/owner/);
  assert.throws(()=>ledger.recordSupplierPayment(staff,paymentInput),/owner/);
  db.close();
});

test("supplier mobile purchase return requires the original IMEI and retires that device from usable stock", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('phone','Android Phone','mobile',18,120000)").run();
  db.prepare("INSERT INTO suppliers(id,name) VALUES ('sup-a','Supplier A')").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{
    locationId:"shop-a",
    supplierName:"Supplier A",
    items:[{productId:"phone",quantity:1,unitCostMinor:100000,unitSellingPriceMinor:120000,imeis:["356789012345678"]}]
  });
  const purchaseItem=db.prepare("SELECT id,batch_id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const device=db.prepare("SELECT id FROM devices WHERE imei='356789012345678'").get();
  const input={
    purchaseId:purchase.purchaseId,
    supplierId:"sup-a",
    reason:"Supplier warranty return",
    reference:"RMA-IMEI-1",
    idempotencyKey:"supplier-mobile-return-once",
    items:[{purchaseItemId:purchaseItem.id,quantity:1,deviceId:"not-the-purchased-imei"}]
  };
  assert.throws(()=>ledger.createPurchaseReturn(owner,input),/original purchase batch/);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,1);
  const returned=ledger.createPurchaseReturn(owner,{...input,items:[{purchaseItemId:purchaseItem.id,quantity:1,deviceId:device.id}]});
  const replay=ledger.createPurchaseReturn(owner,{...input,items:[{purchaseItemId:purchaseItem.id,quantity:1,deviceId:device.id}]});
  assert.equal(returned.creditMinor,118000);
  assert.equal(replay.replayed,true);
  assert.equal(replay.returnId,returned.returnId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(purchaseItem.batch_id).quantity_remaining,0);
  assert.deepEqual(db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(device.id),{status:"transferred",location_id:null});
  assert.equal(db.prepare("SELECT device_id FROM purchase_return_items WHERE purchase_return_id=?").get(returned.returnId).device_id,device.id);
  db.close();
});


test("purchase details show only units still physically available in the original batch", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('p1','USB Cable','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"p1",quantity:2,unitPriceMinor:500}]});
  assert.ok(sale.saleId);
  const details=commerce.getPurchaseDetails(owner,purchase.purchaseId);
  assert.equal(details.items[0].quantity,5);
  assert.equal(details.items[0].returnable_quantity,3);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE reference_id=?").get(purchase.purchaseId).quantity_remaining,3);
  db.close();
});

test("owner inventory valuation reconciles remaining batches after sale, damage and supplier return", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,purchase_price_minor,selling_price_minor) VALUES ('cable','USB Cable','accessory',0,999,1999)").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{
    locationId:"shop-a",supplierName:"Supplier A",purchaseNumber:"PO-VAL-1",
    items:[{productId:"cable",quantity:5,unitCostMinor:200,unitSellingPriceMinor:500,gstPercent:0}]
  });
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"cable",quantity:1,unitPriceMinor:500,gstPercent:0}]});
  commerce.createDamage(owner,{locationId:"shop-a",productId:"cable",quantity:1,reason:"Damaged during handling"});
  ledger.createPurchaseReturn(owner,{
    purchaseId:purchase.purchaseId,returnNumber:"PR-VAL-1",reason:"Supplier return",
    items:[{purchaseItemId:purchaseItem.id,quantity:1}]
  });
  const row=commerce.getInventoryOverview(owner).find(item=>item.location_id==="shop-a");
  const batchTotals=db.prepare("SELECT COALESCE(SUM(quantity_remaining),0) AS quantity,COALESCE(SUM(quantity_remaining*unit_cost_minor),0) AS purchase_value,COALESCE(SUM(quantity_remaining*unit_selling_price_minor),0) AS selling_value FROM batches WHERE product_id='cable' AND location_id='shop-a'").get();
  assert.equal(row.quantity,2);
  assert.equal(batchTotals.quantity,row.quantity);
  assert.equal(row.purchase_value_minor,400);
  assert.equal(row.selling_value_minor,1000);
  assert.equal(row.purchase_value_minor,batchTotals.purchase_value);
  assert.equal(row.selling_value_minor,batchTotals.selling_value);
  db.close();
});


test("staff temporary passwords must be changed before any shop API can be used", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('p1','Cable','accessory',200,500)").run();
  await auth.createStaff(owner,{username:"staff-first-login",displayName:"Shop Staff",password:"Temporary-Password-42!",locationId:"shop-a"});
  const firstLogin=await auth.login({username:"staff-first-login",password:"Temporary-Password-42!"});
  assert.equal(firstLogin.user.role,"staff");
  assert.equal(firstLogin.user.mustChangePassword,true);
  const commerce=createCommerceService(db,auth);
  assert.throws(()=>commerce.getProducts(firstLogin.token),/change your temporary password/);
  assert.throws(()=>commerce.getInventoryOverview(firstLogin.token),/change your temporary password/);
  const changed=await auth.changePassword(firstLogin.token,"Temporary-Password-42!","New-Staff-Password-42!");
  assert.equal(changed.signInAgain,true);
  assert.throws(()=>commerce.getProducts(firstLogin.token),/Session expired/);
  const nextLogin=await auth.login({username:"staff-first-login",password:"New-Staff-Password-42!"});
  assert.equal(nextLogin.user.mustChangePassword,false);
  const products=commerce.getProducts(nextLogin.token);
  assert.equal(products.length,1);
  assert.equal(Object.hasOwn(products[0],"purchase_price_minor"),false);
  assert.equal(commerce.getLocations(nextLogin.token).find(row=>row.id==="shop-a").name,"Shop A");
  assert.equal(commerce.getInventoryOverview(nextLogin.token).every(row=>row.location_id==="shop-a"),true);
  db.close();
});


test("staff sales, invoices, returns and inventory remain restricted to the assigned shop", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('p1','USB Cable','accessory',200,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:2,unitCostMinor:200,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier B",items:[{productId:"p1",quantity:2,unitCostMinor:200,unitSellingPriceMinor:500}]});
  await auth.createStaff(owner,{username:"staff-scope",displayName:"Shop A Staff",password:"Temporary-Password-42!",locationId:"shop-a"});
  const first=await auth.login({username:"staff-scope",password:"Temporary-Password-42!"});
  await auth.changePassword(first.token,"Temporary-Password-42!","New-Staff-Password-42!");
  const staff=await loginStaff(auth,"staff-scope","New-Staff-Password-42!");
  const shopBSale=commerce.createSale(owner,{locationId:"shop-b",items:[{productId:"p1",quantity:1,unitPriceMinor:500}]});
  assert.throws(()=>commerce.createSale(staff,{locationId:"shop-b",items:[{productId:"p1",quantity:1,unitPriceMinor:500}]}),/assigned shop/);
  assert.throws(()=>commerce.createSale(staff,{locationId:"shop-a",items:[{productId:"p1",quantity:1,unitPriceMinor:1}]}),/Staff cannot override the selling price/);
  assert.throws(()=>commerce.createSale(staff,{locationId:"shop-a",items:[{productId:"p1",quantity:1,gstPercent:0}]}),/Staff cannot override product GST settings/);
  assert.throws(()=>commerce.createSale(staff,{locationId:"shop-a",discountMinor:1,items:[{productId:"p1",quantity:1}]}),/Only the owner can apply a manual sale discount/);
  const shopASale=commerce.createSale(staff,{locationId:"shop-a",items:[{productId:"p1",quantity:1}]});
  assert.equal(commerce.getSaleDetails(staff,shopASale.saleId).items[0].unit_price_minor,500);
  const history=commerce.getSalesHistory(staff);
  assert.equal(history.length,1);
  assert.equal(history[0].id,shopASale.saleId);
  assert.equal(history.every(row=>row.location_id==="shop-a"),true);
  const details=commerce.getSaleDetails(staff,shopASale.saleId);
  assert.equal(details.sale.location_id,"shop-a");
  assert.equal(Object.hasOwn(details.items[0],"unit_cost_minor"),false);
  assert.throws(()=>commerce.getSaleDetails(staff,shopBSale.saleId),/permitted shop/);
  assert.throws(()=>commerce.createReturn(staff,{saleId:shopBSale.saleId,items:[{saleItemId:"not-owned",quantity:1}]}),/assigned shop/);
  assert.throws(()=>commerce.createPurchase(staff,{locationId:"shop-a",items:[{productId:"p1",quantity:1,unitCostMinor:200}]}),/owner/);
  assert.equal(commerce.getInventoryOverview(staff).every(row=>row.location_id==="shop-a"),true);
  db.close();
});


test("staff damage write-offs can affect only their assigned shop", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-damage-scope",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner-damage-scope",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','USB Cable','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"p1",quantity:2,unitCostMinor:200}]});
  commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier",items:[{productId:"p1",quantity:2,unitCostMinor:200}]});
  await auth.createStaff(owner,{username:"damage-staff",displayName:"Shop A Staff",password:"Temporary-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"damage-staff","Temporary-Password-42!");
  assert.throws(()=>commerce.createDamage(staff,{locationId:"shop-b",productId:"p1",quantity:1,reason:"Wrong shop"}),/assigned shop/);
  const damage=commerce.createDamage(staff,{locationId:"shop-a",productId:"p1",quantity:1,reason:"Damaged accessory"});
  assert.ok(damage.damageId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='p1' AND location_id='shop-b'").get().quantity,2);
  db.close();
});


test("SQLite product metadata persists and GST-inclusive sale prices extract tax correctly after discount", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-inclusive-tax",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner-inclusive-tax",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES ('shop-tax','Tax Shop','shop','08ABCDE1234F1Z5')").run();
  const commerce=createCommerceService(db,auth);
  const created=commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-tax",
    product:{name:"Power Adapter",productType:"accessory",icon:"🔌",hsnCode:"85044090",saleTaxType:"inclusive",purchasePriceMinor:10000,sellingPriceMinor:11800,gstPercent:18},
    openingStock:{quantity:2}
  });
  const productId=created.product.id;
  let product=commerce.getProducts(owner).find(row=>row.id===productId);
  assert.equal(product.icon,"🔌");
  assert.equal(product.hsn_code,"85044090");
  assert.equal(product.sale_tax_type,"inclusive");
  commerce.updateProduct(owner,productId,{icon:"🔋",hsnCode:"85044090",saleTaxType:"inclusive"});
  product=commerce.getProducts(owner).find(row=>row.id===productId);
  assert.equal(product.icon,"🔋");
  const productAudit=JSON.parse(db.prepare("SELECT details_json FROM audit_logs WHERE action='product_updated' AND entity_id=?").get(productId).details_json);
  assert.equal(productAudit.icon,"🔋");
  assert.equal(productAudit.saleTaxType,"inclusive");
  assert.equal(productAudit.hsnCode,"85044090");
  const saleInput={
    locationId:"shop-tax",
    invoiceType:"gst",
    customerStateCode:"08",
    discountMinor:1180,
    idempotencyKey:"inclusive-gst-discount-once",
    items:[{productId,quantity:1,unitPriceMinor:11800}]
  };
  const sale=commerce.createSale(owner,saleInput);
  assert.equal(sale.subtotalMinor,11800);
  assert.equal(sale.discountMinor,1180);
  assert.equal(sale.taxMinor,1620);
  assert.equal(sale.totalMinor,10620);
  const detail=commerce.getSaleDetails(owner,sale.saleId);
  assert.equal(detail.sale.taxable_total_minor,9000);
  assert.equal(detail.items[0].line_total_minor,10620);
  assert.equal(detail.items[0].taxable_line_minor,9000);
  assert.equal(detail.items[0].price_includes_gst,1);
  const replay=commerce.createSale(owner,saleInput);
  assert.equal(replay.replayed,true);
  assert.throws(()=>commerce.createSale(owner,{...saleInput,items:[{productId,quantity:1,unitPriceMinor:11800,priceIncludesGst:false}]}),/different sale/);
  db.close();
});


test("SQLite dashboard and histories use Asia/Kolkata business dates for UTC timestamps", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const commerce=createCommerceService(db,auth);
  const saleId="india-business-day-sale";
  db.prepare(`INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,taxable_total_minor,status,created_by,created_at,completed_at)
    VALUES (?,?,?,?,?,?,?,?,'draft',?,?,?)`).run(saleId,"INV-INDIA-DATE","shop-a",10000,0,0,10000,10000,auth.requireOwner(owner).id,"2026-12-08 20:00:00","2026-12-08 20:00:00");
  db.prepare("UPDATE sales SET status='completed' WHERE id=?").run(saleId);

  const localDay=commerce.getDashboardSummary(owner,{from:"2026-12-09",to:"2026-12-09",locationId:"shop-a"});
  assert.equal(localDay.totals.invoice_count,1);
  assert.equal(localDay.totals.sales_minor,10000);
  assert.equal(localDay.dailySales[0].day,"2026-12-09");
  assert.equal(localDay.dailyProfit[0].day,"2026-12-09");
  assert.equal(localDay.profit.gross_profit_minor,10000);

  const previousUtcDay=commerce.getDashboardSummary(owner,{from:"2026-12-08",to:"2026-12-08",locationId:"shop-a"});
  assert.equal(previousUtcDay.totals.invoice_count,0);
  assert.equal(commerce.getSalesHistory(owner,{from:"2026-12-09",to:"2026-12-09",locationId:"shop-a"}).length,1);
  assert.equal(commerce.getSalesHistory(owner,{from:"2026-12-08",to:"2026-12-08",locationId:"shop-a"}).length,0);

  db.prepare(`INSERT INTO purchases(id,purchase_number,location_id,subtotal_minor,tax_minor,total_minor,status,created_by,created_at)
    VALUES ('india-date-purchase','PO-INDIA-DATE','shop-a',5000,0,5000,'received',?,'2026-12-08 20:00:00')`).run(auth.requireOwner(owner).id);
  assert.equal(commerce.getPurchaseHistory(owner,{from:"2026-12-09",to:"2026-12-09",locationId:"shop-a"}).length,1);
  assert.equal(commerce.getPurchaseHistory(owner,{from:"2026-12-08",to:"2026-12-08",locationId:"shop-a"}).length,0);
  assert.doesNotThrow(()=>commerce.getOperationalHistory(owner,{from:"2026-12-09",to:"2026-12-09"}));
  db.close();
});

test("location names are inserted as escaped data attributes, never executable inline JavaScript", () => {
  const renderer=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8")+"\n"+
    ["renderer/storage-bridge.js","renderer/auth-ui.js","renderer/app-ui.js"]
      .map(file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8")).join("\n");
  const start=renderer.indexOf("function renderLocationManager()");
  const end=renderer.indexOf("\nasync function editLocationGstin",start);
  assert.ok(start>=0&&end>start,"Location manager renderer must be present");
  const block=renderer.slice(start,end);
  assert.match(block,/data-edit-location-gstin=/);
  assert.match(block,/data-remove-location=/);
  assert.match(block,/querySelectorAll\("\[data-edit-location-gstin\]"\)/);
  assert.match(block,/querySelectorAll\("\[data-remove-location\]"\)/);
  assert.equal(block.includes("onclick="),false,"Untrusted location names must not be interpolated into inline JavaScript");
});


test("trusted Stock Out and Customer Return IPC adapters execute real SQLite transactions", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('case','Phone Case','accessory',200)").run();

  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{
    locationId:"shop-a",
    supplierName:"IPC Integration Supplier",
    idempotencyKey:"ipc-integration-purchase",
    items:[{productId:"case",quantity:4,unitCostMinor:100,unitSellingPriceMinor:200}]
  });
  const sale=commerce.createSale(owner,{
    locationId:"shop-a",
    customerName:"IPC Integration Customer",
    idempotencyKey:"ipc-integration-sale",
    items:[{productId:"case",quantity:2,unitPriceMinor:200}]
  });
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);

  const handlers=new Map();
  const handleTrusted=(channel,handler)=>handlers.set(channel,handler);
  registerInventoryTransactionHandlers({handleTrusted,inventory,commerce});
  assert.deepEqual([...handlers.keys()].sort(),["return:create","stock-out:create"]);

  const stockOut=handlers.get("stock-out:create")(null,{
    token:owner,
    stockOut:{
      locationId:"shop-a",
      reason:"Internal use",
      removalMethod:"fifo",
      idempotencyKey:"ipc-integration-stock-out",
      items:[{productId:"case",quantity:1}]
    }
  });
  assert.equal(stockOut.totalUnits,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,1);
  const stockOutReplay=handlers.get("stock-out:create")(null,{
    token:owner,
    stockOut:{
      locationId:"shop-a",
      reason:"Internal use",
      removalMethod:"fifo",
      idempotencyKey:"ipc-integration-stock-out",
      items:[{productId:"case",quantity:1}]
    }
  });
  assert.equal(stockOutReplay.stockOutId,stockOut.stockOutId);
  assert.equal(stockOutReplay.replayed,true);

  const goodReturn=handlers.get("return:create")(null,{
    token:owner,
    return:{
      saleId:sale.saleId,
      idempotencyKey:"ipc-integration-good-return",
      reason:"Customer returned unopened item",
      items:[{saleItemId:saleItem.id,quantity:1,condition:"good"}]
    }
  });
  assert.equal(goodReturn.goodItemCount,1);
  assert.equal(goodReturn.damagedItemCount,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);

  const damagedReturn=handlers.get("return:create")(null,{
    token:owner,
    return:{
      saleId:sale.saleId,
      idempotencyKey:"ipc-integration-damaged-return",
      reason:"Customer returned damaged item",
      items:[{saleItemId:saleItem.id,quantity:1,condition:"damaged"}]
    }
  });
  assert.equal(damagedReturn.goodItemCount,0);
  assert.equal(damagedReturn.damagedItemCount,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE sale_return_id=?").get(damagedReturn.returnId).n,1);
  assert.equal(db.prepare("SELECT status FROM sales WHERE id=?").get(sale.saleId).status,"completed");
  assert.equal(commerce.getSaleDetails(owner,sale.saleId).items[0].returnable_quantity,0);

  await auth.createStaff(owner,{username:"shop-staff",displayName:"Shop Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"shop-staff","Staff-Password-42!");
  assert.throws(()=>handlers.get("stock-out:create")(null,{
    token:staff,
    stockOut:{locationId:"shop-a",reason:"Unauthorized",items:[{productId:"case",quantity:1}]}
  }),/owner/i);

  db.close();
});


test("Stock Out and Customer Return roll back every write when a later item fails", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case-a','Case A','accessory'),('case-b','Case B','accessory')").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",idempotencyKey:"atomic-purchase",items:[
    {productId:"case-a",quantity:2,unitCostMinor:100,unitSellingPriceMinor:200},
    {productId:"case-b",quantity:2,unitCostMinor:150,unitSellingPriceMinor:250}
  ]});

  db.exec("CREATE TRIGGER fail_second_stock_out_item BEFORE INSERT ON stock_out_items WHEN NEW.product_id='case-b' BEGIN SELECT RAISE(ABORT,'forced stock-out failure'); END;");
  assert.throws(()=>inventory.createStockOut(owner,{
    locationId:"shop-a",reason:"Atomicity regression",idempotencyKey:"atomic-stock-out",
    items:[{productId:"case-a",quantity:1},{productId:"case-b",quantity:1}]
  }),/forced stock-out failure/);
  db.exec("DROP TRIGGER fail_second_stock_out_item;");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-a' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-b' AND location_id='shop-a'").get().quantity,2);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS n FROM batches WHERE product_id IN ('case-a','case-b')").get().n,4);

  const sale=commerce.createSale(owner,{locationId:"shop-a",idempotencyKey:"atomic-sale",items:[
    {productId:"case-a",quantity:1,unitPriceMinor:200},
    {productId:"case-b",quantity:1,unitPriceMinor:250}
  ]});
  const saleItems=db.prepare("SELECT id,product_id FROM sale_items WHERE sale_id=? ORDER BY rowid").all(sale.saleId);
  assert.throws(()=>commerce.createReturn(owner,{
    saleId:sale.saleId,idempotencyKey:"atomic-return",reason:"Atomicity regression",
    items:[
      {saleItemId:saleItems[0].id,quantity:1,condition:"good"},
      {saleItemId:saleItems[1].id,quantity:2,condition:"good"}
    ]
  }),/Return quantity cannot exceed the quantity sold/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_return_items").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-a' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-b' AND location_id='shop-a'").get().quantity,1);
  assert.deepEqual(commerce.getSaleDetails(owner,sale.saleId).items.map(item=>item.returnable_quantity),[1,1]);
  db.close();
});


test("shop staff can return only their own shop invoice without exposing purchase cost", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('case','Phone Case','accessory')").run();
  const commerce=createCommerceService(db,auth);
  for(const locationId of ["shop-a","shop-b"]){
    commerce.createPurchase(owner,{locationId,idempotencyKey:"staff-return-purchase-"+locationId,items:[{productId:"case",quantity:2,unitCostMinor:500,unitSellingPriceMinor:900}]});
    commerce.createSale(owner,{locationId,idempotencyKey:"staff-return-sale-"+locationId,items:[{productId:"case",quantity:1,unitPriceMinor:900}]});
  }
  await auth.createStaff(owner,{username:"staff-a",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const staff=await loginStaff(auth,"staff-a","Staff-Password-42!");
  const history=commerce.getSalesHistory(staff);
  assert.equal(history.length,1);
  assert.equal(history[0].location_id,"shop-a");
  const sale=history[0],details=commerce.getSaleDetails(staff,sale.id);
  assert.equal(details.items.length,1);
  assert.equal("unit_cost_minor" in details.items[0],false);
  const result=commerce.createReturn(staff,{saleId:sale.id,idempotencyKey:"staff-own-shop-return",reason:"Customer return",items:[{saleItemId:details.items[0].id,quantity:1,condition:"good"}]});
  assert.equal(result.goodItemCount,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,2);
  const otherSale=db.prepare("SELECT id FROM sales WHERE location_id='shop-b'").get();
  assert.throws(()=>commerce.createReturn(staff,{saleId:otherSale.id,items:[{saleItemId:"not-owned",quantity:1}]}),/assigned shop/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns").get().n,1);
  db.close();
});



test("damage loss preserves exact FIFO batch cost when batch unit costs differ", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-damage-exact",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-damage-exact","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('cable','USB Cable','accessory',500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",purchaseNumber:"PO-COST-100",items:[{productId:"cable",quantity:1,unitCostMinor:100,unitSellingPriceMinor:500,gstPercent:0}]});
  commerce.createPurchase(owner,{locationId:"shop-a",purchaseNumber:"PO-COST-101",items:[{productId:"cable",quantity:1,unitCostMinor:101,unitSellingPriceMinor:500,gstPercent:0}]});
  commerce.createDamage(owner,{locationId:"shop-a",productId:"cable",quantity:2,reason:"Mixed FIFO batch damage"});
  const damage=db.prepare("SELECT quantity,unit_cost_minor,total_cost_minor FROM damage_records").get();
  assert.equal(damage.quantity,2);
  assert.equal(damage.unit_cost_minor,101,"legacy per-unit display remains rounded");
  assert.equal(damage.total_cost_minor,201,"exact FIFO cost is retained without average-rounding loss");
  const history=commerce.getOperationalHistory(owner);
  assert.equal(history.damages[0].loss_minor,201);
  const profit=commerce.getProfitSummary(owner);
  assert.equal(profit.damage_loss_minor,201);
  db.close();
});



test("damaged customer return rejects unsafe extended cost without changing stock or return records", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-return-overflow",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-return-overflow","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('case','Phone Case','accessory',500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:2,unitCostMinor:100,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"case",quantity:2,unitPriceMinor:500}]});
  const line=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  // Seed an extreme legacy cost snapshot without weakening production immutability.
  db.exec("DROP TRIGGER completed_sale_items_readonly_update");
  db.prepare("UPDATE sale_items SET unit_cost_minor=? WHERE id=?").run(Number.MAX_SAFE_INTEGER,line.id);
  db.exec(`CREATE TRIGGER completed_sale_items_readonly_update
    BEFORE UPDATE ON sale_items
    WHEN (SELECT status FROM sales WHERE id=OLD.sale_id)='completed'
    BEGIN SELECT RAISE(ABORT,'Completed sale items are read-only'); END;`);
  assert.throws(()=>commerce.createReturn(owner,{
    saleId:sale.saleId,idempotencyKey:"return-damage-overflow",reason:"Overflow regression",
    items:[{saleItemId:line.id,quantity:2,condition:"damaged"}]
  }),/Customer return damage cost exceeds the supported money limit/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_return_items").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,0);
  assert.equal(db.prepare("SELECT SUM(quantity_remaining) AS n FROM batches WHERE product_id='case' AND location_id='shop-a'").get().n,0);
  db.close();
});

test("customer return rejects duplicate invoice lines before returning excess quantity", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-duplicate-return",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-duplicate-return","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,selling_price_minor) VALUES ('case','Phone Case','accessory',500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",items:[{productId:"case",quantity:2,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"case",quantity:1,unitPriceMinor:500}]});
  const line=commerce.getSaleDetails(owner,sale.saleId).items[0];
  assert.throws(()=>commerce.createReturn(owner,{saleId:sale.saleId,items:[
    {saleItemId:line.id,quantity:1,condition:"good"},
    {saleItemId:line.id,quantity:1,condition:"good"}
  ]}),/Each sold invoice line can appear only once/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns").get().n,0);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case' AND location_id='shop-a'").get().quantity,1);
  db.close();
});

test("FIFO sales and partial returns preserve exact cost totals across mixed-cost batch layers", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-exact-fifo-cost",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-exact-fifo-cost","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent,selling_price_minor) VALUES ('p1','Charger','accessory',0,500)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"p1",quantity:1,unitCostMinor:100,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",items:[{productId:"p1",quantity:1,unitCostMinor:101,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"p1",quantity:2,unitPriceMinor:500}]});
  const saleItem=db.prepare("SELECT * FROM sale_items WHERE sale_id=?").get(sale.saleId);
  assert.equal(saleItem.unit_cost_minor,101,"the legacy unit-cost display remains rounded to the nearest paise");
  assert.equal(saleItem.cost_total_minor,201,"the exact extended FIFO cost must be preserved");
  assert.deepEqual(JSON.parse(saleItem.cost_layers_json).map(({quantity,unitCostMinor})=>({quantity,unitCostMinor})),[
    {quantity:1,unitCostMinor:100},
    {quantity:1,unitCostMinor:101}
  ]);

  const firstReturn=commerce.createReturn(owner,{saleId:sale.saleId,reason:"First unit returned",items:[{saleItemId:saleItem.id,quantity:1,condition:"good"}]});
  const firstReturnItem=db.prepare("SELECT cost_total_minor FROM sale_return_items WHERE return_id=?").get(firstReturn.returnId);
  assert.equal(firstReturnItem.cost_total_minor,100);
  assert.deepEqual(db.prepare("SELECT quantity_received,quantity_remaining,unit_cost_minor FROM batches WHERE reference_id=?").get(firstReturn.returnId),{
    quantity_received:1,quantity_remaining:1,unit_cost_minor:100
  });

  const secondReturn=commerce.createReturn(owner,{saleId:sale.saleId,reason:"Second unit returned damaged",items:[{saleItemId:saleItem.id,quantity:1,condition:"damaged"}]});
  const secondReturnItem=db.prepare("SELECT cost_total_minor FROM sale_return_items WHERE return_id=?").get(secondReturn.returnId);
  assert.equal(secondReturnItem.cost_total_minor,101);
  const damage=db.prepare("SELECT total_cost_minor FROM damage_records WHERE sale_return_id=?").get(secondReturn.returnId);
  assert.equal(damage.total_cost_minor,101);

  const profit=commerce.getProfitSummary(owner);
  assert.equal(profit.verified_cogs_minor,201);
  assert.equal(profit.returned_cost_credit_minor,201);
  assert.equal(profit.net_cogs_minor,0);
  assert.equal(profit.gross_profit_minor,0);
  assert.equal(profit.damage_loss_minor,101);
  const history=commerce.getOperationalHistory(owner);
  assert.equal(history.customerReturns.reduce((sum,row)=>sum+row.cost_credit_minor,0),201);
  const daily=commerce.getDashboardSummary(owner).dailyProfit[0];
  assert.equal(daily.net_cogs_minor,0);
  assert.equal(daily.damage_loss_minor,101);
  assert.equal(daily.profit_minor,0);
  db.close();
});

test("full accessory stock lifecycle reconciles balances, batch layers and location valuations", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner-reconcile",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-reconcile","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('godown','Main Godown','godown'),('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('cable','USB Cable','accessory',999,1999)").run();
  const commerce=createCommerceService(db,auth);
  const ledger=createSupplierLedgerService(db,auth);
  const purchase=commerce.createPurchase(owner,{
    locationId:"godown",supplierName:"Supplier",purchaseNumber:"PO-FULL-RECONCILE",
    items:[{productId:"cable",quantity:10,unitCostMinor:200,unitSellingPriceMinor:500,gstPercent:0}]
  });
  const purchaseItem=db.prepare("SELECT id FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
  const transfer=inventory.createTransfer(owner,{fromLocationId:"godown",toLocationId:"shop-a",items:[{productId:"cable",quantity:4}]});
  inventory.dispatchTransfer(owner,transfer.transferId);
  const transferItem=db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(transfer.transferId);
  inventory.receiveTransfer(owner,transfer.transferId,[{itemId:transferItem.id,quantity:4}]);
  const sale=commerce.createSale(owner,{locationId:"shop-a",items:[{productId:"cable",quantity:2,unitPriceMinor:500,gstPercent:0}]});
  const saleDetails=commerce.getSaleDetails(owner,sale.saleId);
  const customerReturn=commerce.createReturn(owner,{saleId:sale.saleId,reason:"Good customer return",items:[{saleItemId:saleDetails.items[0].id,quantity:1}]});
  const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"cable",quantity:1,reason:"Handling damage"});
  const replacement=commerce.createReplacement(owner,{damageRecordId:damage.damageId,quantity:1,unitCostMinor:0,companyName:"Warranty Replacement"});
  const adjustment=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Physical count correction",items:[{productId:"cable",quantityDelta:2,unitCostMinor:250}]});
  const stockOut=inventory.createStockOut(owner,{locationId:"shop-a",reason:"Internal use",items:[{productId:"cable",quantity:1}]});
  const purchaseReturn=ledger.createPurchaseReturn(owner,{
    purchaseId:purchase.purchaseId,returnNumber:"PR-FULL-RECONCILE",reason:"Supplier return",
    items:[{purchaseItemId:purchaseItem.id,quantity:1}]
  });

  const locations=["godown","shop-a","shop-b"];
  for(const locationId of locations){
    const balance=db.prepare("SELECT COALESCE(quantity,0) AS quantity FROM inventory_balances WHERE product_id='cable' AND location_id=?").get(locationId)?.quantity||0;
    const batches=db.prepare("SELECT COALESCE(SUM(quantity_remaining),0) AS quantity,COALESCE(SUM(quantity_remaining*unit_cost_minor),0) AS purchase_value,COALESCE(SUM(quantity_remaining*unit_selling_price_minor),0) AS selling_value FROM batches WHERE product_id='cable' AND location_id=?").get(locationId);
    assert.equal(balance,batches.quantity,"inventory balance must equal remaining batch quantity at "+locationId);
    const overview=commerce.getInventoryOverview(owner).find(row=>row.location_id===locationId&&row.id==="cable");
    assert.equal(overview.quantity,balance,"inventory overview must match the balance at "+locationId);
    assert.equal(overview.purchase_value_minor,batches.purchase_value,"purchase valuation must match remaining batch layers at "+locationId);
    assert.equal(overview.selling_value_minor,batches.selling_value,"selling valuation must match remaining batch layers at "+locationId);
    const movementNet=db.prepare("SELECT COALESCE(SUM(CASE WHEN to_location_id=? THEN quantity WHEN from_location_id=? THEN -quantity ELSE 0 END),0) AS quantity FROM stock_movements WHERE product_id=? AND (from_location_id=? OR to_location_id=?)")
      .get(locationId,locationId,"cable",locationId,locationId).quantity;
    assert.equal(movementNet,balance,"movement history net quantity must match location balance at "+locationId);
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='purchase' AND reference_id=?").get(purchase.purchaseId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='transfer' AND reference_id=?").get(transfer.transferId).n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale' AND reference_id=?").get(sale.saleId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='sale_return' AND reference_id=?").get(customerReturn.returnId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='damage' AND reference_id=?").get(damage.damageId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='replacement' AND reference_id=?").get(replacement.replacementId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='stock_adjustment' AND reference_id=?").get(adjustment.adjustmentId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='stock_out' AND reference_id=?").get(stockOut.stockOutId).n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE reference_type='purchase_return' AND reference_id=?").get(purchaseReturn.returnId).n,1);
  const auditCounts=[
    ["purchase_received","purchase",purchase.purchaseId],["sale_completed","sale",sale.saleId],
    ["customer_return_received","sale_return",customerReturn.returnId],["stock_damaged","damage",damage.damageId],
    ["replacement_received","replacement",replacement.replacementId],["stock_adjustment_recorded","stock_adjustment",adjustment.adjustmentId],["stock_out_recorded","stock_out",stockOut.stockOutId],
    ["purchase_return_recorded","purchase_return",purchaseReturn.returnId]
  ];
  for(const [action,entityType,entityId] of auditCounts){
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action=? AND entity_type=? AND entity_id=?").get(action,entityType,entityId).n,1,action+" audit entry must exist exactly once");
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action IN ('transfer_dispatch','transfer_receive') AND details_json LIKE ?").get("%"+transfer.transferId+"%").n,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable' AND location_id='godown'").get().quantity,5);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable' AND location_id='shop-a'").get().quantity,4);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM inventory_balances WHERE product_id='cable' AND location_id='shop-b'").get().n,0);
  db.close();
});


test("staff reassignment, password reset and deactivation revoke old sessions and preserve shop isolation", async () => {
  const {db,auth,inventory}=fixture();
  await auth.setupFirstOwner({username:"owner-access",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=await loginStaff(auth,"owner-access","Correct-Horse-42!");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','USB Cable','accessory')").run();
  inventory.adjustStock(owner,{productId:"p1",toLocationId:"shop-a",quantity:2,movementType:"opening"});
  inventory.adjustStock(owner,{productId:"p1",toLocationId:"shop-b",quantity:5,movementType:"opening"});
  await auth.createStaff(owner,{username:"staff-access",displayName:"Shop Staff",password:"Temporary-Staff-42!",locationId:"shop-a"});
  const firstToken=await loginStaff(auth,"staff-access","Temporary-Staff-42!");
  const firstPassword="Temporary-Staff-42!-Changed!";
  const commerce=createCommerceService(db,auth);
  assert.deepEqual([...new Set(commerce.getInventoryOverview(firstToken).map(row=>row.location_id))],["shop-a"]);

  auth.assignStaffToShop(owner,db.prepare("SELECT id FROM users WHERE username='staff-access'").get().id,"shop-b");
  assert.throws(()=>auth.requireSession(firstToken),/Session expired/);
  const reassigned=await auth.login({username:"staff-access",password:firstPassword});
  assert.deepEqual([...new Set(commerce.getInventoryOverview(reassigned.token).map(row=>row.location_id))],["shop-b"]);
  assert.equal(commerce.getInventoryOverview(reassigned.token).find(row=>row.id==="p1").quantity,5);

  await auth.resetStaffPassword(owner,reassigned.user.id,"Temporary-Reset-42!");
  assert.throws(()=>auth.requireSession(reassigned.token),/Session expired/);
  const reset=await auth.login({username:"staff-access",password:"Temporary-Reset-42!"});
  assert.equal(reset.user.mustChangePassword,true);
  await auth.changePassword(reset.token,"Temporary-Reset-42!","Permanent-Staff-43!");
  const afterReset=await auth.login({username:"staff-access",password:"Permanent-Staff-43!"});
  assert.deepEqual([...new Set(commerce.getInventoryOverview(afterReset.token).map(row=>row.location_id))],["shop-b"]);

  auth.deactivateStaff(owner,afterReset.user.id);
  assert.throws(()=>auth.requireSession(afterReset.token),/Session expired|inactive/);
  await assert.rejects(auth.login({username:"staff-access",password:"Permanent-Staff-43!"}),/Username or password is incorrect/);
  db.close();
});


test("owner Dashboard keeps Main Godown inventory and sales scoped to the selected godown",()=>{
  const renderer=fs.readFileSync(path.join(__dirname,"../renderer/app-ui.js"),"utf8");
  assert.match(renderer,/const locationId=selected\?\.id\|\|null;/);
  assert.match(renderer,/Main Godown view: only "\+activeLocation\+" stock is displayed\./);
  assert.doesNotMatch(renderer,/const locationId=isGodownView\(\)\?null/);
});


test("GST invoices preserve mixed-rate line rounding and inter-state tax snapshots after proportional discount", async () => {
  const {db,auth}=fixture();
  await auth.setupFirstOwner({username:"owner-mixed-gst",displayName:"Owner",password:"Correct-Horse-42!"});
  const owner=(await auth.login({username:"owner-mixed-gst",password:"Correct-Horse-42!"})).token;
  db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES ('shop-mixed-gst','Mixed GST Shop','shop','08ABCDE1234F1Z5')").run();
  const commerce=createCommerceService(db,auth);
  const exclusive=commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-mixed-gst",
    product:{name:"18% Exclusive Item",productType:"accessory",saleTaxType:"exclusive",hsnCode:"8517",purchasePriceMinor:5000,sellingPriceMinor:10000,gstPercent:18},
    openingStock:{quantity:2}
  });
  const inclusive=commerce.createProductWithOpeningStock(owner,{
    locationId:"shop-mixed-gst",
    product:{name:"5% Inclusive Item",productType:"accessory",saleTaxType:"inclusive",purchasePriceMinor:5000,sellingPriceMinor:10500,gstPercent:5},
    openingStock:{quantity:2}
  });
  const sale=commerce.createSale(owner,{
    locationId:"shop-mixed-gst",
    invoiceType:"gst",
    customerStateCode:"09",
    discountMinor:1000,
    items:[
      {productId:exclusive.product.id,quantity:1,unitPriceMinor:10000},
      {productId:inclusive.product.id,quantity:1,unitPriceMinor:10500}
    ]
  });
  assert.equal(sale.subtotalMinor,20500);
  assert.equal(sale.discountMinor,1000);
  assert.equal(sale.taxMinor,2188);
  assert.equal(sale.totalMinor,21212);
  db.prepare("UPDATE products SET hsn_code='9999',name='Renamed after sale' WHERE id=?").run(exclusive.product.id);
  const detail=commerce.getSaleDetails(owner,sale.saleId);
  assert.equal(detail.items[0].hsn_snapshot,"8517");
  assert.equal(detail.items[0].product_name,"18% Exclusive Item");
  assert.equal(detail.sale.seller_state_code,"08");
  assert.equal(detail.sale.customer_state_code,"09");
  assert.equal(detail.sale.taxable_total_minor,19024);
  assert.deepEqual(detail.items.map(item=>item.taxable_line_minor),[9512,9512]);
  assert.deepEqual(detail.items.map(item=>item.line_total_minor),[11224,9988]);
  db.close();
});

test("supplier bill date is validated, persisted and returned by purchase history", async () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-purchase-bill-date-"));
  const opened=openDatabase(folder);
  try {
    const db=opened.db;
    const auth=createAuthService(db);
    await auth.setupFirstOwner({username:"bill-date-owner",displayName:"Owner",password:"Bill-Date-Password-43!"});
    const owner=(await auth.login({username:"bill-date-owner",password:"Bill-Date-Password-43!"})).token;
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('bill-date-shop','Bill Date Shop','shop')").run();
    db.prepare("INSERT INTO products(id,name,product_type) VALUES ('bill-date-product','Bill Date Product','accessory')").run();
    const commerce=createCommerceService(db,auth);
    const result=commerce.createPurchase(owner,{locationId:"bill-date-shop",supplierName:"Bill Date Supplier",supplierBillDate:"2026-12-28",items:[{productId:"bill-date-product",quantity:2,unitCostMinor:12500,unitSellingPriceMinor:18000,gstPercent:18}]});
    const history=commerce.getPurchaseHistory(owner);
    assert.equal(history[0].supplier_bill_date,"2026-12-28");
    assert.equal(commerce.getPurchaseDetails(owner,result.purchaseId).purchase.supplier_bill_date,"2026-12-28");
    assert.throws(()=>commerce.createPurchase(owner,{locationId:"bill-date-shop",supplierName:"Bill Date Supplier",supplierBillDate:"2026-02-30",items:[{productId:"bill-date-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:200,gstPercent:0}]}),/valid YYYY-MM-DD/);
  } finally {
    opened.close();
    fs.rmSync(folder,{recursive:true,force:true});
  }
});
