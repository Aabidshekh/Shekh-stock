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
test("damage and company replacement retain supplier and purchase lineage per original batch",async(t)=>{
 const {db,commerce,owner}=await setup();
 t.after(()=>{if(db.open)db.close();});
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
});

test("mobile damage requires the exact original IMEI and company replacement receives a new unique IMEI",async(t)=>{
 const {db,commerce,owner}=await setup();
 t.after(()=>{if(db.open)db.close();});
 db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('history-mobile','Android Phone','mobile',500000,600000)").run();
 const imeis=["356789012345678","356789012345679"];
 const purchase=commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Mobile Supplier",purchaseNumber:"PO-MOBILE-DAMAGE",items:[
  {productId:"history-mobile",quantity:2,unitCostMinor:500000,unitSellingPriceMinor:600000,gstPercent:0,imeis}
 ]});
 const devices=db.prepare("SELECT * FROM devices WHERE product_id='history-mobile' ORDER BY imei").all();
 assert.equal(devices.length,2);
 assert.throws(()=>commerce.createDamage(owner,{locationId:"shop-a",productId:"history-mobile",quantity:1,reason:"Screen damaged",idempotencyKey:"mobile-damage-no-imei"}),/must be selected by IMEI/);
 const damage=commerce.createDamage(owner,{locationId:"shop-a",productId:"history-mobile",quantity:1,deviceId:devices[0].id,reason:"Screen damaged",idempotencyKey:"mobile-damage-imei-01"});
 assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(devices[0].id).status,"damaged");
 assert.equal(db.prepare("SELECT status FROM devices WHERE id=?").get(devices[1].id).status,"in_stock");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-mobile' AND location_id='shop-a'").get().quantity,1);
 assert.throws(()=>commerce.createReplacement(owner,{damageRecordId:damage.damageId,locationId:"shop-a",quantity:1,imei:imeis[0],unitCostMinor:0,companyName:"Warranty Centre"}),/already exists/);
 const replacement=commerce.createReplacement(owner,{damageRecordId:damage.damageId,locationId:"shop-a",quantity:1,imei:"356789012345680",unitCostMinor:450000,unitSellingPriceMinor:600000,companyName:"Warranty Centre"});
 assert.equal(replacement.quantity,1);
 assert.equal(db.prepare("SELECT status FROM devices WHERE imei='356789012345680'").get().status,"in_stock");
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='history-mobile' AND location_id='shop-a'").get().quantity,2);
 assert.throws(()=>commerce.createReplacement(owner,{damageRecordId:damage.damageId,locationId:"shop-a",quantity:1,imei:"356789012345681",unitCostMinor:450000,companyName:"Warranty Centre"}),/cannot exceed the damaged quantity still pending/);
});
