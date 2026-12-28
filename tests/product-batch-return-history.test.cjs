"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Database=require("better-sqlite3-multiple-ciphers");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
const {createSupplierLedgerService}=require("../electron/commerce/supplier-ledger.cjs");
async function setup(){
 const db=new Database(":memory:");db.pragma("foreign_keys=ON");
 db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
 const dir=path.join(__dirname,"../electron/database/migrations");
 for(const file of fs.readdirSync(dir).filter(name=>/^[0-9]+_.*\.sql$/.test(name)).sort())db.exec(fs.readFileSync(path.join(dir,file),"utf8"));
 const auth=createAuthService(db);await auth.setupFirstOwner({username:"history-owner",displayName:"Owner",password:"History-Test-Password-42!"});
 const owner=(await auth.login({username:"history-owner",password:"History-Test-Password-42!"})).token;
 db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
 db.prepare("INSERT INTO products(id,name,product_type) VALUES ('history-product','USB Cable','accessory')").run();
 return {db,auth,owner,commerce:createCommerceService(db,auth),supplierLedger:createSupplierLedgerService(db,auth)};
}

test("manual Stock In records a costed batch without creating a supplier balance",async(t)=>{
 const {db,commerce,owner}=await setup();
 t.after(()=>{if(db.open)db.close();});
 const supplierCount=db.prepare("SELECT COUNT(*) AS count FROM suppliers").get().count;
 const received=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"",purchaseNumber:"STOCK-IN-SERVICE-01",items:[{productId:"history-product",quantity:3,unitCostMinor:12500,unitSellingPriceMinor:25000,gstPercent:0}]});
 const purchase=db.prepare("SELECT supplier_id,supplier_name,total_minor FROM purchases WHERE id=?").get(received.purchaseId);
 const item=db.prepare("SELECT quantity,unit_cost_minor,batch_id FROM purchase_items WHERE purchase_id=?").get(received.purchaseId);
 const batch=db.prepare("SELECT quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,barcode FROM batches WHERE id=?").get(item.batch_id);
 assert.deepEqual(purchase,{supplier_id:null,supplier_name:"",total_minor:37500});
 assert.equal(item.quantity,3);
 assert.equal(item.unit_cost_minor,12500);
 assert.deepEqual(batch,{quantity_received:3,quantity_remaining:3,unit_cost_minor:12500,unit_selling_price_minor:25000,barcode:batch.barcode});
 assert.ok(batch.barcode);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM suppliers").get().count,supplierCount);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-product' AND location_id='shop-a'").get().quantity,3);
});

test("purchase return reduces only the original batch, credits the supplier, and replays idempotently",async(t)=>{
 const {db,commerce,owner,supplierLedger}=await setup();
 t.after(()=>{if(db.open)db.close();});
 const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Purchase Return Supplier",purchaseNumber:"PO-SUPPLIER-RETURN",items:[{productId:"history-product",quantity:3,unitCostMinor:10000,unitSellingPriceMinor:15000,gstPercent:18}]});
 const item=db.prepare("SELECT * FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
 const batch=db.prepare("SELECT * FROM batches WHERE id=?").get(item.batch_id);
 const input={purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:1}],reason:"Defective cable",reference:"DEBIT-01",idempotencyKey:"purchase-return-idem-01"};
 const returned=supplierLedger.createPurchaseReturn(owner,input);
 assert.equal(returned.creditMinor,11800);
 assert.equal(returned.itemCount,1);
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batch.id).quantity_remaining,2);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-product' AND location_id='shop-a'").get().quantity,2);
 const stored=db.prepare("SELECT reason,reference,supplier_name_snapshot FROM purchase_returns WHERE id=?").get(returned.returnId);
 assert.deepEqual(stored,{reason:"Defective cable",reference:"DEBIT-01",supplier_name_snapshot:"Purchase Return Supplier"});
 const replay=supplierLedger.createPurchaseReturn(owner,input);
 assert.equal(replay.replayed,true);
 assert.equal(replay.returnId,returned.returnId);
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batch.id).quantity_remaining,2);
 assert.throws(()=>supplierLedger.createPurchaseReturn(owner,{...input,items:[{purchaseItemId:item.id,quantity:2}]}),/request key was already used/);
 assert.throws(()=>supplierLedger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:3}],idempotencyKey:"purchase-return-overflow"}),/cannot exceed the quantity purchased/);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM purchase_returns").get().count,1);
});

test("mobile purchase return requires the original IMEI and transfers only that device out of stock",async(t)=>{
 const {db,commerce,owner,supplierLedger}=await setup();
 t.after(()=>{if(db.open)db.close();});
 db.prepare("INSERT INTO products(id,name,product_type) VALUES ('history-mobile','Android Phone','mobile')").run();
 const imeis=["356789012345678","356789012345679"];
 const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Mobile Return Supplier",purchaseNumber:"PO-MOBILE-RETURN",items:[{productId:"history-mobile",quantity:2,unitCostMinor:500000,unitSellingPriceMinor:600000,gstPercent:0,imeis}]});
 const item=db.prepare("SELECT * FROM purchase_items WHERE purchase_id=?").get(purchase.purchaseId);
 const devices=db.prepare("SELECT * FROM devices WHERE product_id='history-mobile' ORDER BY imei").all();
 assert.equal(devices.length,2);
 assert.throws(()=>supplierLedger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:1}],idempotencyKey:"mobile-return-missing-imei"}),/must select the original IMEI/);
 const returned=supplierLedger.createPurchaseReturn(owner,{purchaseId:purchase.purchaseId,items:[{purchaseItemId:item.id,quantity:1,deviceId:devices[0].id}],reason:"Wrong model",idempotencyKey:"mobile-return-imei-01"});
 assert.equal(returned.creditMinor,500000);
 assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(devices[0].id).status,"transferred");
 assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(devices[1].id).status,"in_stock");
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(item.batch_id).quantity_remaining,1);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-mobile' AND location_id='shop-a'").get().quantity,1);
});


