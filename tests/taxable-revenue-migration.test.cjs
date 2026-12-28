const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {openDatabase}=require("../electron/database/database.cjs");

test("migration 024 backfills taxable revenue from legacy inclusive GST snapshots",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-taxable-revenue-"));
 let opened=openDatabase(dir),db=opened.db;
 try{
  db.exec("ALTER TABLE sale_return_items DROP COLUMN cost_total_minor; ALTER TABLE sale_items DROP COLUMN product_name_snapshot; ALTER TABLE sale_items DROP COLUMN cost_layers_json; ALTER TABLE sale_items DROP COLUMN cost_total_minor; ALTER TABLE sales DROP COLUMN taxable_total_minor; ALTER TABLE sale_items DROP COLUMN taxable_line_minor; DROP INDEX idx_damage_records_idempotency; ALTER TABLE damage_records DROP COLUMN request_fingerprint; ALTER TABLE damage_records DROP COLUMN idempotency_key; ALTER TABLE damage_records DROP COLUMN total_cost_minor; DROP TABLE lan_request_receipts; DROP TABLE paired_devices; DROP TABLE device_pairing_codes; DROP TABLE login_attempts; DROP INDEX idx_purchases_supplier_id; ALTER TABLE purchases DROP COLUMN supplier_id; DROP TABLE catalog_categories; ALTER TABLE purchase_return_items DROP COLUMN tax_minor; ALTER TABLE products DROP COLUMN icon; ALTER TABLE products DROP COLUMN hsn_code; ALTER TABLE sale_items DROP COLUMN hsn_snapshot; ALTER TABLE products DROP COLUMN sale_tax_type; ALTER TABLE sale_items DROP COLUMN price_includes_gst; ALTER TABLE sales DROP COLUMN request_fingerprint; DROP TABLE customer_account_entries; ALTER TABLE sales DROP COLUMN customer_id; DROP INDEX IF EXISTS idx_batches_source_purchase; DROP INDEX IF EXISTS idx_batches_source_batch; ALTER TABLE batches DROP COLUMN source_batch_id; ALTER TABLE batches DROP COLUMN source_purchase_id; ALTER TABLE batches DROP COLUMN source_supplier_name; ALTER TABLE batches DROP COLUMN source_batch_number; ALTER TABLE batches DROP COLUMN source_received_at; ALTER TABLE damage_records DROP COLUMN source_layers_json; ALTER TABLE purchases DROP COLUMN supplier_bill_date; DELETE FROM schema_migrations WHERE version>=24; PRAGMA user_version=23;");
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type) VALUES ('p1','Accessory','accessory')").run();
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,status,legacy_source_id,legacy_metadata_json,invoice_type) VALUES ('sale-inclusive','GST-IN-1','shop-1',11800,0,1800,11800,'draft','legacy-sale-inclusive',?,'gst')")
    .run(JSON.stringify({source:{taxableTotal:100,invoiceType:"gst"}}));
  db.prepare("INSERT INTO sale_items(id,sale_id,product_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor,legacy_source_id,legacy_metadata_json) VALUES ('item-inclusive','sale-inclusive','p1',1,11800,0,18,11800,'legacy-sale-inclusive:0',?)")
    .run(JSON.stringify({source:{taxType:"inclusive"}}));
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,status,invoice_type) VALUES ('sale-exclusive','GST-EX-1','shop-1',10000,1000,1620,10620,'draft','gst')").run();
  db.prepare("INSERT INTO sale_items(id,sale_id,product_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor) VALUES ('item-exclusive','sale-exclusive','p1',1,10000,0,18,10620)").run();
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,status,legacy_metadata_json,invoice_type) VALUES ('sale-bad-json','GST-BAD-JSON','shop-1',10000,1000,1620,10620,'draft','not-json','gst')").run();
  db.prepare("INSERT INTO sale_items(id,sale_id,product_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor,legacy_metadata_json) VALUES ('item-bad-json','sale-bad-json','p1',1,10000,0,18,10620,'not-json')").run();
  db.prepare("INSERT INTO sales(id,invoice_number,location_id,subtotal_minor,discount_minor,tax_minor,total_minor,status,legacy_metadata_json,invoice_type) VALUES ('sale-nongst-inclusive','NON-GST-IN','shop-1',11800,0,0,11800,'draft',?,'non_gst')").run(JSON.stringify({invoiceType:"non-gst",source:{invoiceType:"non-gst"}}));
  db.prepare("INSERT INTO sale_items(id,sale_id,product_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor,legacy_metadata_json) VALUES ('item-nongst-inclusive','sale-nongst-inclusive','p1',1,11800,0,18,11800,?)").run(JSON.stringify({source:{taxType:"inclusive"}}));
  db.prepare("UPDATE sales SET status='completed' WHERE id IN ('sale-inclusive','sale-exclusive','sale-bad-json','sale-nongst-inclusive')").run();
 }finally{opened.close();}
 opened=openDatabase(dir);db=opened.db;
 try{
  assert.equal(opened.schemaVersion,43);
  const inclusive=db.prepare("SELECT taxable_total_minor FROM sales WHERE id='sale-inclusive'").get();
  const inclusiveItem=db.prepare("SELECT taxable_line_minor,cost_total_minor,cost_layers_json FROM sale_items WHERE id='item-inclusive'").get();
  const exclusive=db.prepare("SELECT taxable_total_minor FROM sales WHERE id='sale-exclusive'").get();
  const exclusiveItem=db.prepare("SELECT taxable_line_minor FROM sale_items WHERE id='item-exclusive'").get();
  const malformed=db.prepare("SELECT taxable_total_minor FROM sales WHERE id='sale-bad-json'").get();
  const malformedItem=db.prepare("SELECT taxable_line_minor FROM sale_items WHERE id='item-bad-json'").get();
  const nonGst=db.prepare("SELECT taxable_total_minor FROM sales WHERE id='sale-nongst-inclusive'").get();
  const nonGstItem=db.prepare("SELECT taxable_line_minor FROM sale_items WHERE id='item-nongst-inclusive'").get();
  assert.equal(inclusive.taxable_total_minor,10000);
  assert.equal(inclusiveItem.taxable_line_minor,10000);
  assert.equal(inclusiveItem.cost_total_minor,null,"pre-v36 sale rows retain the explicit legacy cost fallback");
  assert.equal(inclusiveItem.cost_layers_json,null);
  assert.equal(exclusive.taxable_total_minor,9000);
  assert.equal(exclusiveItem.taxable_line_minor,9000);
  assert.equal(malformed.taxable_total_minor,9000);
  assert.equal(malformedItem.taxable_line_minor,9000);
  assert.equal(nonGst.taxable_total_minor,11800);
  assert.equal(nonGstItem.taxable_line_minor,11800);
  assert.throws(()=>db.prepare("UPDATE sales SET taxable_total_minor=1 WHERE id='sale-inclusive'").run(),/Completed sales are read-only/);
  assert.throws(()=>db.prepare("UPDATE sale_items SET taxable_line_minor=1 WHERE id='item-inclusive'").run(),/Completed sale items are read-only/);
 }finally{opened.close();fs.rmSync(dir,{recursive:true,force:true});}
});
