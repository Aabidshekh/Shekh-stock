const { moneyToMinor } = require("./preview-legacy-migration.cjs");

function list(value) { return Array.isArray(value) ? value : []; }
function key(productId, location) { return String(productId) + "\u0000" + String(location).toLowerCase(); }
function amount(value) {
  if (value === undefined || value === null || value === "") return { minor:0, verified:false };
  const minor = moneyToMinor(value);
  return { minor, verified:minor !== null };
}

// Stock summaries are intentionally derived from the canonical on-hand records:
// IMEI devices for mobiles and accessory quantity rows for quantity-based goods.
// Batches are cost/price layers and are reconciled against those totals, never added
// to them (doing so would double-count the same physical stock).
function planLegacyStock(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Legacy stock planning requires a data object.");
  const products = new Map(list(data.products).map(p => [String(p?.id || ""),p]));
  const locations = new Set(list(data.locations).map(x => String(typeof x === "string" ? x : x?.name || "").trim().toLowerCase()).filter(Boolean));
  const blockers = [];
  const warnings = [];
  const totals = new Map();
  const get = (productId, location) => {
    const k=key(productId,location);
    if(!totals.has(k)) totals.set(k,{productId,location,productType:products.get(productId)?.type||"unknown",onHand:0,batchUnits:0,batchCount:0,unverifiedCostUnits:0,missingBatchLinks:0});
    return totals.get(k);
  };
  const imeis = new Set();
  const deviceRows = list(data.devices);
  for(const [index,device] of deviceRows.entries()){
    const productId=String(device?.productId||"");
    const product=products.get(productId);
    const location=String(device?.location||device?.shop||device?.godown||"").trim();
    const imei=String(device?.imei??device?.IMEI??"").replace(/\s+/g,"");
    const status=String(device?.status||"in_stock").toLowerCase();
    if(!product) blockers.push("Device row "+(index+1)+" references an unknown product.");
    if(!location) blockers.push("Device row "+(index+1)+" has no location.");
    else if(locations.size&&!locations.has(location.toLowerCase())) blockers.push("Device row "+(index+1)+" references unknown location "+location+".");
    if(!/^\d{15}$/.test(imei)) blockers.push("Device row "+(index+1)+" has an invalid or missing IMEI.");
    else if(imeis.has(imei)) blockers.push("Duplicate device IMEI: "+imei);
    else imeis.add(imei);
    if(["sold","damaged","transferred"].includes(status)) continue;
    if(product&&location){
      const item=get(productId,location);
      if(product.type!=="mobile") blockers.push("Device IMEI "+imei+" belongs to a non-mobile product.");
      item.onHand++;
      if(!device.batchId) item.missingBatchLinks++;
    }
  }

  for(const [index,stock] of list(data.accessories).entries()){
    const productId=String(stock?.productId||"");
    const product=products.get(productId);
    const location=String(stock?.location||stock?.shop||stock?.godown||"").trim();
    const qty=Number(stock?.qty??stock?.quantity);
    if(!product) blockers.push("Accessory stock row "+(index+1)+" references an unknown product.");
    if(!location) blockers.push("Accessory stock row "+(index+1)+" has no location.");
    else if(locations.size&&!locations.has(location.toLowerCase())) blockers.push("Accessory stock row "+(index+1)+" references unknown location "+location+".");
    if(!Number.isSafeInteger(qty)||qty<0) { blockers.push("Accessory stock row "+(index+1)+" has an invalid quantity."); continue; }
    if(product&&location){
      if(product.type==="mobile") blockers.push("Quantity-based accessory stock row references mobile product "+productId+".");
      get(productId,location).onHand+=qty;
    }
  }

  const batchIds=new Set();
  for(const [index,batch] of list(data.batches).entries()){
    const id=String(batch?.id||"").trim();
    const productId=String(batch?.productId||"");
    const product=products.get(productId);
    const location=String(batch?.location||"").trim();
    const qty=Number(batch?.qty??batch?.quantity);
    if(!id) blockers.push("Batch row "+(index+1)+" has no ID.");
    else if(batchIds.has(id)) blockers.push("Duplicate legacy batch ID: "+id);
    else batchIds.add(id);
    if(!product) blockers.push("Batch row "+(index+1)+" references an unknown product.");
    if(!location) blockers.push("Batch row "+(index+1)+" has no location.");
    else if(locations.size&&!locations.has(location.toLowerCase())) blockers.push("Batch row "+(index+1)+" references unknown location "+location+".");
    if(!Number.isSafeInteger(qty)||qty<0) { blockers.push("Batch row "+(index+1)+" has an invalid quantity."); continue; }
    const cost=amount(batch?.unitCost);
    const selling=amount(batch?.sellingPrice);
    if(!cost.verified&&batch?.unitCost!==undefined&&batch?.unitCost!==null&&batch?.unitCost!=="") blockers.push("Batch "+id+" has an invalid purchase cost.");
    if(!selling.verified&&batch?.sellingPrice!==undefined&&batch?.sellingPrice!==null&&batch?.sellingPrice!=="") blockers.push("Batch "+id+" has an invalid selling price.");
    if(product&&location){
      const item=get(productId,location);
      item.batchUnits+=qty;
      item.batchCount++;
      if(!batch.costVerified||!cost.verified) item.unverifiedCostUnits+=qty;
      if(batch.barcode){
        // Barcode uniqueness is checked separately at the import boundary; this
        // summary keeps physical-stock reconciliation focused on units/layers.
      }
    }
  }

  const batchById = new Map(list(data.batches).map(batch => [String(batch?.id || ""),batch]));
  for(const device of deviceRows){
    const batchId=String(device?.batchId||"").trim();
    if(!batchId) continue;
    const batch=batchById.get(batchId);
    if(!batch){blockers.push("Device "+String(device?.imei||device?.IMEI||"")+" references missing batch "+batchId+".");continue;}
    if(String(batch.productId||"")!==String(device.productId||"")||String(batch.location||"").toLowerCase()!==String(device.location||"").toLowerCase()){
      blockers.push("Device "+String(device?.imei||device?.IMEI||"")+" has a batch product/location mismatch.");
    }
  }
  for(const stock of list(data.accessories)){
    const productId=String(stock?.productId||""),location=String(stock?.location||"").toLowerCase();
    for(const batchId of Array.isArray(stock?.batchIds)?stock.batchIds:[]){
      const batch=batchById.get(String(batchId));
      if(!batch){blockers.push("Accessory stock "+productId+" references missing batch "+batchId+".");continue;}
      if(String(batch.productId||"")!==productId||String(batch.location||"").toLowerCase()!==location){
        blockers.push("Accessory stock "+productId+" has a batch product/location mismatch.");
      }
    }
  }

  const reconciliation=[];
  for(const item of totals.values()){
    const difference=item.batchUnits-item.onHand;
    if(item.batchCount>0&&difference!==0) blockers.push("Batch/on-hand mismatch for product "+item.productId+" at "+item.location+": batches "+item.batchUnits+", on-hand "+item.onHand+".");
    if(item.batchCount===0&&item.onHand>0) warnings.push("Product "+item.productId+" at "+item.location+" has "+item.onHand+" on-hand units but no cost batches; an unverified opening layer will be required.");
    reconciliation.push({...item,difference,requiresUnverifiedOpeningLayer:item.onHand>0&&item.batchCount===0});
  }
  return {
    ready:blockers.length===0,
    blockers,
    warnings,
    totals:reconciliation.sort((a,b)=>a.location.localeCompare(b.location)||a.productId.localeCompare(b.productId)),
    summary:{
      productLocationPairs:reconciliation.length,
      onHandUnits:reconciliation.reduce((n,x)=>n+x.onHand,0),
      batchUnits:reconciliation.reduce((n,x)=>n+x.batchUnits,0),
      unverifiedCostUnits:reconciliation.reduce((n,x)=>n+x.unverifiedCostUnits,0),
      missingBatchLinks:reconciliation.reduce((n,x)=>n+x.missingBatchLinks,0)
    },
    note:"On-hand is counted from IMEI devices and accessory quantity records. Batch quantities are reconciled as cost layers and are never added to on-hand totals."
  };
}

module.exports={planLegacyStock};
