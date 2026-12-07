const { moneyToMinor } = require("./preview-legacy-migration.cjs");
const { calculateLegacySaleTotals } = require("./legacy-sale-totals.cjs");

function rows(value) { return Array.isArray(value) ? value : []; }
function text(value) { return String(value ?? "").trim(); }
function amount(value, label, blockers, required = false) {
  if (value === undefined || value === null || value === "") {
    if (required) blockers.push(label + " is missing.");
    return null;
  }
  const minor = moneyToMinor(value);
  if (minor === null) blockers.push(label + " is invalid.");
  return minor;
}
function positiveQuantity(value, label, blockers, allowZero = false) {
  const qty = Number(value);
  if (!Number.isSafeInteger(qty) || (allowZero ? qty < 0 : qty <= 0)) {
    blockers.push(label + " has an invalid quantity.");
    return null;
  }
  return qty;
}
function checkDate(value,label,blockers){ if(value===undefined||value===null||value==="")return; if(Number.isNaN(new Date(value).getTime()))blockers.push(label+" has an invalid date."); }
function uniqueIds(collection, label, blockers) {
  const ids = new Set();
  for (const [index, item] of rows(collection).entries()) {
    const id = text(item?.id);
    if (!id) blockers.push(label + " row " + (index + 1) + " has no ID.");
    else if (ids.has(id)) blockers.push("Duplicate " + label.toLowerCase() + " ID: " + id + ".");
    else ids.add(id);
  }
  return ids;
}

