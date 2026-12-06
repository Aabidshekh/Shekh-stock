const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../database/database.cjs");
const { parseDelimitedText } = require("./external-import.cjs");
const { createExternalImportService } = require("./external-import-service.cjs");

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"shekh-external-import-"));
  const database = openDatabase(dir);
  const db = database.db;
  const user = { id:"owner-test", role:"owner" };
  db.prepare("INSERT INTO users(id,username,display_name,password_hash,role) VALUES (?,?,?,?,?)")
    .run(user.id,"owner-test","Owner","test-hash","owner");
  const service = createExternalImportService(db);
  t.after(() => { database.close(); fs.rmSync(dir,{recursive:true,force:true}); });
  return { db,user,service };
}

test("imports products with prices stored in paise and makes identical retries idempotent", t => {
  const {db,user,service}=fixture(t);
  const parsed=parseDelimitedText("Product Name,Item Code,Barcode,Purchase Rate,MRP,GST,Category\nUSB Cable,C-1,89001,35.50,60,18,Cables");
  const input={parsed,profile:"products",defaults:{productType:"accessory"},fileName:"products.csv"};
  const first=service.import(user,input);
  const second=service.import(user,{...input,duplicateMode:"skip"});
  assert.equal(first.imported,1);
  assert.equal(second.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products").get().n,1);
  const product=db.prepare("SELECT purchase_price_minor,selling_price_minor,gst_percent FROM products").get();
  assert.equal(product.purchase_price_minor,3550);
  assert.equal(product.selling_price_minor,6000);
  assert.equal(product.gst_percent,18);
});

test("imports customers and suppliers into separate master directories", t => {
  const {db,user,service}=fixture(t);
  const suppliers=parseDelimitedText("Supplier Name,Mobile,GST No\nVendor A,9876543210,22AAAAA0000A1Z5");
  const customers=parseDelimitedText("Customer Name,Mobile,Address\nBuyer A,9876543211,Jaipur");
  assert.equal(service.import(user,{parsed:suppliers,profile:"suppliers"}).imported,1);
  assert.equal(service.import(user,{parsed:customers,profile:"customers"}).imported,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM suppliers").get().n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customers").get().n,1);
});

test("opening stock creates batches, balances, purchase ledger and supports multiple locations", t => {
  const {db,user,service}=fixture(t);
  const product=service.import(user,{profile:"products",defaults:{productType:"accessory"},parsed:parseDelimitedText("Name,Barcode,Purchase Price,Selling Price\nUSB Cable,89001,35,60")});
  assert.equal(product.imported,1);
  db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)").run("shop-1","Shop 1","shop");
  db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)").run("godown-1","Godown","godown");
  const stock=parseDelimitedText("Barcode,Location,Qty,Purchase Price,Selling Price\n89001,Shop 1,10,35,60\n89001,Godown,20,34,59");
  const result=service.import(user,{parsed:stock,profile:"opening_stock",fileName:"opening.csv"});
  assert.equal(result.imported,2);
  assert.equal(result.purchases.length,2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE location_id='shop-1'").get().quantity,10);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE location_id='godown-1'").get().quantity,20);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches").get().n,2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE movement_type='purchase'").get().n,2);
});

test("mobile opening stock requires a unique 15-digit IMEI per phone", t => {
  const {db,user,service}=fixture(t);
  service.import(user,{profile:"products",parsed:parseDelimitedText("Name,Barcode,Type\nPhone A,PHONE-1,mobile")});
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();
  const parsed=parseDelimitedText("Barcode,Location,Qty,IMEI\nPHONE-1,Shop 1,1,123456789012345");
  const result=service.import(user,{parsed,profile:"opening_stock"});
  assert.equal(result.imported,1);
  assert.equal(db.prepare("SELECT imei,status FROM devices").get().status,"in_stock");
  const repeated=service.import(user,{parsed,profile:"opening_stock"});
  assert.equal(repeated.replayed,true);
  const remapped=parseDelimitedText("Product Barcode,Location Name,Quantity,IMEI Number\nPHONE-1,Shop 1,1,123456789012345");
  const sameDataDifferentHeaders=service.import(user,{parsed:remapped,profile:"opening_stock"});
  assert.equal(sameDataDifferentHeaders.replayed,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices").get().n,1);
});

test("existing records are never overwritten and require an explicit skip choice", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO products(id,sku,name,product_type) VALUES ('existing','SKU-1','Existing Cable','accessory')").run();
  const parsed=parseDelimitedText("Name,SKU\nCable,SKU-1");
  assert.throws(()=>service.import(user,{parsed,profile:"products",defaults:{productType:"accessory"}}),/existing record\(s\) conflict/);
  const skipped=service.import(user,{parsed,profile:"products",defaults:{productType:"accessory"},duplicateMode:"skip"});
  assert.equal(skipped.imported,0);
  assert.equal(skipped.skipped,1);
  assert.equal(db.prepare("SELECT name FROM products WHERE id='existing'").get().name,"Existing Cable");
});

