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
