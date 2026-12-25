"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Database=require("better-sqlite3-multiple-ciphers");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
async function setup(){
 const db=new Database(":memory:");db.pragma("foreign_keys=ON");
 db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
 const dir=path.join(__dirname,"../electron/database/migrations");
 for(const file of fs.readdirSync(dir).filter(name=>/^[0-9]+_.*\.sql$/.test(name)).sort())db.exec(fs.readFileSync(path.join(dir,file),"utf8"));
 const auth=createAuthService(db);await auth.setupFirstOwner({username:"history-owner",displayName:"Owner",password:"History-Test-Password-42!"});
 const owner=(await auth.login({username:"history-owner",password:"History-Test-Password-42!"})).token;
 db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
 db.prepare("INSERT INTO products(id,name,product_type) VALUES ('history-product','USB Cable','accessory')").run();
 return {db,auth,owner,commerce:createCommerceService(db,auth)};
}
test("product batch history shows multiple suppliers and depleted purchase batches",async()=>{
 const {db,commerce,owner}=await setup();
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",purchaseNumber:"PO-A",items:[{productId:"history-product",quantity:2,unitCostMinor:100,unitSellingPriceMinor:150}]});
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier B",purchaseNumber:"PO-B",items:[{productId:"history-product",quantity:3,unitCostMinor:200,unitSellingPriceMinor:250}]});
 db.prepare("UPDATE batches SET quantity_remaining=0 WHERE reference_id=(SELECT id FROM purchases WHERE purchase_number='PO-A')").run();
 const result=commerce.getProductBatchHistory(owner,"history-product",{locationId:"shop-a"});
 assert.equal(result.batches.length,2);
 assert.deepEqual(result.batches.map(row=>row.supplierName),["Supplier A","Supplier B"]);
 assert.deepEqual(result.batches.map(row=>row.purchaseNumber),["PO-A","PO-B"]);
 assert.equal(result.batches[0].originalQuantity,2);
 assert.equal(result.batches[0].remainingQuantity,0);
 assert.equal(result.batches[0].purchaseRateMinor,100);
 db.close();
});
test("staff product batch history is restricted to assigned shop and hides purchase cost",async()=>{
 const {db,auth,commerce,owner}=await setup();
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"history-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:150}]});
 await auth.createStaff(owner,{username:"history-staff",displayName:"Shop Staff",password:"History-Staff-Password-42!",locationId:"shop-a"});
 db.prepare("UPDATE users SET must_change_password=0 WHERE username='history-staff'").run();
 const staff=(await auth.login({username:"history-staff",password:"History-Staff-Password-42!"})).token;
 const result=commerce.getProductBatchHistory(staff,"history-product",{locationId:"shop-a"});
 assert.equal(result.batches.length,1);
 assert.equal(Object.hasOwn(result.batches[0],"purchaseRateMinor"),false);
 assert.throws(()=>commerce.getProductBatchHistory(staff,"history-product",{locationId:"shop-b"}),/assigned shop/i);
 db.prepare("UPDATE users SET assigned_location_id=NULL WHERE username='history-staff'").run();
 assert.throws(()=>commerce.getProductBatchHistory(staff,"history-product"),/not assigned to an active shop/i);
 db.close();
});

test("customer-returned accessory batches retain original supplier and purchase lineage",async()=>{
 const {db,commerce,owner}=await setup();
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
 db.close();
});

test("damage and company replacement retain supplier and purchase lineage per original batch",async()=>{
 const {db,commerce,owner}=await setup();
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier Damage A",purchaseNumber:"PO-DMG-A",items:[{productId:"history-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:150}]});
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier Damage B",purchaseNumber:"PO-DMG-B",items:[{productId:"history-product",quantity:1,unitCostMinor:200,unitSellingPriceMinor:250}]});
 const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"history-product",quantity:2,reason:"Both batches damaged",idempotencyKey:"history-damage"});
 const damageLayers=JSON.parse(db.prepare("SELECT source_layers_json FROM damage_records WHERE id=?").get(damage.damageId).source_layers_json);
 assert.deepEqual(damageLayers.map(layer=>layer.sourceSupplierName),["Supplier Damage A","Supplier Damage B"]);
 const replacement=commerce.createReplacement(owner,{damageRecordId:damage.damageId,locationId:"shop-a",quantity:2,unitCostMinor:80,unitSellingPriceMinor:150,companyName:"Replacement Company"});
 const replacementBatches=db.prepare("SELECT supplier_name,source_supplier_name,source_purchase_id,source_batch_id FROM batches WHERE reference_id=? ORDER BY source_supplier_name").all(replacement.replacementId);
 assert.equal(replacementBatches.length,2);
 assert.deepEqual(replacementBatches.map(row=>row.source_supplier_name),["Supplier Damage A","Supplier Damage B"]);
 assert.ok(replacementBatches.every(row=>row.supplier_name==="Replacement Company"&&row.source_purchase_id&&row.source_batch_id));
 const history=commerce.getProductBatchHistory(owner,"history-product",{locationId:"shop-a"});
 const replacementRows=history.batches.filter(row=>row.sourceType==="replacement");
 assert.equal(replacementRows.length,2);
 assert.deepEqual(replacementRows.map(row=>row.supplierName),["Supplier Damage A","Supplier Damage B"]);
 assert.ok(replacementRows.every(row=>row.replacementCompany==="Replacement Company"));
 db.close();
});
