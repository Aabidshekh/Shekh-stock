const { createHash } = require("node:crypto");
const { createLegacyImportId } = require("./archive-legacy.cjs");
const { moneyToMinor } = require("./preview-legacy-migration.cjs");
const { planLegacyTransactions } = require("./plan-legacy-transactions.cjs");
const { calculateLegacySaleTotals } = require("./legacy-sale-totals.cjs");
function rows(v){return Array.isArray(v)?v:[]}
function recordLocation(v){return v?.location??v?.shop??v?.godown??""}
function stable(prefix,value){return prefix+"-"+createHash("sha256").update(String(value)).digest("hex").slice(0,24)}
function minor(value,fallback=0){if(value===undefined||value===null||value==="")return fallback;const n=moneyToMinor(value);if(n===null)throw new Error("Legacy transaction contains an invalid money value.");return n}
function timestamp(value){if(!value)return null;const d=new Date(value);if(Number.isNaN(d.getTime()))throw new Error("Legacy transaction contains an invalid date.");return d.toISOString()}
function resolveLocationId(db,name){return db.prepare("SELECT id FROM locations WHERE lower(name)=lower(?)").get(String(name||""))?.id}
function planLegacyTransactionImport(db,data){
 const plan=planLegacyTransactions(data),blockers=[...plan.blockers],importId=createLegacyImportId(data);
 const existing=db.prepare("SELECT source_hash,details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='transactions'").get(importId);
 if(existing)return {...plan,ready:true,blockers:[],importId,replayed:true,counts:JSON.parse(existing.details_json||"{}")};
 const catalog=db.prepare("SELECT 1 FROM legacy_normalization_phases WHERE import_id=? AND phase='catalog'").get(importId);
 const stock=db.prepare("SELECT 1 FROM legacy_normalization_phases WHERE import_id=? AND phase='stock'").get(importId);
 if(!catalog)blockers.push("Stage the matching catalog before importing transaction history.");
 if(!stock)blockers.push("Stage and reconcile the matching stock before importing transaction history.");
 const invoiceNos=new Set();
 for(const s of rows(data.sales)){
  const n=String(s.invoiceNo||s.invoiceNumber||"").trim();
  if(n&&invoiceNos.has(n))blockers.push("Duplicate legacy invoice number: "+n);
  if(n)invoiceNos.add(n);
  if(n&&db.prepare("SELECT id FROM sales WHERE invoice_number=?").get(n))blockers.push("Invoice number already exists in SQLite: "+n);
 }
 for(const p of rows(data.purchases)){
  const id=String(p?.id||"").trim();
  if(id&&db.prepare("SELECT id FROM purchases WHERE legacy_source_id=?").get(id))blockers.push("Purchase source ID already exists in SQLite: "+id);
 }
 for(const s of rows(data.sales)){
  const id=String(s?.id||"").trim();
  if(id&&db.prepare("SELECT id FROM sales WHERE legacy_source_id=?").get(id))blockers.push("Sale source ID already exists in SQLite: "+id);
 }
 return {...plan,ready:blockers.length===0,blockers,importId};
}
function migrateLegacyTransactions(db,data,actorUserId=null){
 const plan=planLegacyTransactionImport(db,data);
 if(plan.replayed)return {success:true,replayed:true,importId:plan.importId,counts:plan.counts};
 if(!plan.ready)throw new Error("Legacy transaction migration is blocked: "+plan.blockers.join(" "));
 const importId=plan.importId,sourceHash=importId;
 const run=db.transaction(()=>{
  const insertPurchase=db.prepare("INSERT INTO purchases(id,purchase_number,location_id,supplier_id,supplier_name,subtotal_minor,tax_minor,total_minor,status,created_by,created_at,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,'received',?,COALESCE(?,CURRENT_TIMESTAMP),?,?)");
  const insertPurchaseItem=db.prepare("INSERT INTO purchase_items(id,purchase_id,product_id,batch_id,quantity,unit_cost_minor,gst_percent,line_total_minor,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?)");
  const locationId=name=>db.prepare("SELECT id FROM locations WHERE lower(name)=lower(?)").get(String(name||""))?.id;
  let purchaseLineValueMinor=0,purchaseTotalMinor=0;
  for(const [i,p] of rows(data.purchases).entries()){
   const productId=String(p.productId),loc=locationId(p.location||p.shop||p.godown),qty=Number(p.qty??p.quantity),cost=minor(p.unitPrice??p.unitCost),gst=Number(p.gstPercent??p.gstRate??0);
   const line=qty*cost,tax=Math.round(line*gst/100),sourceId=String(p.id),purchaseId=stable("legacy-purchase",sourceId),purchaseNumber="LEGACY-PO-"+createHash("sha256").update(sourceId).digest("hex").slice(0,12).toUpperCase();
   const batchId=p.batchId&&db.prepare("SELECT id FROM batches WHERE id=?").get(String(p.batchId))?String(p.batchId):null;
   const supplierName=String(p.supplier||p.supplierName||"").trim();
   let supplierId=null;
   if(p.supplierId){
    supplierId=db.prepare("SELECT id FROM suppliers WHERE id=? OR legacy_source_id=?").get(String(p.supplierId),String(p.supplierId))?.id||null;
   }
   if(!supplierId&&supplierName){
    supplierId=db.prepare("SELECT id FROM suppliers WHERE is_active=1 AND lower(trim(name))=lower(trim(?)) ORDER BY created_at LIMIT 1").get(supplierName)?.id||null;
    if(!supplierId){supplierId=stable("legacy-supplier",supplierName.toLowerCase());db.prepare("INSERT OR IGNORE INTO suppliers(id,name,legacy_source_id) VALUES (?,?,?)").run(supplierId,supplierName,String(p.supplierId||sourceId));}
   }
   insertPurchase.run(purchaseId,purchaseNumber,loc,supplierId,supplierName,line,tax,line+tax,null,timestamp(p.at||p.createdAt),sourceId,JSON.stringify({reference:p.reference||"",supplierId,staff:p.staff||"",source:p}));
   insertPurchaseItem.run(stable("legacy-purchase-item",sourceId),purchaseId,productId,batchId,qty,cost,gst,line,sourceId,JSON.stringify({source:p,batchId}));
   purchaseLineValueMinor+=line;purchaseTotalMinor+=line+tax;
  }
  const insertSale=db.prepare("INSERT INTO sales(id,invoice_number,location_id,customer_name,customer_phone,subtotal_minor,discount_minor,tax_minor,total_minor,taxable_total_minor,status,created_by,created_at,completed_at,legacy_source_id,legacy_metadata_json,invoice_type,seller_gstin_snapshot,seller_state_code,customer_state_code,payment_method,payment_reference) VALUES (?,?,?,?,?,?,?,?,?,?,'draft',?,COALESCE(?,CURRENT_TIMESTAMP),COALESCE(?,CURRENT_TIMESTAMP),?,?,?,?,?,?,?,?)");
  const insertSaleItem=db.prepare("INSERT INTO sale_items(id,sale_id,product_id,device_id,quantity,unit_price_minor,unit_cost_minor,gst_percent,line_total_minor,taxable_line_minor,cost_status,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
  let saleLineValueMinor=0,salesTotalMinor=0,salesTaxableTotalMinor=0,saleTaxableLineMinor=0;
  for(const [i,s] of rows(data.sales).entries()){
   const sourceId=String(s.id),saleId=stable("legacy-sale",sourceId),invoice=String(s.invoiceNo||s.invoiceNumber||("LEGACY-"+sourceId));
   const loc=locationId(s.location||s.shop||s.godown),items=rows(s.items);
   const saleTotals=calculateLegacySaleTotals(s);
   const lines=items.map(item=>{
    const qty=Number(item.qty??item.quantity),price=minor(item.unitPrice),line=qty*price,gst=Number(item.gstRate??item.gstPercent??s.defaultGstRate??0);
    const costLayers=rows(item.costLayers||item.batchAllocations);
    const known=costLayers.length&&costLayers.every(x=>x.costVerified&&x.unitCost!==null&&x.unitCost!==undefined);
    const explicitCost=item.costOfGoodsSold!==undefined&&item.costOfGoodsSold!==null;
    const costVerified=!!(known||(item.costVerified===true&&explicitCost));
    const cost=known?Math.round(costLayers.reduce((sum,x)=>sum+Number(x.qty)*minor(x.unitCost),0)/qty):explicitCost?Math.round(minor(item.costOfGoodsSold)/qty):0;
    return {item,qty,price,line,gst,cost,costVerified,costLayers};
   });
   const computedSubtotal=lines.reduce((n,x)=>n+x.line,0),subtotal=minor(s.subtotal,computedSubtotal),discount=minor(s.discount,saleTotals.discountMinor),tax=minor(s.gstAmount,saleTotals.gstMinor),total=minor(s.total,saleTotals.totalMinor),at=timestamp(s.at||s.createdAt);
   const sourceInvoiceType=String(s.invoiceType||"").toLowerCase(),invoiceType=sourceInvoiceType==="gst"?"gst":sourceInvoiceType==="non_gst"||sourceInvoiceType==="non-gst"?"non_gst":"legacy";
   const sellerGstin=invoiceType==="gst"?String(s.gstin||"").trim().toUpperCase():null;
   insertSale.run(saleId,invoice,loc,String(s.customer||""),String(s.phone||""),subtotal,discount,tax,total,saleTotals.taxableTotalMinor,null,at,at,sourceId,JSON.stringify({staff:s.staff||"",payment:s.payment||"",invoiceType:s.invoiceType||"non-gst",gstin:s.gstin||"",customerState:s.customerState||"",sellerState:s.sellerState||"",source:s}),invoiceType,sellerGstin,s.sellerState||null,s.customerState||null,s.payment||null,s.paymentReference||null);
   for(const [j,x] of lines.entries()){
    const item=x.item,imei=String(item.imei||item.IMEI||"").replace(/\s/g,""),deviceId=(item.deviceId&&db.prepare("SELECT id FROM devices WHERE id=?").get(String(item.deviceId))?String(item.deviceId):null)||(imei?db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)?.id:null);
    const lineTax=saleTotals.lineDetails[j]?.taxMinor??0,lineTotal=saleTotals.lineDetails[j]?.totalMinor??x.line,taxableLine=saleTotals.lineDetails[j]?.taxableMinor??x.line;
    const layers=x.costLayers;
    insertSaleItem.run(stable("legacy-sale-item",sourceId+":"+j),saleId,String(item.productId),deviceId,x.qty,x.price,x.cost,x.gst,lineTotal,taxableLine,x.costVerified?"verified":"unverified",sourceId+":"+j,JSON.stringify({imei:imei||null,costVerified:x.costVerified,costLayers:layers,source:item}));
    saleLineValueMinor+=x.line;saleTaxableLineMinor+=taxableLine;
   }
   db.prepare("UPDATE sales SET status='completed' WHERE id=?").run(saleId);
   salesTotalMinor+=total;salesTaxableTotalMinor+=saleTotals.taxableTotalMinor;
  }
  const insertPayment=db.prepare("INSERT INTO supplier_payments(id,supplier_id,supplier_name_snapshot,amount_minor,payment_mode,reference,note,created_by,legacy_source_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))");
  for(const p of rows(data.supplierPayments)){
   const sourceId=String(p.id),supplierId=p.supplierId&&db.prepare("SELECT id FROM suppliers WHERE id=?").get(String(p.supplierId))?String(p.supplierId):null;
   insertPayment.run(stable("legacy-supplier-payment",sourceId),supplierId,String(p.supplier||p.supplierName||""),minor(p.amount),String(p.mode||""),String(p.reference||""),String(p.note||""),null,sourceId,timestamp(p.at||p.createdAt));
  }

  const insertCustomerReturn=db.prepare("INSERT INTO sale_returns(id,return_number,sale_id,location_id,reason,created_by,created_at,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP),?,?)");
  const insertCustomerReturnItem=db.prepare("INSERT INTO sale_return_items(id,return_id,sale_item_id,product_id,device_id,quantity,unit_cost_minor,item_condition,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?)");
  const insertReturnedDamage=db.prepare("INSERT INTO damage_records(id,damage_number,location_id,product_id,device_id,quantity,unit_cost_minor,reason,created_by,created_at,legacy_source_id,legacy_metadata_json,sale_return_id,sale_return_item_id) VALUES (?,?,?,?,?,?,?,?,NULL,COALESCE(?,CURRENT_TIMESTAMP),?,?,?,?)");
  let customerReturns=0,customerReturnItems=0;
  for(const r of rows(data.returns).filter(x=>x?.type==="customer")){
   let saleSourceId=String(r.saleId||""),itemIndex=Number(r.saleItemIndex);
   const returnImei=r.imei||r.IMEI;
   if(returnImei){
    const found=rows(data.sales).map((sale,index)=>({sale,index,itemIndex:rows(sale.items).findIndex(item=>String(item?.imei||item?.IMEI||"").replace(/\s/g,"")===String(returnImei).replace(/\s/g,""))})).find(x=>x.itemIndex>=0);
    if(!found)throw new Error("Customer return IMEI could not be mapped to its original sale.");
    saleSourceId=String(found.sale.id);itemIndex=found.itemIndex;
   }
   const saleItemId=stable("legacy-sale-item",saleSourceId+":"+itemIndex);
   const original=db.prepare("SELECT id,product_id,device_id,unit_cost_minor FROM sale_items WHERE id=?").get(saleItemId);
   if(!original)throw new Error("Customer return could not be linked to its original invoice item.");
   const location=locationId(recordLocation(r)),returnId=stable("legacy-sale-return",r.id),number="LEGACY-RET-"+createHash("sha256").update(String(r.id)).digest("hex").slice(0,12).toUpperCase();
   insertCustomerReturn.run(returnId,number,stable("legacy-sale",saleSourceId),location,String(r.note||r.condition||""),null,timestamp(r.at),String(r.id),JSON.stringify(r));
   const condition=String(r.condition||r.itemCondition||"good").toLowerCase()==="damaged"?"damaged":"good";
   const returnItemId=stable("legacy-sale-return-item",r.id),returnQuantity=Number(r.qty??r.quantity??1);
   insertCustomerReturnItem.run(returnItemId,returnId,original.id,original.product_id,original.device_id,returnQuantity,original.unit_cost_minor,condition,String(r.id),JSON.stringify({imei:r.imei||r.IMEI||null,condition,source:r}));
   if(condition==="damaged"){
    const damageId=stable("legacy-return-damage",r.id);
    insertReturnedDamage.run(damageId,"LEGACY-RD-"+createHash("sha256").update(String(r.id)).digest("hex").slice(0,12).toUpperCase(),location,original.product_id,original.device_id,returnQuantity,original.unit_cost_minor,"Customer return damaged: "+String(r.note||"Item received damaged"),timestamp(r.at),"customer-return:"+String(r.id),JSON.stringify({sourceReturnId:r.id,source:r}),returnId,returnItemId);
   }
   customerReturns++;customerReturnItems++;
  }

  const insertDamage=db.prepare("INSERT INTO damage_records(id,damage_number,location_id,product_id,device_id,quantity,unit_cost_minor,reason,created_by,created_at,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP),?,?)");
  for(const d of rows(data.damages)){
   const qty=Number(d.qty??d.quantity),layers=rows(d.costLayers),verified=layers.length&&layers.every(x=>x.costVerified&&x.unitCost!==null&&x.unitCost!==undefined);
   const totalCost=d.lossValue!==undefined&&d.lossValue!==null?minor(d.lossValue):verified?layers.reduce((n,x)=>n+Number(x.qty)*minor(x.unitCost),0):0;
   const unitCost=qty>0?Math.round(totalCost/qty):0,sourceId=String(d.id);
   insertDamage.run(stable("legacy-damage",sourceId),"LEGACY-DMG-"+createHash("sha256").update(sourceId).digest("hex").slice(0,12).toUpperCase(),locationId(recordLocation(d)),String(d.productId),null,qty,unitCost,String(d.reason||d.company||""),null,timestamp(d.at),sourceId,JSON.stringify(d));
  }

  const insertTransfer=db.prepare("INSERT INTO transfers(id,transfer_number,from_location_id,to_location_id,status,requested_by,dispatched_by,received_by,created_at,dispatched_at,received_at,note,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,'received',NULL,NULL,NULL,COALESCE(?,CURRENT_TIMESTAMP),COALESCE(?,CURRENT_TIMESTAMP),COALESCE(?,CURRENT_TIMESTAMP),?,?,?)");
  const insertTransferItem=db.prepare("INSERT INTO transfer_items(id,transfer_id,product_id,requested_quantity,dispatched_quantity,received_quantity,unit_cost_minor,batch_layers_json,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?)");
  for(const t of rows(data.transfers)){
   const sourceId=String(t.id),transferId=stable("legacy-transfer",sourceId),qty=Number(t.qty??t.quantity),layers=rows(t.batchAllocations),cost=layers.length?Math.round(layers.reduce((n,x)=>n+Number(x.qty)*minor(x.unitCost),0)/qty):0,at=timestamp(t.at);
   insertTransfer.run(transferId,"LEGACY-TR-"+createHash("sha256").update(sourceId).digest("hex").slice(0,12).toUpperCase(),locationId(t.from),locationId(t.to),at,at,at,String(t.note||""),sourceId,JSON.stringify(t));
   insertTransferItem.run(stable("legacy-transfer-item",sourceId),transferId,String(t.productId),qty,qty,qty,cost,JSON.stringify(layers),sourceId,JSON.stringify({imei:t.imei||null,batchId:t.batchId||null,staff:t.staff||"",source:t}));
  }

  const insertStockOut=db.prepare("INSERT INTO stock_outs(id,location_id,reason,note,removal_method,created_by,created_at,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,NULL,COALESCE(?,CURRENT_TIMESTAMP),?,?)");
  const insertStockOutItem=db.prepare("INSERT INTO stock_out_items(id,stock_out_id,product_id,quantity,device_id,cost_layers_json,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?)");
  for(const o of rows(data.stockOuts)){
   const sourceId=String(o.id),outId=stable("legacy-stock-out",sourceId),imei=String(o.imei||o.IMEI||"").replace(/\s/g,""),deviceId=imei?db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)?.id:null;
   insertStockOut.run(outId,locationId(recordLocation(o)),String(o.reason||""),String(o.note||""),String(o.method||""),timestamp(o.at),sourceId,JSON.stringify(o));
   insertStockOutItem.run(stable("legacy-stock-out-item",sourceId),outId,String(o.productId),Number(o.qty??o.quantity),deviceId,JSON.stringify(rows(o.costLayers)),sourceId,JSON.stringify({imei:imei||null,staff:o.staff||"",source:o}));
  }

  const insertAdjustment=db.prepare("INSERT INTO stock_adjustments(id,location_id,reason,note,created_by,created_at,legacy_source_id,legacy_metadata_json) VALUES (?,?,?, ?,NULL,COALESCE(?,CURRENT_TIMESTAMP),?,?)");
  const insertAdjustmentItem=db.prepare("INSERT INTO stock_adjustment_items(id,adjustment_id,product_id,quantity_before,quantity_after,quantity_delta,batch_id,cost_layers_json,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?)");
  for(const a of rows(data.adjustments)){
   const sourceId=String(a.id),adjustmentId=stable("legacy-adjustment",sourceId),before=Number(a.before),after=Number(a.after),batchId=a.selectedBatchId||a.addedBatchId||null;
   insertAdjustment.run(adjustmentId,locationId(recordLocation(a)),String(a.reason||""),String(a.note||""),timestamp(a.at),sourceId,JSON.stringify(a));
   insertAdjustmentItem.run(stable("legacy-adjustment-item",sourceId),adjustmentId,String(a.productId),before,after,after-before,batchId&&db.prepare("SELECT id FROM batches WHERE id=?").get(String(batchId))?String(batchId):null,JSON.stringify(rows(a.costLayers)),sourceId,JSON.stringify({items:a.items||[],staff:a.staff||"",source:a}));
  }

  const insertPurchaseReturn=db.prepare("INSERT INTO purchase_returns(id,return_number,purchase_id,supplier_id,supplier_name_snapshot,location_id,reason,reference,created_by,legacy_source_id,created_at,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP),?)");
  const insertPurchaseReturnItem=db.prepare("INSERT INTO purchase_return_items(id,purchase_return_id,purchase_item_id,batch_id,product_id,device_id,quantity,unit_cost_minor,legacy_source_id,legacy_metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?)");
  for(const r of rows(data.purchaseReturns)){
   const sourceId=String(r.id),returnId=stable("legacy-purchase-return",sourceId),purchaseId=r.purchaseId?stable("legacy-purchase",String(r.purchaseId)):null,supplierId=r.supplierId&&db.prepare("SELECT id FROM suppliers WHERE id=?").get(String(r.supplierId))?String(r.supplierId):null;
   const batchId=r.batchId&&db.prepare("SELECT id FROM batches WHERE id=?").get(String(r.batchId))?String(r.batchId):null;
   const purchaseItemId=r.purchaseId?stable("legacy-purchase-item",String(r.purchaseId)):null;
   const cost=r.unitCost===undefined||r.unitCost===null? (batchId?db.prepare("SELECT unit_cost_minor FROM batches WHERE id=?").get(batchId).unit_cost_minor:0):minor(r.unitCost);
   insertPurchaseReturn.run(returnId,"LEGACY-PR-"+createHash("sha256").update(sourceId).digest("hex").slice(0,12).toUpperCase(),purchaseId,supplierId,String(r.supplier||""),locationId(recordLocation(r)),String(r.reason||""),String(r.reference||""),null,sourceId,timestamp(r.at),JSON.stringify(r));
   const imei=String(r.imei||r.IMEI||"").replace(/\s/g,""),deviceId=imei?db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)?.id:null;
   insertPurchaseReturnItem.run(stable("legacy-purchase-return-item",sourceId),returnId,purchaseItemId,batchId,String(r.productId),deviceId,Number(r.qty??r.quantity??1),cost,sourceId,JSON.stringify({imei:imei||null,staff:r.staff||"",source:r}));
  }

  const insertArchive=db.prepare("INSERT INTO legacy_transaction_records(import_id,record_type,source_id,source_index,payload_json) VALUES (?,?,?,?,?)");
  let archivedRecords=0;
  const archiveTypes=new Set(["returns","damages","transfers","stockOuts","adjustments","purchaseReturns"]);
  for(const [type,value] of Object.entries(data)){
   if(!archiveTypes.has(type)||!Array.isArray(value))continue;
   value.forEach((record,index)=>{
    const id=record&&typeof record==="object"?String(record.id||record.imei||record.IMEI||""):String(index);
    archivedRecords+=insertArchive.run(importId,type,id,index,JSON.stringify(record)).changes;
   });
  }
  const sumQuantity=(items,getter)=>rows(items).reduce((total,item)=>total+Number(getter(item)||0),0);
  const purchaseQuantity=sumQuantity(data.purchases,p=>p.qty??p.quantity);
  const saleQuantity=rows(data.sales).reduce((total,s)=>total+sumQuantity(s.items,item=>item.qty??item.quantity),0);
  const customerReturnQuantity=sumQuantity(rows(data.returns).filter(x=>x?.type==="customer"),r=>r.qty??r.quantity??1);
  const damageQuantity=sumQuantity(data.damages,d=>d.qty??d.quantity);
  const transferQuantity=sumQuantity(data.transfers,t=>t.qty??t.quantity);
  const stockOutQuantity=sumQuantity(data.stockOuts,o=>o.qty??o.quantity);
  const adjustmentNetQuantity=sumQuantity(data.adjustments,a=>Number(a.after)-Number(a.before));
  const purchaseReturnQuantity=sumQuantity(data.purchaseReturns,r=>r.qty??r.quantity??1);
  const supplierPaymentAmountMinor=sumQuantity(data.supplierPayments,p=>minor(p.amount));
  const counts={purchases:rows(data.purchases).length,purchaseItems:rows(data.purchases).length,sales:rows(data.sales).length,saleItems:rows(data.sales).reduce((n,s)=>n+rows(s.items).length,0),supplierPayments:rows(data.supplierPayments).length,customerReturns,customerReturnItems,damagedReturnDamage:rows(data.returns).filter(r=>r?.type==="customer"&&String(r.condition||r.itemCondition||"good").toLowerCase()==="damaged").length,damages:rows(data.damages).length,transfers:rows(data.transfers).length,transferItems:rows(data.transfers).length,stockOuts:rows(data.stockOuts).length,stockOutItems:rows(data.stockOuts).length,adjustments:rows(data.adjustments).length,adjustmentItems:rows(data.adjustments).length,purchaseReturns:rows(data.purchaseReturns).length,purchaseReturnItems:rows(data.purchaseReturns).length,archivedRecords,purchaseLineValueMinor,purchaseTotalMinor,saleLineValueMinor,salesTotalMinor,salesTaxableTotalMinor,saleTaxableLineMinor,purchaseQuantity,saleQuantity,customerReturnQuantity,damageQuantity,transferQuantity,stockOutQuantity,adjustmentNetQuantity,purchaseReturnQuantity,supplierPaymentAmountMinor};
  db.prepare("INSERT INTO legacy_normalization_phases(import_id,phase,source_hash,record_count,details_json) VALUES (?,'transactions',?,?,?)").run(importId,sourceHash,counts.purchases+counts.sales+counts.supplierPayments+archivedRecords,JSON.stringify(counts));
  db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,details_json) VALUES (?,?,?,?,?)").run(stable("legacy-transaction-audit",importId),actorUserId,"legacy_transactions_staged","legacy_transactions",JSON.stringify({importId,counts,stockUnchanged:true}));
  return counts;
 });
 const counts=run();
 return {success:true,replayed:false,importId,counts,stockChanged:false};
}
function reconcileLegacyTransactions(db,data){
 const importId=createLegacyImportId(data),phase=db.prepare("SELECT details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='transactions'").get(importId);
 if(!phase)return {ready:false,imported:false,blockers:["Legacy transactions have not been staged."],counts:null};
 const counts=JSON.parse(phase.details_json||"{}"),blockers=[];
 const sourceIds={
  purchases:rows(data.purchases).map(x=>String(x.id)),purchaseItems:rows(data.purchases).map(x=>String(x.id)),
  sales:rows(data.sales).map(x=>String(x.id)),
  saleItems:rows(data.sales).flatMap(x=>rows(x.items).map((_,i)=>String(x.id)+":"+i)),
  supplierPayments:rows(data.supplierPayments).map(x=>String(x.id)),
  customerReturns:rows(data.returns).filter(x=>x?.type==="customer").map(x=>String(x.id)),
  customerReturnItems:rows(data.returns).filter(x=>x?.type==="customer").map(x=>String(x.id)),
   damagedReturnDamage:rows(data.returns).filter(x=>x?.type==="customer"&&String(x.condition||x.itemCondition||"good").toLowerCase()==="damaged").map(x=>"customer-return:"+String(x.id)),
  damages:rows(data.damages).map(x=>String(x.id)),transfers:rows(data.transfers).map(x=>String(x.id)),
  transferItems:rows(data.transfers).map(x=>String(x.id)),stockOuts:rows(data.stockOuts).map(x=>String(x.id)),
  stockOutItems:rows(data.stockOuts).map(x=>String(x.id)),adjustments:rows(data.adjustments).map(x=>String(x.id)),
  adjustmentItems:rows(data.adjustments).map(x=>String(x.id)),purchaseReturns:rows(data.purchaseReturns).map(x=>String(x.id)),
  purchaseReturnItems:rows(data.purchaseReturns).map(x=>String(x.id))
 };
 const countBySource=(table,key)=>{const ids=sourceIds[key];if(!ids.length)return 0;return db.prepare("SELECT COUNT(*) AS n FROM "+table+" WHERE legacy_source_id IN ("+ids.map(()=>"?").join(",")+")").get(...ids).n;};
 const sumBySource=(table,column,key)=>{const ids=sourceIds[key];if(!ids.length)return 0;return db.prepare("SELECT COALESCE(SUM("+column+"),0) AS n FROM "+table+" WHERE legacy_source_id IN ("+ids.map(()=>"?").join(",")+")").get(...ids).n;};
 const actual={
  purchases:countBySource("purchases","purchases"),purchaseItems:countBySource("purchase_items","purchaseItems"),
  sales:countBySource("sales","sales"),saleItems:countBySource("sale_items","saleItems"),
  supplierPayments:countBySource("supplier_payments","supplierPayments"),
  customerReturns:countBySource("sale_returns","customerReturns"),customerReturnItems:countBySource("sale_return_items","customerReturnItems"),damagedReturnDamage:countBySource("damage_records","damagedReturnDamage"),
  damages:countBySource("damage_records","damages"),transfers:countBySource("transfers","transfers"),transferItems:countBySource("transfer_items","transferItems"),
  stockOuts:countBySource("stock_outs","stockOuts"),stockOutItems:countBySource("stock_out_items","stockOutItems"),
  adjustments:countBySource("stock_adjustments","adjustments"),adjustmentItems:countBySource("stock_adjustment_items","adjustmentItems"),
  purchaseReturns:countBySource("purchase_returns","purchaseReturns"),purchaseReturnItems:countBySource("purchase_return_items","purchaseReturnItems"),
  archivedRecords:db.prepare("SELECT COUNT(*) AS n FROM legacy_transaction_records WHERE import_id=?").get(importId).n,
  purchaseQuantity:sumBySource("purchase_items","quantity","purchaseItems"),saleQuantity:sumBySource("sale_items","quantity","saleItems"),
  salesTaxableTotalMinor:sumBySource("sales","taxable_total_minor","sales"),saleTaxableLineMinor:sumBySource("sale_items","taxable_line_minor","saleItems"),
  customerReturnQuantity:sumBySource("sale_return_items","quantity","customerReturnItems"),damageQuantity:sumBySource("damage_records","quantity","damages"),
  transferQuantity:sumBySource("transfer_items","requested_quantity","transferItems"),stockOutQuantity:sumBySource("stock_out_items","quantity","stockOutItems"),
  adjustmentNetQuantity:sumBySource("stock_adjustment_items","quantity_delta","adjustmentItems"),
  purchaseReturnQuantity:sumBySource("purchase_return_items","quantity","purchaseReturnItems"),
  supplierPaymentAmountMinor:sumBySource("supplier_payments","amount_minor","supplierPayments")
 };
 for(const key of Object.keys(actual))if(actual[key]!==counts[key])blockers.push((["purchaseQuantity","saleQuantity","salesTaxableTotalMinor","saleTaxableLineMinor","customerReturnQuantity","damageQuantity","transferQuantity","stockOutQuantity","adjustmentNetQuantity","purchaseReturnQuantity","supplierPaymentAmountMinor"].includes(key)?"Imported "+key+" total mismatch: expected ":"Imported "+key+" count mismatch: expected ")+counts[key]+", found "+actual[key]+".");
 const saleLineValueMinor=sumBySource("sale_items","quantity*unit_price_minor","saleItems");
 const salesTotalMinor=sumBySource("sales","total_minor","sales");
 const purchaseTotalMinor=sumBySource("purchases","total_minor","purchases");
 const purchaseLineValueMinor=sumBySource("purchase_items","line_total_minor","purchaseItems");
 if(saleLineValueMinor!==counts.saleLineValueMinor)blockers.push("Imported sale line-value total does not match the legacy source.");
 if(salesTotalMinor!==counts.salesTotalMinor)blockers.push("Imported sales invoice total does not match the staged source total.");
 if(purchaseTotalMinor!==counts.purchaseTotalMinor)blockers.push("Imported purchase invoice total does not match the staged source total.");
 if(purchaseLineValueMinor!==counts.purchaseLineValueMinor)blockers.push("Imported purchase line-value total does not match the legacy source.");
 for(const sourcePurchase of rows(data.purchases)){
  const sourceId=String(sourcePurchase.id),staged=db.prepare("SELECT * FROM purchases WHERE legacy_source_id=?").get(sourceId);
  if(!staged)continue;
  try{
   const quantity=Number(sourcePurchase.qty??sourcePurchase.quantity),unitCost=minor(sourcePurchase.unitPrice??sourcePurchase.unitCost),gst=Number(sourcePurchase.gstPercent??sourcePurchase.gstRate??0),line=quantity*unitCost,tax=Math.round(line*gst/100);
   const expected={purchase_number:"LEGACY-PO-"+createHash("sha256").update(sourceId).digest("hex").slice(0,12).toUpperCase(),location_id:resolveLocationId(db,sourcePurchase.location||sourcePurchase.shop||sourcePurchase.godown),supplier_name:String(sourcePurchase.supplier||sourcePurchase.supplierName||""),subtotal_minor:line,tax_minor:tax,total_minor:line+tax,status:"received"};
   for(const [field,value] of Object.entries(expected))if(staged[field]!==value)blockers.push("Imported purchase "+sourceId+" field "+field+" does not match its source snapshot.");
   const stagedItem=db.prepare("SELECT * FROM purchase_items WHERE legacy_source_id=?").get(sourceId);
   if(stagedItem){
    const batchId=sourcePurchase.batchId&&db.prepare("SELECT id FROM batches WHERE id=?").get(String(sourcePurchase.batchId))?String(sourcePurchase.batchId):null;
    const expectedItem={product_id:String(sourcePurchase.productId),batch_id:batchId,quantity,unit_cost_minor:unitCost,gst_percent:gst,line_total_minor:line};
    for(const [field,value] of Object.entries(expectedItem))if(stagedItem[field]!==value)blockers.push("Imported purchase "+sourceId+" item field "+field+" does not match its source snapshot.");
   }
  }catch(error){blockers.push("Imported purchase "+sourceId+" could not be reconciled: "+error.message);}
 }
 for(const sourceSale of rows(data.sales)){
  const sourceId=String(sourceSale.id),staged=db.prepare("SELECT * FROM sales WHERE legacy_source_id=?").get(sourceId);
  if(!staged)continue;
  let expected;
  try{
   const totals=calculateLegacySaleTotals(sourceSale),invoiceType=String(sourceSale.invoiceType||"").toLowerCase()==="gst"?"gst":["non_gst","non-gst"].includes(String(sourceSale.invoiceType||"").toLowerCase())?"non_gst":"legacy";
   expected={invoice_number:String(sourceSale.invoiceNo||sourceSale.invoiceNumber||("LEGACY-"+sourceId)),location_id:resolveLocationId(db,sourceSale.location||sourceSale.shop||sourceSale.godown),customer_name:String(sourceSale.customer||""),customer_phone:String(sourceSale.phone||""),subtotal_minor:minor(sourceSale.subtotal,totals.subtotalMinor),discount_minor:minor(sourceSale.discount,totals.discountMinor),tax_minor:minor(sourceSale.gstAmount,totals.gstMinor),total_minor:minor(sourceSale.total,totals.totalMinor),taxable_total_minor:totals.taxableTotalMinor,invoice_type:invoiceType};
   for(const [field,value] of Object.entries(expected))if(staged[field]!==value)blockers.push("Imported invoice "+sourceId+" field "+field+" does not match its source snapshot.");
   const sourceItems=rows(sourceSale.items);
   for(let index=0;index<sourceItems.length;index++){
    const sourceItem=sourceItems[index],itemId=sourceId+":"+index,stagedItem=db.prepare("SELECT * FROM sale_items WHERE legacy_source_id=?").get(itemId),detail=totals.lineDetails[index];
    if(!stagedItem)continue;
    const quantity=Number(sourceItem.qty??sourceItem.quantity),costLayers=rows(sourceItem.costLayers||sourceItem.batchAllocations);
    const known=costLayers.length&&costLayers.every(layer=>layer.costVerified&&layer.unitCost!==null&&layer.unitCost!==undefined);
    const explicitCost=sourceItem.costOfGoodsSold!==undefined&&sourceItem.costOfGoodsSold!==null;
    const unitCost=known?Math.round(costLayers.reduce((sum,layer)=>sum+Number(layer.qty)*minor(layer.unitCost),0)/quantity):explicitCost?Math.round(minor(sourceItem.costOfGoodsSold)/quantity):0;
    const imei=String(sourceItem.imei||sourceItem.IMEI||"").replace(/\s/g,"");
    const deviceId=(sourceItem.deviceId&&db.prepare("SELECT id FROM devices WHERE id=?").get(String(sourceItem.deviceId))?String(sourceItem.deviceId):null)||(imei?db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)?.id:null)||null;
    const expectedItem={product_id:String(sourceItem.productId),device_id:deviceId,quantity,unit_price_minor:minor(sourceItem.unitPrice),unit_cost_minor:unitCost,gst_percent:Number(sourceItem.gstRate??sourceItem.gstPercent??sourceSale.defaultGstRate??0),line_total_minor:detail.totalMinor,taxable_line_minor:detail.taxableMinor,cost_status:known||(sourceItem.costVerified===true&&explicitCost)?"verified":"unverified"};
    for(const [field,value] of Object.entries(expectedItem))if(stagedItem[field]!==value)blockers.push("Imported invoice "+sourceId+" item "+(index+1)+" field "+field+" does not match its source snapshot.");
   }
  }catch(error){blockers.push("Imported invoice "+sourceId+" could not be reconciled: "+error.message);}
 }
 for(const sourceReturn of rows(data.returns).filter(item=>item?.type==="customer")){
  const sourceId=String(sourceReturn.id),condition=String(sourceReturn.condition||sourceReturn.itemCondition||"good").toLowerCase()==="damaged"?"damaged":"good";
  const item=db.prepare("SELECT * FROM sale_return_items WHERE legacy_source_id=?").get(sourceId);
  if(!item)continue;
  const expectedQuantity=Number(sourceReturn.qty??sourceReturn.quantity??1);
  if(item.item_condition!==condition)blockers.push("Imported customer return "+sourceId+" condition does not match its source snapshot.");
  if(item.quantity!==expectedQuantity)blockers.push("Imported customer return "+sourceId+" quantity does not match its source snapshot.");
  const damageSourceId="customer-return:"+sourceId,damage=db.prepare("SELECT * FROM damage_records WHERE legacy_source_id=?").get(damageSourceId);
  if(condition==="damaged"){
   if(!damage)blockers.push("Imported damaged customer return "+sourceId+" has no linked damage record.");
   else if(damage.sale_return_item_id!==item.id||damage.sale_return_id!==item.return_id||damage.quantity!==expectedQuantity)blockers.push("Imported damaged customer return "+sourceId+" damage linkage does not match its return item.");
  }else if(damage)blockers.push("Imported good customer return "+sourceId+" unexpectedly has a damage record.");
 }
 return {ready:blockers.length===0,imported:true,importId,blockers,counts,actual,saleLineValueMinor,salesTotalMinor,purchaseLineValueMinor,purchaseTotalMinor,stockChanged:false};
}
module.exports={planLegacyTransactionImport,migrateLegacyTransactions,reconcileLegacyTransactions};
