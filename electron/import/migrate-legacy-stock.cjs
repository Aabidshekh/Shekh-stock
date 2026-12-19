const { createHash, randomUUID } = require("node:crypto");
const { createLegacyImportId } = require("./archive-legacy.cjs");
const { moneyToMinor } = require("./preview-legacy-migration.cjs");
const { planLegacyStock } = require("./plan-legacy-stock.cjs");
function rows(v){return Array.isArray(v)?v:[]}
function norm(v){return String(v||"").trim().toLowerCase()}
function stableId(prefix,value){return prefix+"-"+createHash("sha256").update(String(value)).digest("hex").slice(0,24)}
function statusOf(device,location){
 const s=String(device?.status||(location?"in_stock":"unknown")).toLowerCase();
 return ["in_stock","returned","sold","damaged","transferred"].includes(s)?s:(location?"in_stock":"transferred");
}
function planLegacyStockImport(db,data){
 const stock=planLegacyStock(data),blockers=[...stock.blockers],importId=createLegacyImportId(data);
 const completed=db.prepare("SELECT source_hash,details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='stock'").get(importId);
 if(completed){if(completed.source_hash!==importId)throw new Error("A different legacy source is already recorded for this stock import.");return {...stock,ready:true,blockers:[],importId,replayed:true,counts:JSON.parse(completed.details_json||"{}")};}
 const phases=db.prepare("SELECT import_id FROM legacy_normalization_phases WHERE phase='catalog'").all();
 if(!phases.some(x=>x.import_id===importId))blockers.push("Stage the matching legacy catalog in SQLite before importing stock.");
 for(const b of rows(data.batches)){
  const id=String(b?.id||"").trim();
  if(id&&db.prepare("SELECT id FROM batches WHERE id=?").get(id))blockers.push("Batch ID already exists in SQLite: "+id);
 }
 for(const d of rows(data.devices)){
  const id=String(d?.id||d?.imei||d?.IMEI||"").trim(),imei=String(d?.imei??d?.IMEI??"").replace(/\s+/g,"");
  if(id&&db.prepare("SELECT id FROM devices WHERE id=?").get(id))blockers.push("Device ID already exists in SQLite: "+id);
  if(/^\d{15}$/.test(imei)&&db.prepare("SELECT id FROM devices WHERE imei=?").get(imei))blockers.push("IMEI already exists in SQLite: "+imei);
 }
 const explicitBatchUse=new Map();
 for(const d of rows(data.devices)){
  const loc=String(d?.location||d?.shop||d?.godown||"").trim(),status=statusOf(d,loc),batchId=String(d?.batchId||"").trim();
  if(!batchId||!loc||["sold","damaged","transferred"].includes(status))continue;
  explicitBatchUse.set(batchId,(explicitBatchUse.get(batchId)||0)+1);
 }
 for(const b of rows(data.batches)){
  const batchId=String(b?.id||"").trim(),qty=Number(b?.qty??b?.quantity);
  if(batchId&&(explicitBatchUse.get(batchId)||0)>qty)blockers.push("More IMEI devices are linked to batch "+batchId+" than its remaining quantity.");
 }
 for(const item of stock.totals){
  const loc=db.prepare("SELECT id FROM locations WHERE lower(name)=lower(?)").get(item.location);
  const prod=db.prepare("SELECT id FROM products WHERE id=?").get(item.productId);
  if(!loc||!prod)blockers.push("Stock references catalog data not staged in SQLite: "+item.productId+" / "+item.location+".");
  if(loc&&prod&&db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?").get(item.productId,loc.id))blockers.push("An inventory balance already exists for "+item.productId+" at "+item.location+".");
 }
 return {...stock,ready:blockers.length===0,blockers,importId};
}
function migrateLegacyStock(db,data){
 const importId=createLegacyImportId(data),sourceHash=importId;
 const existing=db.prepare("SELECT source_hash,details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='stock'").get(importId);
 if(existing){if(existing.source_hash!==sourceHash)throw new Error("A different legacy source is already recorded for this stock import.");return {success:true,replayed:true,importId,counts:JSON.parse(existing.details_json||"{}")};}
 const plan=planLegacyStockImport(db,data);
 if(!plan.ready)throw new Error("Legacy stock migration is blocked: "+plan.blockers.join(" "));
 const locations=new Map(db.prepare("SELECT id,name FROM locations").all().map(x=>[norm(x.name),x.id]));
 const products=new Map(db.prepare("SELECT id,purchase_price_minor,selling_price_minor FROM products").all().map(x=>[x.id,x]));
 const allocatedBarcodes=new Set();
 const allocateBarcode=raw=>{
  let code=String(raw||"").trim().toUpperCase();
  if(code&&!/^[A-Z0-9 .$/+%-]{3,32}$/.test(code))throw new Error("Legacy batch barcode must use 3 to 32 Code 39 characters: "+code);
  const used=()=>allocatedBarcodes.has(code)||db.prepare("SELECT id FROM batches WHERE barcode=?").get(code)||db.prepare("SELECT id FROM products WHERE barcode=?").get(code);
  if(code&&used())throw new Error("Legacy batch barcode is already in use: "+code);
  if(!code){do{code="SHB"+randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();}while(used());}
  allocatedBarcodes.add(code);return code;
 };
 const batchesByPair=new Map();
 const legacyBatches=rows(data.batches).filter(b=>Number(b?.qty??b?.quantity)>0).map(b=>{
  const key=String(b.productId)+"\u0000"+norm(b.location),product=products.get(String(b.productId)),cost=b.unitCost===undefined||b.unitCost===null||b.unitCost===""?(product?.purchase_price_minor||0):moneyToMinor(b.unitCost),selling=b.sellingPrice===undefined||b.sellingPrice===null||b.sellingPrice===""?(product?.selling_price_minor??null):moneyToMinor(b.sellingPrice);
  const row={id:String(b.id).trim(),productId:String(b.productId),locationId:locations.get(norm(b.location)),batchNumber:String(b.batchNumber||b.number||b.id||""),qty:Number(b.qty??b.quantity),cost:cost??0,selling,barcode:allocateBarcode(b.barcode??b.batchBarcode??b.batch_barcode),receivedAt:b.receivedAt||b.createdAt||null,supplier:String(b.supplierName||""),reference:String(b.purchaseId||b.referenceId||b.id||"")};
  if(!batchesByPair.has(key))batchesByPair.set(key,[]);
  batchesByPair.get(key).push(row);return row;
 });
 const synthetic=[];
 for(const item of plan.totals){
  if(!item.onHand)continue;
  const key=String(item.productId)+"\u0000"+norm(item.location);
  if(batchesByPair.has(key))continue;
  const p=products.get(item.productId);
  const row={id:stableId("legacy-opening-batch",importId+":"+key),productId:item.productId,locationId:locations.get(norm(item.location)),batchNumber:"LEGACY-OPENING",qty:item.onHand,cost:p?.purchase_price_minor||0,selling:p?.selling_price_minor??null,barcode:allocateBarcode(null),receivedAt:null,supplier:"",reference:"legacy-opening"};
  synthetic.push(row);batchesByPair.set(key,[row]);
 }
 const allBatches=[...legacyBatches,...synthetic],capacity=new Map(allBatches.map(b=>[b.id,b.qty])),deviceBatch=new Map();
 const activeDevices=rows(data.devices).filter(d=>{const loc=String(d?.location||d?.shop||d?.godown||"").trim();return loc&&!["sold","damaged","transferred"].includes(statusOf(d,loc));});
 for(const d of activeDevices){
  const id=String(d?.batchId||"").trim();if(!id)continue;
  const b=legacyBatches.find(x=>x.id===id);if(!b)continue;
  deviceBatch.set(d,id);capacity.set(id,(capacity.get(id)||0)-1);
 }
 for(const d of activeDevices){
  if(deviceBatch.has(d))continue;
  const loc=String(d.location||d.shop||d.godown||"").trim(),key=String(d.productId)+"\u0000"+norm(loc);
  const b=(batchesByPair.get(key)||[]).find(x=>(capacity.get(x.id)||0)>0);
  if(!b)throw new Error("Could not allocate a legacy IMEI to its reconciled batch layers.");
  deviceBatch.set(d,b.id);capacity.set(b.id,capacity.get(b.id)-1);
 }
 const run=db.transaction(()=>{
  const insertBatch=db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,received_at,supplier_name,reference_id,barcode) VALUES (?,?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP),?,?,?)");
  for(const b of allBatches)insertBatch.run(b.id,b.productId,b.locationId,b.batchNumber,b.qty,b.qty,b.cost,b.selling,b.receivedAt,b.supplier,b.reference,b.barcode);
  const insertDevice=db.prepare("INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP),CURRENT_TIMESTAMP)");
  for(const d of rows(data.devices)){
   const imei=String(d?.imei??d?.IMEI??"").replace(/\s+/g,""),id=String(d?.id||imei),loc=String(d?.location||d?.shop||d?.godown||"").trim(),p=products.get(String(d.productId));
   const cost=d.purchasePrice===undefined||d.purchasePrice===null||d.purchasePrice===""?null:moneyToMinor(d.purchasePrice),selling=d.sellingPrice===undefined||d.sellingPrice===null||d.sellingPrice===""?null:moneyToMinor(d.sellingPrice);
   insertDevice.run(id,imei,String(d.productId),loc?(locations.get(norm(loc))||null):null,deviceBatch.get(d)||String(d.batchId||"")||null,statusOf(d,loc),cost??p?.purchase_price_minor??0,selling??p?.selling_price_minor??0,d.createdAt||null);
  }
  const insertBalance=db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP)");
  const insertMove=db.prepare("INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,note) VALUES (?,?,NULL,?,?,'opening','legacy_import',?,?)");
  let onHandUnits=0;
  for(const item of plan.totals){
   if(!item.onHand)continue;
   const locationId=locations.get(norm(item.location));
   insertBalance.run(item.productId,locationId,item.onHand);
   insertMove.run(stableId("legacy-opening-movement",importId+":"+item.productId+":"+norm(item.location)),item.productId,locationId,item.onHand,importId,"Opening stock imported from validated legacy data");
   onHandUnits+=item.onHand;
  }
  const counts={deviceRecords:rows(data.devices).length,activeImeis:activeDevices.length,accessoryRecords:rows(data.accessories).length,legacyBatches:legacyBatches.length,generatedOpeningBatches:synthetic.length,productLocationBalances:plan.totals.filter(x=>x.onHand>0).length,onHandUnits,unverifiedCostUnits:plan.summary.unverifiedCostUnits+synthetic.reduce((n,b)=>n+b.qty,0)};
  db.prepare("INSERT INTO legacy_normalization_phases(import_id,phase,source_hash,record_count,details_json) VALUES (?,'stock',?,?,?)").run(importId,sourceHash,counts.deviceRecords+counts.accessoryRecords+counts.legacyBatches,JSON.stringify(counts));
  return counts;
 });
 const counts=run();
 return {success:true,replayed:false,importId,counts};
}

