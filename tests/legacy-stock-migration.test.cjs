const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {openDatabase}=require("../electron/database/database.cjs");
const {migrateLegacyCatalog}=require("../electron/import/migrate-legacy-catalog.cjs");
const {planLegacyStockImport,migrateLegacyStock,reconcileLegacyStock}=require("../electron/import/migrate-legacy-stock.cjs");
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-stock-stage-"));const opened=openDatabase(dir);return {db:opened.db,close:()=>{opened.close();fs.rmSync(dir,{recursive:true,force:true})}}}
function sample(){return {locations:["Shop 1","Main Godown"],locationTypes:{"Shop 1":"shop","Main Godown":"godown"},products:[{id:"phone-1",type:"mobile",name:"Phone",purchasePrice:10000,salePrice:12000,createdLocation:"Shop 1",catalogLocations:["Shop 1"]},{id:"case-1",type:"accessory",name:"Case",purchasePrice:100,salePrice:200,createdLocation:"Shop 1",catalogLocations:["Shop 1","Main Godown"]}],devices:[{id:"device-1",imei:"123456789012345",productId:"phone-1",location:"Shop 1"}],accessories:[{productId:"case-1",location:"Shop 1",qty:3}],batches:[],sales:[],purchases:[],returns:[],damages:[],transfers:[],stockOuts:[],adjustments:[],suppliers:[],supplierPayments:[],purchaseReturns:[]}}
test("legacy stock staging creates balances, IMEIs, opening layers and is idempotent",()=>{
 const {db,close}=fixture(),data=sample();migrateLegacyCatalog(db,data);
 assert.equal(planLegacyStockImport(db,data).ready,true);
 const result=migrateLegacyStock(db,data);assert.equal(result.success,true);assert.equal(result.counts.onHandUnits,4);assert.equal(result.counts.generatedOpeningBatches,2);
 assert.equal(reconcileLegacyStock(db,data).ready,true);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone-1'").get().quantity,1);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-1'").get().quantity,3);
 assert.equal(db.prepare("SELECT status FROM devices WHERE imei='123456789012345'").get().status,"in_stock");
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE movement_type='opening' AND reference_type='legacy_import'").get().n,2);
 assert.equal(migrateLegacyStock(db,data).replayed,true);assert.equal(planLegacyStockImport(db,data).replayed,true);assert.equal(planLegacyStockImport(db,data).ready,true);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices").get().n,1);
 db.prepare("UPDATE inventory_balances SET quantity=2 WHERE product_id='phone-1'").run();
 assert.equal(reconcileLegacyStock(db,data).ready,false);close();
});
test("legacy batch layers and explicit IMEI batch links are preserved",()=>{
 const {db,close}=fixture(),data=sample();data.batches=[{id:"batch-phone",productId:"phone-1",location:"Shop 1",qty:1,unitCost:9000,costVerified:true}];data.devices[0].batchId="batch-phone";
 migrateLegacyCatalog(db,data);const result=migrateLegacyStock(db,data);assert.equal(result.counts.legacyBatches,1);
 assert.equal(db.prepare("SELECT batch_id FROM devices WHERE imei='123456789012345'").get().batch_id,"batch-phone");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone-1'").get().quantity,1);
 assert.equal(db.prepare("SELECT unit_selling_price_minor FROM batches WHERE id='batch-phone'").get().unit_selling_price_minor,1200000);close();
});
test("legacy stock migration refuses mismatched batches and leaves balances untouched",()=>{
 const {db,close}=fixture(),data=sample();data.batches=[{id:"batch-case",productId:"case-1",location:"Shop 1",qty:2,unitCost:100,sellingPrice:200}];migrateLegacyCatalog(db,data);
 assert.equal(planLegacyStockImport(db,data).ready,false);assert.throws(()=>migrateLegacyStock(db,data),/blocked/);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM inventory_balances").get().n,0);close();
});