// Read-only transaction preflight. This deliberately does not write SQLite:
// every unresolved source reference must be repaired or explicitly mapped first.
function planLegacyTransactions(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Legacy transaction planning requires a data object.");
  const blockers = [];
  const warnings = [];
  const products = new Set(rows(data.products).map(x => text(x?.id)).filter(Boolean));
  const locations = new Set(rows(data.locations).map(x => text(typeof x === "string" ? x : x?.name)).filter(Boolean).map(x => x.toLowerCase()));
  const suppliers = new Set(rows(data.suppliers).map(x => text(x?.id)).filter(Boolean));
  const purchases = rows(data.purchases);
  const sales = rows(data.sales);
  const batches = new Set(rows(data.batches).map(x => text(x?.id)).filter(Boolean));
  const purchaseIds = uniqueIds(purchases, "Purchase", blockers);
  const saleIds = uniqueIds(sales, "Sale", blockers);
  uniqueIds(data.returns, "Return", blockers);
  uniqueIds(data.damages, "Damage", blockers);
  uniqueIds(data.transfers, "Transfer", blockers);
  uniqueIds(data.stockOuts, "Stock-out", blockers);
  uniqueIds(data.adjustments, "Adjustment", blockers);
  uniqueIds(data.supplierPayments, "Supplier payment", blockers);
  uniqueIds(data.purchaseReturns, "Purchase return", blockers);

  const checkLocation = (record, label) => {
    const location = text(record?.location ?? record?.shop ?? record?.godown);
    if (!location) blockers.push(label + " has no location.");
    else if (locations.size && !locations.has(location.toLowerCase())) blockers.push(label + " references unknown location " + location + ".");
    return location;
  };
  const checkProduct = (record, label) => {
    const id = text(record?.productId);
    if (!id || !products.has(id)) blockers.push(label + " references unknown product " + (id || "(missing)") + ".");
    return id;
  };
  const checkBatch = (id, label) => {
    const value = text(id);
    if (value && !batches.has(value)) blockers.push(label + " references missing batch " + value + ".");
  };
  let purchaseValueMinor = 0;
  for (const [index, item] of purchases.entries()) {
    const label = "Purchase row " + (index + 1);
    checkProduct(item, label); checkLocation(item, label); checkDate(item?.at??item?.createdAt,label,blockers);
    const quantity=positiveQuantity(item?.qty ?? item?.quantity, label, blockers);
    const price = amount(item?.unitPrice ?? item?.unitCost, label + " unit cost", blockers, true);
    if(price!==null&&quantity!==null){
      const lineValue=price*quantity;
      if(!Number.isSafeInteger(lineValue))blockers.push(label+" line value exceeds the safe invoice amount.");
      else {purchaseValueMinor+=lineValue;if(!Number.isSafeInteger(purchaseValueMinor))blockers.push("Total purchase value exceeds the safe migration amount.");}
    }
    const purchaseGst = Number(item?.gstPercent ?? item?.gstRate ?? 0);
    if (!Number.isFinite(purchaseGst) || purchaseGst < 0 || purchaseGst > 100) blockers.push(label + " has an invalid GST percentage.");
    checkBatch(item?.batchId, label);
    if (item?.supplierId && suppliers.size && !suppliers.has(text(item.supplierId))) blockers.push(label + " references unknown supplier " + item.supplierId + ".");
    if (item?.purchaseId && !purchaseIds.has(text(item.purchaseId))) blockers.push(label + " references unknown purchase " + item.purchaseId + ".");
  }

  let salesValueMinor = 0;
  let salesInvoiceTotalMinor = 0;
  const soldImeis = new Set();
  for (const [index, sale] of sales.entries()) {
    const label = "Sale " + (text(sale?.invoiceNo) || text(sale?.id) || (index + 1));
    checkLocation(sale, label); checkDate(sale?.at??sale?.createdAt,label,blockers);
    const storedTotal=amount(sale?.total,label+" total",blockers);
    if(storedTotal!==null){salesInvoiceTotalMinor+=storedTotal;if(!Number.isSafeInteger(salesInvoiceTotalMinor))blockers.push("Total legacy sales invoice value exceeds the safe migration amount.");}
    const items = rows(sale?.items);
    if (!items.length) blockers.push(label + " has no sale items.");
    for (const [itemIndex, item] of items.entries()) {
      const itemLabel = label + " item " + (itemIndex + 1);
      checkProduct(item, itemLabel);
      const qty = positiveQuantity(item?.qty ?? item?.quantity, itemLabel, blockers);
      const price = amount(item?.unitPrice, itemLabel + " unit price", blockers, true);
      if(qty!==null&&price!==null){
        const lineValue=qty*price;
        if(!Number.isSafeInteger(lineValue))blockers.push(itemLabel+" line value exceeds the safe invoice amount.");
        else {salesValueMinor+=lineValue;if(!Number.isSafeInteger(salesValueMinor))blockers.push("Total legacy sales line value exceeds the safe migration amount.");}
      }
      if(item?.amount!==undefined&&item?.amount!==null&&item?.amount!==""){
        const storedLineAmount=amount(item.amount,itemLabel+" amount",blockers,true);
        if(qty!==null&&price!==null&&storedLineAmount!==null&&storedLineAmount!==qty*price)blockers.push(itemLabel+" amount does not match quantity multiplied by unit price.");
      }
      for (const allocation of rows(item?.batchAllocations ?? item?.costLayers)) checkBatch(allocation?.batchId, itemLabel);
      const itemImei = item?.imei ?? item?.IMEI;
      if (itemImei) {
        const normalizedImei = text(itemImei).replace(/\s/g, "");
        if (!/^\d{15}$/.test(normalizedImei)) blockers.push(itemLabel + " has an invalid IMEI.");
        if (qty !== null && qty !== 1) blockers.push(itemLabel + " has an IMEI but quantity is not exactly one.");
        if (soldImeis.has(normalizedImei)) blockers.push(itemLabel + " duplicates an IMEI already used in sales history.");
        soldImeis.add(normalizedImei);
      }
      const itemGst = Number(item?.gstRate ?? item?.gstPercent ?? sale?.defaultGstRate ?? 0);
      if (!Number.isFinite(itemGst) || itemGst < 0 || itemGst > 100) blockers.push(itemLabel + " has an invalid GST percentage.");
    }
    const storedValues={};
    for (const field of ["subtotal","discount","gstAmount","taxableTotal","total"]) {
      if(sale?.[field]!==undefined)storedValues[field]=amount(sale[field],label+" "+field,blockers);
    }
    try{
      const calculated=calculateLegacySaleTotals(sale);
      for(const [field,expected] of [["subtotal",calculated.subtotalMinor],["discount",calculated.discountMinor],["gstAmount",calculated.gstMinor],["taxableTotal",calculated.taxableTotalMinor],["total",calculated.totalMinor]]){
        if(storedValues[field]!==undefined&&storedValues[field]!==expected)blockers.push(label+" "+field+" does not reconcile with its item prices, discount and GST treatment.");
      }
    }catch(error){blockers.push(label+" cannot be reconciled: "+error.message);}
    if (sale?.total === undefined && sale?.subtotal === undefined) warnings.push(label + " has no stored total; the amount must be recalculated from its source items and discounts.");
  }

  const returnedBySaleItem=new Map();
  for (const [index, record] of rows(data.returns).entries()) {
    const label = "Return row " + (index + 1);
    checkProduct(record, label); checkLocation(record, label); checkDate(record?.at??record?.createdAt,label,blockers);
    const returnImei = record?.imei ?? record?.IMEI;
    const returnQuantity=positiveQuantity(record?.qty ?? record?.quantity ?? (returnImei ? 1 : null), label, blockers);
    if (record?.type === "customer") {
      const returnCondition=String(record?.condition??record?.itemCondition??"good").toLowerCase();
      if(!["good","damaged"].includes(returnCondition))blockers.push(label+" has an invalid customer return condition.");
      let sale=null,itemIndex=-1;
      if (returnImei) {
        const normalizedImei=text(returnImei).replace(/\s/g,"");
        const matches=[];
        for(const sourceSale of sales){
          rows(sourceSale?.items).forEach((item,itemPosition)=>{
            if(String(item?.imei??item?.IMEI??"").replace(/\s/g,"")===normalizedImei)matches.push({sale:sourceSale,itemIndex:itemPosition});
          });
        }
        if(matches.length!==1)blockers.push(label+(matches.length?" references an IMEI that is ambiguous in sales history.":" references an IMEI that is not present in sales history."));
        else {sale=matches[0].sale;itemIndex=matches[0].itemIndex;}
        if(returnQuantity!==null&&returnQuantity!==1)blockers.push(label+" has an IMEI but quantity is not exactly one.");
      } else {
        if (!saleIds.has(text(record.saleId))) blockers.push(label + " references unknown original sale " + text(record.saleId) + ".");
        sale=sales.find(s=>text(s?.id)===text(record.saleId))||null;
        if (!Number.isSafeInteger(Number(record.saleItemIndex)) || Number(record.saleItemIndex) < 0 || Number(record.saleItemIndex)>=rows(sale?.items).length) {
          blockers.push(label + " has an invalid original sale item index.");
          sale=null;
        } else itemIndex=Number(record.saleItemIndex);
      }
      if(sale&&itemIndex>=0){
        const originalItem=rows(sale.items)[itemIndex];
        if(text(record.productId)!==text(originalItem?.productId))blockers.push(label+" product does not match its original sale item.");
        const key=JSON.stringify([text(sale.id),itemIndex]);
        returnedBySaleItem.set(key,(returnedBySaleItem.get(key)||0)+(returnQuantity||0));
      }
    }
    if (record?.purchaseId && !purchaseIds.has(text(record.purchaseId))) blockers.push(label + " references unknown purchase " + record.purchaseId + ".");
    checkBatch(record?.batchId, label);
    for (const allocation of rows(record?.batchAllocations ?? record?.originalCostLayers)) checkBatch(allocation?.batchId, label);
  }
  for(const [key,returnedQuantity] of returnedBySaleItem){
    const [saleId,itemIndex]=JSON.parse(key);
    const sale=sales.find(item=>text(item?.id)===saleId),soldQuantity=Number(rows(sale?.items)[itemIndex]?.qty??rows(sale?.items)[itemIndex]?.quantity);
    if(returnedQuantity>soldQuantity)blockers.push("Customer returns exceed the quantity sold for sale "+saleId+" item "+(itemIndex+1)+".");
  }

  for (const field of ["damages", "transfers", "stockOuts", "adjustments"]) {
    for (const [index, record] of rows(data[field]).entries()) {
      const label = field + " row " + (index + 1);
      checkDate(record?.at??record?.createdAt,label,blockers);
      checkProduct(record, label);
      if (field !== "transfers" || record?.location) checkLocation(record, label);
      if (record?.qty !== undefined || record?.quantity !== undefined) positiveQuantity(record.qty ?? record.quantity, label, blockers);
      if(field==="adjustments"){
        const before=Number(record?.before),after=Number(record?.after);
        if(!Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(after)||after<0)blockers.push(label+" has invalid before/after stock quantities.");
      }
      checkBatch(record?.batchId, label);
      for (const allocation of rows(record?.batchAllocations ?? record?.costLayers)) checkBatch(allocation?.batchId, label);
      if (field === "transfers") {
        const from = text(record?.from), to = text(record?.to);
        if (!from || !to || from.toLowerCase() === to.toLowerCase()) blockers.push(label + " has an invalid from/to location pair.");
        for (const name of [from, to]) if (name && locations.size && !locations.has(name.toLowerCase())) blockers.push(label + " references unknown transfer location " + name + ".");
      }
    }
  }
  for (const [index, payment] of rows(data.supplierPayments).entries()) {
    const label = "Supplier payment row " + (index + 1);
    amount(payment?.amount, label + " amount", blockers, true); checkDate(payment?.at??payment?.createdAt,label,blockers);
    if (payment?.supplierId && suppliers.size && !suppliers.has(text(payment.supplierId))) blockers.push(label + " references unknown supplier " + payment.supplierId + ".");
  }
  for (const [index, record] of rows(data.purchaseReturns).entries()) {
    const label = "Purchase return row " + (index + 1);
    checkProduct(record, label); checkLocation(record, label); checkDate(record?.at??record?.createdAt,label,blockers);
    positiveQuantity(record?.qty ?? record?.quantity ?? (record?.imei ? 1 : null), label, blockers);
    if (record?.purchaseId && !purchaseIds.has(text(record.purchaseId))) blockers.push(label + " references unknown purchase " + record.purchaseId + ".");
    if (record?.supplierId && suppliers.size && !suppliers.has(text(record.supplierId))) blockers.push(label + " references unknown supplier " + record.supplierId + ".");
    checkBatch(record?.batchId, label);
  }

  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    counts: {
      purchases: purchases.length, purchaseItems: purchases.length,
      sales: sales.length, saleItems: sales.reduce((n, sale) => n + rows(sale?.items).length, 0),
      returns: rows(data.returns).length, damages: rows(data.damages).length,
      transfers: rows(data.transfers).length, stockOuts: rows(data.stockOuts).length,
      adjustments: rows(data.adjustments).length, supplierPayments: rows(data.supplierPayments).length,
      purchaseReturns: rows(data.purchaseReturns).length
    },
    sourceTotals: { purchaseLineValueMinor: purchaseValueMinor, saleLineValueMinor: salesValueMinor, salesInvoiceTotalMinor },
    note: "Read-only transaction preflight only. Source transaction rows are not imported or changed; sales and purchase totals must be reconciled against original invoices before activation."
  };
}

module.exports = { planLegacyTransactions };