test("mobile customer returns require the original sold IMEI and keep damaged phones out of usable stock",async(t)=>{
 const {db,commerce,owner}=await setup();
 t.after(()=>{if(db.open)db.close();});
 db.prepare("INSERT INTO products(id,name,product_type) VALUES ('history-return-mobile','Android Phone','mobile')").run();
 const imeis=["356789012345681","356789012345682"];
 const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Mobile Return Supplier",purchaseNumber:"PO-CUSTOMER-RETURN-MOBILE",items:[
  {productId:"history-return-mobile",quantity:2,unitCostMinor:500000,unitSellingPriceMinor:600000,gstPercent:0,imeis}
 ]});
 const devices=db.prepare("SELECT * FROM devices WHERE product_id='history-return-mobile' ORDER BY imei").all();
 const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Mobile Return Customer",paymentMethod:"Cash",items:devices.map(device=>({productId:"history-return-mobile",quantity:1,deviceId:device.id,unitPriceMinor:600000,gstPercent:0}))});
 const saleItems=db.prepare("SELECT * FROM sale_items WHERE sale_id=? ORDER BY rowid").all(sale.saleId);
 assert.equal(saleItems.length,2);
 assert.ok(devices.every(device=>db.prepare("SELECT status FROM devices WHERE id=?").get(device.id).status==="sold"));
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-return-mobile' AND location_id='shop-a'").get().quantity,0);
 assert.throws(()=>commerce.createReturn(owner,{saleId:sale.saleId,reason:"Wrong device",idempotencyKey:"mobile-return-wrong-device",items:[{saleItemId:saleItems[0].id,quantity:1,deviceId:devices[1].id,condition:"good"}]}),/match the original sold IMEI/);
 const good=commerce.createReturn(owner,{saleId:sale.saleId,reason:"Unwanted phone",idempotencyKey:"mobile-return-good-01",items:[{saleItemId:saleItems[0].id,quantity:1,deviceId:devices[0].id,condition:"good"}]});
 assert.equal(good.goodItemCount,1);
 assert.equal(db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(devices[0].id).status,"returned");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-return-mobile' AND location_id='shop-a'").get().quantity,1);
 const damaged=commerce.createReturn(owner,{saleId:sale.saleId,reason:"Screen broken on arrival",idempotencyKey:"mobile-return-damaged-01",items:[{saleItemId:saleItems[1].id,quantity:1,deviceId:devices[1].id,condition:"damaged"}]});
 assert.equal(damaged.damagedItemCount,1);
 assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(devices[1].id).status,"damaged");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-return-mobile' AND location_id='shop-a'").get().quantity,1);
 const damage=db.prepare("SELECT sale_return_id,sale_return_item_id,total_cost_minor FROM damage_records WHERE device_id=?").get(devices[1].id);
 assert.equal(damage.sale_return_id,damaged.returnId);
 assert.equal(damage.total_cost_minor,500000);
 assert.throws(()=>commerce.createReturn(owner,{saleId:sale.saleId,reason:"Duplicate return",items:[{saleItemId:saleItems[1].id,quantity:1,deviceId:devices[1].id,condition:"good"}]}),/cannot exceed the quantity sold/);
});

test("customer-returned accessory batches retain original supplier and purchase lineage",async(t)=>{
 const {db,commerce,owner}=await setup();
 t.after(()=>{if(db.open)db.close();});
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier Return",purchaseNumber:"PO-RETURN",items:[{productId:"history-product",quantity:2,unitCostMinor:100,unitSellingPriceMinor:150}]});
 const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Return Customer",paymentMethod:"Cash",items:[{productId:"history-product",quantity:1,unitPriceMinor:150,gstPercent:0}]});
 const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
 const returned=commerce.createReturn(owner,{saleId:sale.saleId,idempotencyKey:"history-return",reason:"Good return",items:[{saleItemId:saleItem.id,quantity:1,condition:"good"}]});
 const returnBatch=db.prepare("SELECT supplier_name,source_supplier_name,source_purchase_id,source_batch_id FROM batches WHERE reference_id=?").get(returned.returnId);
 assert.equal(returnBatch.supplier_name,"Supplier Return");
 assert.equal(returnBatch.source_supplier_name,"Supplier Return");
 assert.equal(returnBatch.source_purchase_id,db.prepare("SELECT id FROM purchases WHERE purchase_number='PO-RETURN'").get().id);
 assert.ok(returnBatch.source_batch_id);
 const history=commerce.getProductBatchHistory(owner,"history-product",{locationId:"shop-a"});
 const returnedHistory=history.batches.find(row=>row.sourceType==="customer_return");
 assert.equal(returnedHistory.supplierName,"Supplier Return");
 assert.equal(returnedHistory.purchaseNumber,"PO-RETURN");
});
