const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {openDatabase}=require("../electron/database/database.cjs");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
const {migrateLegacyCatalog,reconcileLegacyCatalog}=require("../electron/import/migrate-legacy-catalog.cjs");
const {planLegacyStockImport,migrateLegacyStock,reconcileLegacyStock}=require("../electron/import/migrate-legacy-stock.cjs");
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-stock-stage-"));const opened=openDatabase(dir);return {db:opened.db,close:()=>{opened.close();fs.rmSync(dir,{recursive:true,force:true})}}}
function sample(){return {locations:["Shop 1","Main Godown"],locationTypes:{"Shop 1":"shop","Main Godown":"godown"},products:[{id:"phone-1",type:"mobile",name:"Phone",purchasePrice:10000,salePrice:12000,createdLocation:"Shop 1",catalogLocations:["Shop 1"]},{id:"case-1",type:"accessory",name:"Case",purchasePrice:100,salePrice:200,createdLocation:"Shop 1",catalogLocations:["Shop 1","Main Godown"]}],devices:[{id:"device-1",imei:"123456789012345",productId:"phone-1",location:"Shop 1"}],accessories:[{productId:"case-1",location:"Shop 1",qty:3}],batches:[],sales:[],purchases:[],returns:[],damages:[],transfers:[],stockOuts:[],adjustments:[],suppliers:[],supplierPayments:[],purchaseReturns:[]}}
test("legacy catalog staging reconciliation checks product and location scope values",()=>{
 const {db,close}=fixture(),data=sample();
 data.suppliers=[{id:"supplier-1",name:"Supplier One",phone:"9999999999",address:"Jaipur",note:"Preferred"}];
 migrateLegacyCatalog(db,data);
 const good=reconcileLegacyCatalog(db,data);
 assert.equal(good.ready,true);
 assert.equal(good.rows.length,5);
 db.prepare("UPDATE products SET brand='Changed' WHERE id='case-1'").run();
 const changed=reconcileLegacyCatalog(db,data);
 assert.equal(changed.ready,false);
 assert.match(changed.blockers.join(" "),/product mismatch/);
 db.prepare("UPDATE products SET brand='' WHERE id='case-1'").run();
 db.prepare("DELETE FROM product_location_catalog WHERE product_id='case-1' AND location_id=(SELECT id FROM locations WHERE name='Main Godown')").run();
 const scopeChanged=reconcileLegacyCatalog(db,data);
 assert.equal(scopeChanged.ready,false);
 assert.match(scopeChanged.blockers.join(" "),/scope mismatch/);
 close();
});
test("legacy stock staging creates balances, IMEIs, opening layers and is idempotent",()=>{
 const {db,close}=fixture(),data=sample();migrateLegacyCatalog(db,data);
 assert.equal(planLegacyStockImport(db,data).ready,true);
 const result=migrateLegacyStock(db,data);assert.equal(result.success,true);assert.equal(result.counts.onHandUnits,4);assert.equal(result.counts.generatedOpeningBatches,2);
 const reconciled=reconcileLegacyStock(db,data);assert.equal(reconciled.ready,true);
 const phoneRow=reconciled.rows.find(row=>row.productId==="phone-1");
 const caseRow=reconciled.rows.find(row=>row.productId==="case-1");
 assert.equal(phoneRow.expectedPurchaseValueMinor,1000000);assert.equal(phoneRow.actualPurchaseValueMinor,1000000);
 assert.equal(phoneRow.expectedSellingValueMinor,1200000);assert.equal(phoneRow.actualSellingValueMinor,1200000);
 assert.equal(caseRow.expectedPurchaseValueMinor,30000);assert.equal(caseRow.actualPurchaseValueMinor,30000);
 assert.equal(caseRow.expectedSellingValueMinor,60000);assert.equal(caseRow.actualSellingValueMinor,60000);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone-1'").get().quantity,1);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='case-1'").get().quantity,3);
 assert.equal(db.prepare("SELECT status FROM devices WHERE imei='123456789012345'").get().status,"in_stock");
 const generatedBarcode=db.prepare("SELECT barcode FROM batches WHERE product_id='phone-1'").get().barcode;
 assert.match(generatedBarcode,/^SHB[A-F0-9]{12}$/);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE movement_type='opening' AND reference_type='legacy_import'").get().n,2);
 assert.equal(migrateLegacyStock(db,data).replayed,true);assert.equal(planLegacyStockImport(db,data).replayed,true);assert.equal(planLegacyStockImport(db,data).ready,true);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices").get().n,1);
 db.prepare("UPDATE inventory_balances SET quantity=2 WHERE product_id='phone-1'").run();
 assert.equal(reconcileLegacyStock(db,data).ready,false);close();
});
test("legacy batch layers and explicit IMEI batch links are preserved",()=>{
 const {db,close}=fixture(),data=sample();data.batches=[{id:"batch-phone",productId:"phone-1",location:"Shop 1",qty:1,unitCost:9000,costVerified:true,barcode:"LEGACY-BATCH-001"}];data.devices[0].batchId="batch-phone";
 migrateLegacyCatalog(db,data);const result=migrateLegacyStock(db,data);assert.equal(result.counts.legacyBatches,1);
 assert.equal(db.prepare("SELECT batch_id FROM devices WHERE imei='123456789012345'").get().batch_id,"batch-phone");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone-1'").get().quantity,1);
 assert.equal(db.prepare("SELECT unit_selling_price_minor FROM batches WHERE id='batch-phone'").get().unit_selling_price_minor,1200000);
 assert.equal(db.prepare("SELECT barcode FROM batches WHERE id='batch-phone'").get().barcode,"LEGACY-BATCH-001");
 const check=reconcileLegacyStock(db,data);assert.equal(check.ready,true);
 assert.equal(check.rows.find(row=>row.productId==="phone-1").expectedPurchaseValueMinor,900000);
 db.prepare("UPDATE batches SET unit_cost_minor=800000 WHERE id='batch-phone'").run();
 const changed=reconcileLegacyStock(db,data);assert.equal(changed.ready,false);
 assert.match(changed.blockers.join(" "),/purchase valuation mismatch/);close();
});
test("legacy stock migration refuses mismatched batches and leaves balances untouched",()=>{
 const {db,close}=fixture(),data=sample();data.batches=[{id:"batch-case",productId:"case-1",location:"Shop 1",qty:2,unitCost:100,sellingPrice:200}];migrateLegacyCatalog(db,data);
 assert.equal(planLegacyStockImport(db,data).ready,false);assert.throws(()=>migrateLegacyStock(db,data),/blocked/);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM inventory_balances").get().n,0);close();
});

