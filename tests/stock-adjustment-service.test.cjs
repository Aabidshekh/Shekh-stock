"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Database=require("better-sqlite3-multiple-ciphers");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
const {createInventoryService}=require("../electron/inventory/service.cjs");

async function setup(){
 const db=new Database(":memory:");db.pragma("foreign_keys=ON");
 db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
 const dir=path.join(__dirname,"../electron/database/migrations");
 for(const file of fs.readdirSync(dir).filter(name=>/^[0-9]+_.*\\.sql$/.test(name)).sort())db.exec(fs.readFileSync(path.join(dir,file),"utf8"));
 const auth=createAuthService(db);
 await auth.setupFirstOwner({username:"adjustment-owner",displayName:"Owner",password:"Adjustment-Test-Password-42!"});
 const owner=(await auth.login({username:"adjustment-owner",password:"Adjustment-Test-Password-42!"})).token;
 db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
 db.prepare("INSERT INTO products(id,name,product_type,category,purchase_price_minor,selling_price_minor) VALUES ('adjustment-cable','USB Cable','accessory','Accessories',10000,15000)").run();
 return {db,owner,commerce:createCommerceService(db,auth),inventory:createInventoryService(db,auth)};
}

test("stock adjustment increase creates a costed batch and replays idempotently",async t=>{
 const {db,owner,inventory}=await setup();t.after(()=>{if(db.open)db.close();});
 const input={locationId:"shop-a",reason:"Physical count correction",note:"Counted at closing",items:[{productId:"adjustment-cable",quantityDelta:3,unitCostMinor:12500}],idempotencyKey:"adjustment-increase-01"};
 const result=inventory.createStockAdjustment(owner,input);
 assert.equal(result.itemCount,1);assert.equal(result.totalDelta,3);assert.equal(result.replayed,false);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='adjustment-cable' AND location_id='shop-a'").get().quantity,3);
 assert.deepEqual(db.prepare("SELECT quantity_received,quantity_remaining,unit_cost_minor FROM batches WHERE reference_id=?").get(result.adjustmentId),{quantity_received:3,quantity_remaining:3,unit_cost_minor:12500});
 assert.equal(db.prepare("SELECT action FROM audit_logs WHERE entity_id=?").get(result.adjustmentId).action,"stock_adjustment_recorded");
 const replay=inventory.createStockAdjustment(owner,input);assert.equal(replay.replayed,true);assert.equal(replay.adjustmentId,result.adjustmentId);
 assert.throws(()=>inventory.createStockAdjustment(owner,{...input,items:[{productId:"adjustment-cable",quantityDelta:2,unitCostMinor:12500}]}),/already used for a different request/);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM stock_adjustments").get().count,1);
});

test("stock adjustment manual batch and FIFO decrease consume only their selected cost layers",async t=>{
 const {db,owner,commerce,inventory}=await setup();t.after(()=>{if(db.open)db.close();});
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"First Supplier",purchaseNumber:"PO-ADJ-A",items:[{productId:"adjustment-cable",quantity:2,unitCostMinor:10000,unitSellingPriceMinor:15000,gstPercent:0}]});
 commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Second Supplier",purchaseNumber:"PO-ADJ-B",items:[{productId:"adjustment-cable",quantity:2,unitCostMinor:20000,unitSellingPriceMinor:25000,gstPercent:0}]});
 const batches=db.prepare("SELECT * FROM batches WHERE product_id='adjustment-cable' AND location_id='shop-a' ORDER BY received_at,rowid").all();
 const manual=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Remove selected batch",items:[{productId:"adjustment-cable",quantityDelta:-1,batchId:batches[1].id}],idempotencyKey:"adjustment-manual-01"});
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batches[0].id).quantity_remaining,2);
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batches[1].id).quantity_remaining,1);
 const manualLayers=JSON.parse(db.prepare("SELECT cost_layers_json FROM stock_adjustment_items WHERE adjustment_id=?").get(manual.adjustmentId).cost_layers_json);
 assert.deepEqual(manualLayers,[{batchId:batches[1].id,quantity:1,unitCostMinor:20000}]);
 const fifo=inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"FIFO count correction",items:[{productId:"adjustment-cable",quantityDelta:-2}],idempotencyKey:"adjustment-fifo-01"});
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batches[0].id).quantity_remaining,0);
 assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE id=?").get(batches[1].id).quantity_remaining,1);
 const fifoLayers=JSON.parse(db.prepare("SELECT cost_layers_json FROM stock_adjustment_items WHERE adjustment_id=?").get(fifo.adjustmentId).cost_layers_json);
 assert.deepEqual(fifoLayers,[{batchId:batches[0].id,quantity:2,unitCostMinor:10000}]);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='adjustment-cable' AND location_id='shop-a'").get().quantity,1);
 assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Overdraw",items:[{productId:"adjustment-cable",quantityDelta:-2}],idempotencyKey:"adjustment-overdraw"}),/cannot make inventory negative/);
 assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='adjustment-cable' AND location_id='shop-a'").get().quantity,1);
});

test("stock adjustment rejects mobile, service and duplicate-product lines",async t=>{
 const {db,owner,inventory}=await setup();t.after(()=>{if(db.open)db.close();});
 db.prepare("INSERT INTO products(id,name,product_type) VALUES ('adjustment-mobile','Android Phone','mobile'),('adjustment-service','Repair Service','service')").run();
 assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Count",items:[{productId:"adjustment-mobile",quantityDelta:1,unitCostMinor:1}]}),/IMEI-level device handling/);
 assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Count",items:[{productId:"adjustment-service",quantityDelta:1,unitCostMinor:1}]}),/valid stock product/);
 assert.throws(()=>inventory.createStockAdjustment(owner,{locationId:"shop-a",reason:"Count",items:[{productId:"adjustment-cable",quantityDelta:1,unitCostMinor:1},{productId:"adjustment-cable",quantityDelta:2,unitCostMinor:1}]}),/only once/);
});