test("legacy transaction staging imports immutable sale and purchase history without changing stock",()=>{
 const {db,close}=fixture(),data=sample();
 data.purchases=[{id:"purchase-old-1",productId:"case-1",location:"Shop 1",supplier:"Supplier A",qty:2,unitPrice:100,reference:"BILL-1",at:"2026-01-02T10:00:00.000Z"}];
 data.sales=[{id:"sale-old-1",invoiceNo:"INV-OLD-1",location:"Shop 1",customer:"Customer A",phone:"9999999999",subtotal:200,discount:0,gstAmount:0,total:200,at:"2026-01-03T10:00:00.000Z",items:[{productId:"case-1",qty:1,unitPrice:200,amount:200,gstRate:0}]}];
 data.returns=[{id:"return-old-1",type:"customer",productId:"case-1",location:"Shop 1",saleId:"sale-old-1",saleItemIndex:0,qty:1,condition:"good"}];
 data.damages=[{id:"damage-old-1",productId:"case-1",location:"Shop 1",qty:1,reason:"Broken",at:"2026-01-04T10:00:00.000Z"}];
 data.transfers=[{id:"transfer-old-1",productId:"case-1",from:"Shop 1",to:"Main Godown",qty:1,at:"2026-01-05T10:00:00.000Z"}];
 data.stockOuts=[{id:"out-old-1",productId:"case-1",location:"Shop 1",qty:1,method:"manual",at:"2026-01-06T10:00:00.000Z"}];
 data.adjustments=[{id:"adjust-old-1",productId:"case-1",location:"Shop 1",before:3,after:2,reason:"Correction",at:"2026-01-07T10:00:00.000Z"}];
 data.purchaseReturns=[{id:"pr-old-1",purchaseId:"purchase-old-1",productId:"case-1",location:"Shop 1",supplierId:"supplier-1",supplier:"Supplier A",qty:1,unitCost:100,at:"2026-01-08T10:00:00.000Z"}];
 data.suppliers=[{id:"supplier-1",name:"Supplier A"}];
 data.supplierPayments=[{id:"payment-old-1",supplierId:"supplier-1",supplier:"Supplier A",amount:50,mode:"cash",at:"2026-01-04T10:00:00.000Z"}];
 migrateLegacyCatalog(db,data);migrateLegacyStock(db,data);
 const {planLegacyTransactionImport,migrateLegacyTransactions,reconcileLegacyTransactions}=require("../electron/import/migrate-legacy-transactions.cjs");
 assert.equal(planLegacyTransactionImport(db,data).ready,true);
 const before=db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-1'").get().quantity;
 const result=migrateLegacyTransactions(db,data);assert.equal(result.success,true);assert.equal(result.stockChanged,false);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-1'").get().quantity,before);
 assert.equal(db.prepare("SELECT status FROM sales WHERE invoice_number='INV-OLD-1'").get().status,"completed");
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_items WHERE legacy_source_id IS NOT NULL").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_items WHERE legacy_source_id IS NOT NULL").get().n,1);
 assert.equal(db.prepare("SELECT amount_minor FROM supplier_payments WHERE legacy_source_id='payment-old-1'").get().amount_minor,5000);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_returns WHERE legacy_source_id='return-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE legacy_source_id='damage-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfers WHERE legacy_source_id='transfer-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs WHERE legacy_source_id='out-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments WHERE legacy_source_id='adjust-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns WHERE legacy_source_id='pr-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_return_items WHERE legacy_source_id='return-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_items WHERE legacy_source_id='transfer-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_out_items WHERE legacy_source_id='out-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustment_items WHERE legacy_source_id='adjust-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_return_items WHERE legacy_source_id='pr-old-1'").get().n,1);
 assert.equal(reconcileLegacyTransactions(db,data).ready,true);
 assert.equal(migrateLegacyTransactions(db,data).replayed,true);
 assert.throws(()=>db.prepare("UPDATE sales SET total_minor=0 WHERE invoice_number='INV-OLD-1'").run(),/read-only/);
 assert.throws(()=>db.prepare("UPDATE purchases SET total_minor=0 WHERE legacy_source_id='purchase-old-1'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE legacy_transaction_records SET payload_json='{}'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE damage_records SET reason='Changed' WHERE legacy_source_id='damage-old-1'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE transfers SET status='cancelled' WHERE legacy_source_id='transfer-old-1'").run(),/immutable/);
 close();
});