test("legacy transaction staging imports immutable sale and purchase history without changing stock",()=>{
 const {db,close}=fixture(),data=sample();
 data.purchases=[{id:"purchase-old-1",productId:"case-1",location:"Shop 1",supplier:"Supplier A",qty:2,unitPrice:100,reference:"BILL-1",at:"2026-01-02T10:00:00.000Z"}];
 data.sales=[{id:"sale-old-1",invoiceNo:"INV-OLD-1",location:"Shop 1",customer:"Customer A",phone:"9999999999",subtotal:400,discount:0,gstAmount:0,total:400,at:"2026-01-03T10:00:00.000Z",items:[{productId:"case-1",qty:2,unitPrice:200,amount:400,gstRate:0}]}];
 data.returns=[{id:"return-old-1",type:"customer",productId:"case-1",shop:"Shop 1",saleId:"sale-old-1",saleItemIndex:0,qty:1,condition:"good"},{id:"return-old-2",type:"customer",productId:"case-1",location:"Shop 1",saleId:"sale-old-1",saleItemIndex:0,qty:1,condition:"damaged"}];
 data.damages=[{id:"damage-old-1",productId:"case-1",shop:"Shop 1",qty:1,reason:"Broken",at:"2026-01-04T10:00:00.000Z"}];
 data.transfers=[{id:"transfer-old-1",productId:"case-1",from:"Shop 1",to:"Main Godown",qty:1,at:"2026-01-05T10:00:00.000Z"}];
 data.stockOuts=[{id:"out-old-1",productId:"case-1",shop:"Shop 1",qty:1,method:"manual",at:"2026-01-06T10:00:00.000Z"}];
 data.adjustments=[{id:"adjust-old-1",productId:"case-1",shop:"Shop 1",before:3,after:2,reason:"Correction",at:"2026-01-07T10:00:00.000Z"}];
 data.purchaseReturns=[{id:"pr-old-1",purchaseId:"purchase-old-1",productId:"case-1",godown:"Shop 1",supplierId:"supplier-1",supplier:"Supplier A",qty:1,unitCost:100,at:"2026-01-08T10:00:00.000Z"}];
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
  assert.equal(db.prepare("SELECT item_condition FROM sale_return_items WHERE legacy_source_id='return-old-2'").get().item_condition,"damaged");
  const returnedDamage=db.prepare("SELECT sale_return_id,sale_return_item_id,quantity FROM damage_records WHERE legacy_source_id='customer-return:return-old-2'").get();
  assert.equal(returnedDamage.sale_return_id,db.prepare("SELECT id FROM sale_returns WHERE legacy_source_id='return-old-2'").get().id);
  assert.equal(returnedDamage.quantity,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE legacy_source_id='damage-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfers WHERE legacy_source_id='transfer-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_outs WHERE legacy_source_id='out-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustments WHERE legacy_source_id='adjust-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_returns WHERE legacy_source_id='pr-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_return_items WHERE legacy_source_id='return-old-1'").get().n,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sale_return_items WHERE legacy_source_id IN ('return-old-1','return-old-2')").get().n,2);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_items WHERE legacy_source_id='transfer-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_out_items WHERE legacy_source_id='out-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_adjustment_items WHERE legacy_source_id='adjust-old-1'").get().n,1);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM purchase_return_items WHERE legacy_source_id='pr-old-1'").get().n,1);
 const reconciliation=reconcileLegacyTransactions(db,data);assert.equal(reconciliation.ready,true,reconciliation.blockers.join("\n"));
 // An unrelated imported payment must not contaminate this snapshot's reconciliation.
 db.prepare("INSERT INTO supplier_payments(id,supplier_name_snapshot,amount_minor,legacy_source_id) VALUES (?,?,?,?)").run("unrelated-payment","Other Supplier",99900,"another-import-payment");
 const gstReconciliation=reconcileLegacyTransactions(db,data);assert.equal(gstReconciliation.ready,true,gstReconciliation.blockers.join("\n"));
 db.exec("DROP TRIGGER completed_sale_items_readonly_update; DROP TRIGGER immutable_legacy_damage_update;");
 db.prepare("UPDATE damage_records SET quantity=2 WHERE legacy_source_id='customer-return:return-old-2'").run();
 const brokenReturnDamage=reconcileLegacyTransactions(db,data);
 assert.equal(brokenReturnDamage.ready,false);
 assert.match(brokenReturnDamage.blockers.join(" "),/damage linkage does not match/);
 db.prepare("UPDATE damage_records SET quantity=1 WHERE legacy_source_id='customer-return:return-old-2'").run();
 db.prepare("UPDATE sale_items SET quantity=3 WHERE legacy_source_id='sale-old-1:0'").run();
 const changedSaleQuantity=reconcileLegacyTransactions(db,data);
 assert.equal(changedSaleQuantity.ready,false);
 assert.match(changedSaleQuantity.blockers.join(" "),/saleQuantity total mismatch/);
 db.prepare("UPDATE sale_items SET quantity=2 WHERE legacy_source_id='sale-old-1:0'").run();
 db.prepare("UPDATE damage_records SET quantity=2 WHERE legacy_source_id='damage-old-1'").run();
 const changedDamageQuantity=reconcileLegacyTransactions(db,data);
 assert.equal(changedDamageQuantity.ready,false);
 assert.match(changedDamageQuantity.blockers.join(" "),/damageQuantity total mismatch/);
 db.prepare("UPDATE damage_records SET quantity=1 WHERE legacy_source_id='damage-old-1'").run();
 db.exec("CREATE TRIGGER completed_sale_items_readonly_update BEFORE UPDATE ON sale_items WHEN (SELECT status FROM sales WHERE id=OLD.sale_id)='completed' BEGIN SELECT RAISE(ABORT,'Completed sale items are read-only'); END; CREATE TRIGGER immutable_legacy_damage_update BEFORE UPDATE ON damage_records WHEN OLD.legacy_source_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'Imported damage history is immutable'); END;");
 assert.equal(reconcileLegacyTransactions(db,data).ready,true);
 assert.equal(migrateLegacyTransactions(db,data).replayed,true);
 assert.throws(()=>db.prepare("UPDATE sales SET total_minor=0 WHERE invoice_number='INV-OLD-1'").run(),/read-only/);
 assert.throws(()=>db.prepare("UPDATE purchases SET total_minor=0 WHERE legacy_source_id='purchase-old-1'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE legacy_transaction_records SET payload_json='{}'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE damage_records SET reason='Changed' WHERE legacy_source_id='damage-old-1'").run(),/immutable/);
 assert.throws(()=>db.prepare("UPDATE transfers SET status='cancelled' WHERE legacy_source_id='transfer-old-1'").run(),/immutable/);
 close();
});

test("legacy stock reconciliation detects unexpected stock in a source catalog location",()=>{
 const {db,close}=fixture(),data=sample();migrateLegacyCatalog(db,data);migrateLegacyStock(db,data);
 const godown=db.prepare("SELECT id FROM locations WHERE name='Main Godown'").get().id;
 db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor) VALUES ('unexpected-batch','case-1',?,'UNEXPECTED',1,1,10000,20000)").run(godown);
 db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES ('case-1',?,1)").run(godown);
 db.prepare("INSERT INTO devices(id,imei,product_id,location_id,status) VALUES ('unexpected-device','987654321098765','phone-1',?,'in_stock')").run(godown);
 const result=reconcileLegacyStock(db,data);
 close();
 assert.equal(result.ready,false);
 assert.match(result.blockers.join(" "),/Unexpected SQLite stock found for case-1 at Main Godown/);
 assert.match(result.blockers.join(" "),/Unexpected SQLite stock found for phone-1 at Main Godown/);
});