function reconcileLegacyStock(db,data){
 const importId=createLegacyImportId(data);
 const phase=db.prepare("SELECT details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='stock'").get(importId);
 if(!phase)return {ready:false,imported:false,blockers:["Legacy stock has not been staged in SQLite."],rows:[]};
 const source=planLegacyStock(data),locations=new Map(db.prepare("SELECT id,name FROM locations").all().map(x=>[norm(x.name),x.id]));
 const sourceProducts=new Map(rows(data.products).map(product=>[String(product?.id||""),product]));
 const sourceBatches=rows(data.batches).filter(batch=>Number(batch?.qty??batch?.quantity)>0);
 const rowsOut=[],blockers=[];
 const expectedPairs=new Set(source.totals.map(item=>String(item.productId)+"|"+norm(item.location)));
 const sourceProductIds=[...sourceProducts.keys()].filter(Boolean);
 const sourceLocationIds=rows(data.locations).map(name=>locations.get(norm(name))).filter(Boolean);
 if(sourceProductIds.length&&sourceLocationIds.length){
  const productMarks=sourceProductIds.map(()=>"?").join(","),locationMarks=sourceLocationIds.map(()=>"?").join(",");
  const actualPairs=db.prepare("SELECT product_id,location_id FROM inventory_balances WHERE product_id IN ("+productMarks+") AND location_id IN ("+locationMarks+") AND quantity<>0 UNION SELECT product_id,location_id FROM batches WHERE product_id IN ("+productMarks+") AND location_id IN ("+locationMarks+") AND quantity_remaining<>0 UNION SELECT product_id,location_id FROM devices WHERE product_id IN ("+productMarks+") AND location_id IN ("+locationMarks+") AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id)")
   .all(...sourceProductIds,...sourceLocationIds,...sourceProductIds,...sourceLocationIds,...sourceProductIds,...sourceLocationIds);
  const locationNames=new Map(db.prepare("SELECT id,name FROM locations").all().map(row=>[row.id,row.name]));
  for(const pair of actualPairs)if(!expectedPairs.has(String(pair.product_id)+"|"+norm(locationNames.get(pair.location_id))))blockers.push("Unexpected SQLite stock found for "+pair.product_id+" at "+(locationNames.get(pair.location_id)||pair.location_id)+".");
 }
 for(const item of source.totals){
  const locationId=locations.get(norm(item.location));
  const balance=db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?").get(item.productId,locationId)?.quantity||0;
  const actual=db.prepare("SELECT COALESCE(SUM(quantity_remaining),0) AS quantity,COALESCE(SUM(quantity_remaining*unit_cost_minor),0) AS purchase_value_minor,COALESCE(SUM(quantity_remaining*COALESCE(unit_selling_price_minor,0)),0) AS selling_value_minor FROM batches WHERE product_id=? AND location_id=?").get(item.productId,locationId);
  const actualDeviceRows=db.prepare("SELECT id,imei FROM devices WHERE product_id=? AND location_id=? AND status IN ('in_stock','returned') AND NOT EXISTS (SELECT 1 FROM stock_out_device_items so WHERE so.device_id=devices.id) ORDER BY imei").all(item.productId,locationId);
  const devices=actualDeviceRows.length;
  const expectedImeis=rows(data.devices).filter(device=>{
   const status=String(device?.status||"in_stock").toLowerCase(),deviceLocation=String(device?.location||device?.shop||device?.godown||"");
   return String(device?.productId||"")===String(item.productId)&&norm(deviceLocation)===norm(item.location)&&!["sold","damaged","transferred"].includes(status);
  }).map(device=>String(device?.imei??device?.IMEI??"").replace(/\s+/g,"")).sort();
  const actualImeis=actualDeviceRows.map(device=>String(device.imei||"")).sort();
  const product=sourceProducts.get(String(item.productId))||{};
  const pairBatches=sourceBatches.filter(batch=>String(batch.productId)===String(item.productId)&&norm(batch.location)===norm(item.location));
  let expectedPurchaseValueMinor=0,expectedSellingValueMinor=0;
  if(pairBatches.length){
   for(const batch of pairBatches){
    const quantity=Number(batch.qty??batch.quantity);
    const cost=batch.unitCost===undefined||batch.unitCost===null||batch.unitCost===""?moneyToMinor(product.purchasePrice)??0:moneyToMinor(batch.unitCost)??0;
    const selling=batch.sellingPrice===undefined||batch.sellingPrice===null||batch.sellingPrice===""?moneyToMinor(product.salePrice)??0:moneyToMinor(batch.sellingPrice)??0;
    expectedPurchaseValueMinor+=quantity*cost;
    expectedSellingValueMinor+=quantity*selling;
   }
  }else{
   expectedPurchaseValueMinor=item.onHand*(moneyToMinor(product.purchasePrice)??0);
   expectedSellingValueMinor=item.onHand*(moneyToMinor(product.salePrice)??0);
  }
  const row={productId:item.productId,location:item.location,expectedOnHand:item.onHand,actualBalance:balance,remainingBatchUnits:actual.quantity,activeImeis:devices,expectedImeis,actualImeis,expectedPurchaseValueMinor,actualPurchaseValueMinor:actual.purchase_value_minor,expectedSellingValueMinor,actualSellingValueMinor:actual.selling_value_minor};
  if(balance!==item.onHand)blockers.push("SQLite balance mismatch for "+item.productId+" at "+item.location+": expected "+item.onHand+", found "+balance+".");
  if(actual.quantity!==item.onHand)blockers.push("SQLite batch mismatch for "+item.productId+" at "+item.location+": expected "+item.onHand+", found "+actual.quantity+".");
  if(expectedPurchaseValueMinor!==actual.purchase_value_minor)blockers.push("SQLite purchase valuation mismatch for "+item.productId+" at "+item.location+": expected "+expectedPurchaseValueMinor+", found "+actual.purchase_value_minor+".");
  if(expectedSellingValueMinor!==actual.selling_value_minor)blockers.push("SQLite selling valuation mismatch for "+item.productId+" at "+item.location+": expected "+expectedSellingValueMinor+", found "+actual.selling_value_minor+".");
  if(item.productType==="mobile"&&devices!==item.onHand)blockers.push("IMEI count mismatch for "+item.productId+" at "+item.location+": expected "+item.onHand+", found "+devices+".");
  if(item.productType==="mobile"&&(expectedImeis.length!==actualImeis.length||expectedImeis.some((imei,index)=>imei!==actualImeis[index])))blockers.push("IMEI identity mismatch for "+item.productId+" at "+item.location+": the staged IMEI set differs from SQLite.");
  if(item.productType!=="mobile"&&devices>0)blockers.push("Unexpected mobile IMEI records exist for non-mobile product "+item.productId+" at "+item.location+".");
  rowsOut.push(row);
 }
 const counts=JSON.parse(phase.details_json||"{}");
 return {ready:blockers.length===0,imported:true,importId,blockers,rows:rowsOut,counts};
}

module.exports={planLegacyStockImport,migrateLegacyStock,reconcileLegacyStock};
