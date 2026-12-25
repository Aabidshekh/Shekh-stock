(function(root){
"use strict";
const HEADER=["Customer","Mobile","Date","Entry","Details","Location","Debit (INR)","Credit (INR)","Running Balance (INR)"];
function csvText(value){
 const raw=String(value??"");
 const safe=/^[\u0000-\u0020]*[=+\-@]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replace(/"/g,'""')+'"';
}
function rupees(minor){
 if(!Number.isSafeInteger(minor))throw new Error("Customer statement amount must be a safe integer number of paise.");
 return (minor/100).toFixed(2);
}
function buildCsv(statement){
 if(!statement||typeof statement!=="object"||!statement.customer||typeof statement.customer!=="object"||!Array.isArray(statement.entries)){
  throw new Error("A customer and statement entries are required for CSV export.");
 }
 const name=String(statement.customer.name??"").trim();
 if(!name)throw new Error("Customer name is required for statement export.");
 const phone=statement.customer.phone??"";
 const rows=[HEADER.join(",")];
 for(const entry of statement.entries){
  if(!entry||!["debit","credit"].includes(entry.direction))throw new Error("Customer statement entry has an invalid direction.");
  if(!Number.isSafeInteger(entry.amount_minor)||entry.amount_minor<=0)throw new Error("Customer statement entry has an invalid amount.");
  const balance=rupees(entry.running_balance_minor);
  const debit=entry.direction==="debit"?rupees(entry.amount_minor):"";
  const credit=entry.direction==="credit"?rupees(entry.amount_minor):"";
  const applied=(entry.allocation_references||[]).map(item=>(item.reference||"Account entry")+": "+rupees(item.amount_minor)+(item.location_name?" ("+item.location_name+")":"")).join("; ");
  const details=[entry.note||entry.reference,applied?"Applied: "+applied:""].filter(Boolean).join(" | ");
  rows.push([
   csvText(name),csvText(phone),csvText(entry.entry_date),csvText(String(entry.entry_type||"").replaceAll("_"," ")),
   csvText(details),csvText(entry.location_name||"All locations"),debit,credit,balance
  ].join(","));
 }
 return rows.join("\r\n");
}
root.shekhCustomerStatementExport=Object.freeze({buildCsv});
})(typeof window!=="undefined"?window:globalThis);