test("legacy transaction migration preserves GST-inclusive prices and GST-exclusive totals after discounts",async()=>{
 const {db,close}=fixture(),data=sample();
 data.sales=[
  {id:"sale-gst-inclusive",invoiceNo:"GST-IN-OLD",location:"Shop 1",invoiceType:"gst",subtotal:118,discount:0,gstAmount:18,taxableTotal:100,total:118,items:[{productId:"case-1",qty:1,unitPrice:118,amount:118,gstRate:18,taxType:"inclusive"}]},
  {id:"sale-gst-exclusive",invoiceNo:"GST-EX-OLD",location:"Shop 1",invoiceType:"gst",subtotal:100,discount:10,gstAmount:16.2,taxableTotal:90,total:106.2,items:[{productId:"case-1",qty:1,unitPrice:100,amount:100,gstRate:18,taxType:"exclusive"}]}
 ];
 migrateLegacyCatalog(db,data);migrateLegacyStock(db,data);
 const {planLegacyTransactionImport,migrateLegacyTransactions,reconcileLegacyTransactions}=require("../electron/import/migrate-legacy-transactions.cjs");
 const plan=planLegacyTransactionImport(db,data);assert.equal(plan.ready,true,plan.blockers.join("\n"));
 migrateLegacyTransactions(db,data);
 const inclusive=db.prepare("SELECT s.tax_minor,s.total_minor,s.taxable_total_minor,i.line_total_minor,i.taxable_line_minor FROM sales s JOIN sale_items i ON i.sale_id=s.id WHERE s.invoice_number='GST-IN-OLD'").get();
 const exclusive=db.prepare("SELECT s.tax_minor,s.total_minor,s.taxable_total_minor,i.line_total_minor,i.taxable_line_minor FROM sales s JOIN sale_items i ON i.sale_id=s.id WHERE s.invoice_number='GST-EX-OLD'").get();
 assert.deepEqual(inclusive,{tax_minor:1800,total_minor:11800,taxable_total_minor:10000,line_total_minor:11800,taxable_line_minor:10000});
 assert.deepEqual(exclusive,{tax_minor:1620,total_minor:10620,taxable_total_minor:9000,line_total_minor:10620,taxable_line_minor:9000});
 const gstReconciliation=reconcileLegacyTransactions(db,data);assert.equal(gstReconciliation.ready,true,gstReconciliation.blockers.join("\n"));
 const auth=createAuthService(db);
 await auth.setupFirstOwner({username:"migration-owner",displayName:"Owner",password:["Correct","Horse","42!"].join("-")});
 const owner=(await auth.login({username:"migration-owner",password:["Correct","Horse","42!"].join("-")})).token;
 const commerce=createCommerceService(db,auth);
 const profit=commerce.getProfitSummary(owner);
 assert.equal(profit.sales_revenue_minor,19000,"profit revenue must exclude GST embedded in inclusive invoice prices");
 const dashboard=commerce.getDashboardSummary(owner);
 assert.equal(dashboard.dailyProfit.reduce((sum,row)=>sum+Number(row.net_revenue_minor||0),0),19000);
 close();
});


test("legacy stock reconciliation compares exact IMEI identities, not only device counts",()=>{
 const {db,close}=fixture(),data=sample();migrateLegacyCatalog(db,data);migrateLegacyStock(db,data);
 db.prepare("UPDATE devices SET imei='987654321098765' WHERE id='device-1'").run();
 const changed=reconcileLegacyStock(db,data);
 assert.equal(changed.ready,false);
 assert.match(changed.blockers.join(" "),/IMEI identity mismatch/);
 close();
});

test("legacy stock reconciliation rejects device IMEIs attached to accessory products",()=>{
 const {db,close}=fixture(),data=sample();migrateLegacyCatalog(db,data);migrateLegacyStock(db,data);
 const shop=db.prepare("SELECT id FROM locations WHERE name='Shop 1'").get().id;
 db.prepare("INSERT INTO devices(id,imei,product_id,location_id,status) VALUES ('wrong-type-device','987654321098765','case-1',?,'in_stock')").run(shop);
 const result=reconcileLegacyStock(db,data);
 assert.equal(result.ready,false);
 assert.match(result.blockers.join(" "),/non-mobile product case-1/);
 close();
});