test("rejects non-owner imports and malformed previews without writing", t => {
  const {db,service}=fixture(t);
  const parsed=parseDelimitedText("Name\nCable");
  assert.throws(()=>service.import({id:"staff",role:"staff"},{parsed,profile:"products"}),/Only the owner/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products").get().n,0);
  assert.throws(()=>service.import({id:"owner-test",role:"owner"},{parsed:{...parsed,issues:[{line:2,message:"broken row"}]},profile:"products"}),/Import is blocked/);
});


test("import commit reruns database-aware preflight and blocks unresolved references", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();
  const parsed=parseDelimitedText("Barcode,Location,Qty\nMISSING,Shop 1,5");
  assert.throws(()=>service.import(user,{parsed,profile:"opening_stock"}),/Product does not match exactly one active product/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM external_import_runs").get().n,0);
});

test("imports shop and godown GSTIN values without losing location type", t => {
  const {db,user,service}=fixture(t);
  const parsed=parseDelimitedText("Shop Name,Location Type,GST No\nMain Shop,shop,08AAAAA0000A1Z5");
  const result=service.import(user,{parsed,profile:"locations"});
  assert.equal(result.imported,1);
  const location=db.prepare("SELECT name,type,gstin FROM locations").get();
  assert.equal(location.name,"Main Shop");
  assert.equal(location.type,"shop");
  assert.equal(location.gstin,"08AAAAA0000A1Z5");
});

test("database-aware preview catches missing products and locations before backup", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO products(id,barcode,name,product_type) VALUES ('p1','B-1','Cable','accessory')").run();
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();
  const parsed=parseDelimitedText("Barcode,Location,Qty\nMISSING,Shop 1,5");
  const preview=service.preview(user,{parsed,profile:"opening_stock"});
  assert.equal(preview.ready,false);
  assert.equal(preview.referenceErrors.length,1);
  assert.match(preview.referenceErrors[0].message,/Product does not match/);
});

test("database-aware preview reports existing master records without overwriting them", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO products(id,sku,name,product_type) VALUES ('p1','SKU-1','Existing Cable','accessory')").run();
  const parsed=parseDelimitedText("Name,SKU\nCable,SKU-1");
  const preview=service.preview(user,{parsed,profile:"products",defaults:{productType:"accessory"}});
  assert.equal(preview.ready,true);
  assert.equal(preview.existingConflicts.length,1);
  assert.equal(preview.counts.existingConflicts,1);
});


test("opening-stock preview requires every supplied product identifier to resolve to the same product", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO products(id,sku,barcode,name,product_type) VALUES ('p1','SKU-1','BAR-1','Cable One','accessory')").run();
  db.prepare("INSERT INTO products(id,sku,barcode,name,product_type) VALUES ('p2','SKU-2','BAR-2','Cable Two','accessory')").run();
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();

  const missingIdentifier=parseDelimitedText("Barcode,SKU,Location,Qty\\nBAR-1,DOES-NOT-EXIST,Shop 1,2");
  const missing=service.preview(user,{parsed:missingIdentifier,profile:"opening_stock"});
  assert.equal(missing.ready,false);
  assert.ok(missing.referenceErrors.some(row=>row.message.includes("Provided product sku does not match")));

  const conflictingIdentifiers=parseDelimitedText("Barcode,SKU,Location,Qty\\nBAR-1,SKU-2,Shop 1,2");
  const conflict=service.preview(user,{parsed:conflictingIdentifiers,profile:"opening_stock"});
  assert.equal(conflict.ready,false);
  assert.ok(conflict.referenceErrors.some(row=>row.message.includes("do not all match the same active product")));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchases").get().n,0);
});

test("opening-stock preview blocks ambiguous active location names", t => {
  const {db,user,service}=fixture(t);
  db.prepare("INSERT INTO products(id,barcode,name,product_type) VALUES ('p1','BAR-1','Cable','accessory')").run();
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-2',' shop 1 ','shop')").run();
  const parsed=parseDelimitedText("Barcode,Location,Qty\\nBAR-1,SHOP 1,2");
  const preview=service.preview(user,{parsed,profile:"opening_stock"});
  assert.equal(preview.ready,false);
  assert.ok(preview.referenceErrors.some(row=>row.message.includes("Location name is ambiguous")));
});
