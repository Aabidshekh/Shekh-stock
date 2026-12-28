(function(){
"use strict";
const $=id=>document.getElementById(id);
const style=document.createElement("style");
style.textContent=`
#customerAccounts .ca-page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:4px 0 18px}
#customerAccounts .ca-page-head .eyebrow{font-size:11px;font-weight:800;letter-spacing:.12em;color:#7652a6;margin:0 0 5px}
#customerAccounts .ca-page-head h2{margin:0 0 5px}
#customerAccounts .ca-two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#customerAccounts .ca-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#customerAccounts .ca-check-row{display:flex;align-items:center;gap:9px;margin:12px 0;font-weight:600}
#customerAccounts .ca-check-row input{width:auto;margin:0}
#customerAccounts .workspace-step-heading{margin-bottom:14px}
#customerAccounts .panel{min-width:0}
@media(max-width:760px){#customerAccounts .ca-two-col,#customerAccounts .ca-form-grid{grid-template-columns:1fr}}
#customerAccounts .ca-statement-print-heading h3{margin:0 0 4px}
#customerAccounts .ca-statement-print-heading p{margin:0 0 10px}
#customerAccounts .ca-statement-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
/* Customer directory + selected ledger workspace. Financial forms remain below and independent. */
@media(min-width:851px){
 #customerAccounts.active{display:grid!important;grid-template-columns:minmax(270px,.82fr) minmax(0,1.38fr);column-gap:16px;row-gap:14px;align-items:start}
 #customerAccounts>.ca-page-head{grid-column:1/-1!important;grid-row:1!important}
 #customerAccounts>.cards{grid-column:1/-1!important;grid-row:2!important;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
 #customerAccounts>#customerAgingPanel{grid-column:2!important;grid-row:8!important;align-self:start}
 #customerAccounts>#customerAccountsAccessPanel{grid-column:1/-1!important;grid-row:4!important}
 #customerAccounts>#customerAccountDirectoryPanel{grid-column:1!important;grid-row:5!important;align-self:start}
 #customerAccounts>#customerStatementPanel{grid-column:2!important;grid-row:5 / span 3!important;align-self:start}
 #customerAccounts>#customerAccountEntryForms{grid-column:1!important;grid-row:6!important;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
 #customerAccounts>#customerAccountPaymentForms{grid-column:1!important;grid-row:7!important;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
 #customerAccounts>.cards>.card{min-width:0}
 #customerAccounts>#customerAgingPanel .tablewrap{overflow-x:auto}
 #customerAccounts>#customerAgingPanel table{min-width:0;width:100%;table-layout:fixed}
 #customerAccounts>#customerStatementPanel .tablewrap{max-width:100%}
 #customerAccounts>#customerStatementPanel table{min-width:680px}
 #customerAccounts>#customerAccountDirectoryPanel .tablewrap{overflow-x:auto}
 #customerAccounts>#customerAccountDirectoryPanel table{width:100%!important;min-width:0!important;table-layout:fixed!important}
 #customerAccounts>#customerAccountDirectoryPanel th,#customerAccounts>#customerAccountDirectoryPanel td{padding:7px 4px;font-size:9px;white-space:normal;overflow-wrap:anywhere}
 #customerAccounts>#customerAccountDirectoryPanel th:nth-child(1),#customerAccounts>#customerAccountDirectoryPanel td:nth-child(1){width:20%}
 #customerAccounts>#customerAccountDirectoryPanel th:nth-child(2),#customerAccounts>#customerAccountDirectoryPanel td:nth-child(2){width:18%}
 #customerAccounts>#customerAccountDirectoryPanel th:nth-child(3),#customerAccounts>#customerAccountDirectoryPanel td:nth-child(3){width:12%}
 #customerAccounts>#customerAccountDirectoryPanel th:nth-child(4),#customerAccounts>#customerAccountDirectoryPanel td:nth-child(4){width:22%}
 #customerAccounts>#customerAccountDirectoryPanel th:nth-child(5),#customerAccounts>#customerAccountDirectoryPanel td:nth-child(5){width:28%}
 #customerAccounts>#customerAccountDirectoryPanel td:last-child button{min-width:0;padding:4px 5px;margin:2px;font-size:8px;white-space:normal}
}
@media(min-width:1121px){#customerAccounts>#customerAccountDirectoryPanel .tablewrap{overflow-x:visible}}
@media(min-width:851px) and (max-width:1120px){
 #customerAccounts{grid-template-columns:minmax(250px,.78fr) minmax(0,1.22fr)}
 #customerAccounts>.cards{grid-template-columns:repeat(3,minmax(0,1fr))}
 #customerAccounts>#customerAccountEntryForms,#customerAccounts>#customerAccountPaymentForms{grid-template-columns:1fr}
}
@media print{
 body{display:block!important;min-height:0!important;background:#fff!important;color:#111!important}
 #sidebar,header,nav{display:none!important}
 main{display:block!important;max-width:none!important;padding:0!important;margin:0!important}
 main>section{display:none!important}
 main>#customerAccounts{display:block!important}
 #customerAccounts>*:not(#customerStatementPanel){display:none!important}
 #customerStatementPanel{display:block!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important}
 #customerStatementPanel .workspace-step-heading,#customerStatementPanel .ca-statement-toolbar,#customerStatementPanel .ca-statement-filters,#customerStatementExportStatus{display:none!important}
 #customerStatementPrintHeading,#customerStatementPrintMeta{display:block!important}
 #customerStatementPanel .tablewrap{overflow:visible!important;border:0!important}
 #customerStatementPanel table{min-width:0!important;width:100%!important;color:#111!important}
 #customerStatementPanel th{position:static!important;background:#eee!important;color:#111!important}
 #customerStatementPanel td{color:#111!important}
}
`;
document.head.appendChild(style);
const money=minor=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format((Number(minor)||0)/100);
const today=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const key=()=>globalThis.crypto?.randomUUID?.()||("cust-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));
const text=(node,value)=>{if(node)node.textContent=String(value??"");};
const cell=(row,value)=>{const td=document.createElement("td");td.textContent=String(value??"");row.appendChild(td);return td;};
const setStatus=(id,message)=>text($(id),message);
let locations=[],customers=[],directoryCustomers=[],loading=false,currentLedger=null;
function setStatementPlaceholder(message){
 currentLedger=null;updateStatementActions();
 const invoiceBody=$("customerInvoiceBalanceRows");
 if(invoiceBody){invoiceBody.replaceChildren();const row=document.createElement("tr");cell(row,message).colSpan=6;invoiceBody.appendChild(row);}
 const ledgerBody=$("customerLedgerRows");
 if(ledgerBody){ledgerBody.replaceChildren();const row=document.createElement("tr");cell(row,message).colSpan=7;ledgerBody.appendChild(row);}
 text($("customerStatementPrintHeading"),"Customer Statement");
 text($("customerStatementPrintMeta"),message);
 setStatus("customerLedgerBalance",message);
}
function amountMinor(value){const n=Number(value);if(!Number.isFinite(n)||n<=0||n>Number.MAX_SAFE_INTEGER/100)throw new Error("Enter a valid amount greater than zero.");const minor=Math.round(n*100);if(!Number.isSafeInteger(minor)||minor<=0)throw new Error("Amount is outside the supported range.");return minor;}
function option(select,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;select.appendChild(o);}
function fillLocationSelect(id,includeAll=false){const el=$(id);if(!el)return;const old=el.value;el.replaceChildren();if(includeAll)option(el,"","All locations");else option(el,"","Select location");for(const l of locations)option(el,l.id,l.name+(l.type==="godown"?" · Godown":""));if([...el.options].some(o=>o.value===old))el.value=old;}
function fillCustomerSelect(id){const el=$(id);if(!el)return;const old=el.value;el.replaceChildren();option(el,"","Select customer");const choices=id==="customerLedgerCustomer"&&$("customerShowArchived")?.checked?directoryCustomers:customers;for(const c of choices.filter(c=>id==="customerLedgerCustomer"||Number(c.is_active)!==0))option(el,c.id,c.name+(c.phone?" · "+c.phone:"")+(Number(c.is_active)===0?" · Archived":""));if(choices.some(c=>c.id===old&&(id==="customerLedgerCustomer"||Number(c.is_active)!==0)))el.value=old;}
function setDates(){for(const id of ["customerUdhaarDate","customerPaymentDate","customerOpeningDate"]){const el=$(id);if(el&&!el.value)el.value=today();}}
function updateStatementActions(){const enabled=Boolean(currentLedger);for(const id of ["printCustomerStatement","exportCustomerStatementCsv"]){const button=$(id);if(button)button.disabled=!enabled;}}
function setOwnerAccess(){
 const panel=$("customerAccountsAccessPanel"),owner=window.shekhDesktopSession?.role==="owner";
 const available=typeof window.shekhDesktop?.getCustomerAccountSummary==="function";
 const toolbar=$("customerStatementToolbar");if(toolbar)toolbar.style.display=available&&owner?"flex":"none";
 if(panel){
  panel.style.display=available&&owner?"none":"block";
  const heading=panel.querySelector("h3"),description=panel.querySelector("p");
  if(heading)heading.textContent=available?"Owner access required":"Open the installed Windows app";
  if(description)description.textContent=available?"Customer financial records are restricted to the owner account.":"Customer Accounts connects to the encrypted local database in the installed Windows app. Demo preview does not connect to customer financial records.";
 }
 ["customerCreateForm","customerUdhaarForm","customerPaymentForm","customerOpeningForm","customerLedgerCustomer"].forEach(id=>{const el=$(id),panel=el?.closest(".panel");if(panel)panel.style.display=available&&owner?"":"none";});
 return available&&owner;
}
function renderCustomerRows(){
 const body=$("customerAccountRows");if(!body)return;body.replaceChildren();
 const q=($("customerAccountSearch")?.value||"").trim().toLowerCase();
 const rows=directoryCustomers.filter(c=>(c.name+" "+(c.phone||"")).toLowerCase().includes(q));
 for(const c of rows){
  const tr=document.createElement("tr");cell(tr,c.name+(Number(c.is_active)===0?" · Archived":""));cell(tr,c.phone||"—");cell(tr,c.entry_count);
  const balance=Number(c.balance_minor||0);cell(tr,balance>0?money(balance)+" Due":balance<0?money(-balance)+" Advance":"Settled");
  const action=cell(tr,"");const view=document.createElement("button");view.type="button";view.className="secondary";view.textContent="View Ledger";view.addEventListener("click",()=>{const select=$("customerLedgerCustomer");select.value=c.id;void renderLedger();});action.appendChild(view);
  if(Number(c.is_active)!==0){const edit=document.createElement("button");edit.type="button";edit.className="secondary";edit.textContent="Edit";edit.addEventListener("click",()=>openCustomerEdit(c));action.appendChild(edit);
   const archive=document.createElement("button");archive.type="button";archive.className="secondary";archive.textContent="Archive";archive.addEventListener("click",()=>void archiveCustomer(c));action.appendChild(archive);
  }else{const restore=document.createElement("button");restore.type="button";restore.className="secondary";restore.textContent="Restore";restore.addEventListener("click",()=>void restoreCustomer(c));action.appendChild(restore);}
  body.appendChild(tr);
 }
 if(!rows.length){const tr=document.createElement("tr");const td=cell(tr,q?"No matching customers":"No customers yet");td.colSpan=5;body.appendChild(tr);}
}
function openCustomerEdit(customer){
 const dialog=$("customerEditDialog");if(!dialog)return;
 $("customerEditId").value=customer.id;$("customerEditName").value=customer.name||"";$("customerEditPhone").value=customer.phone||"";
 $("customerEditAddress").value=customer.address||"";$("customerEditNote").value=customer.note||"";
 if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
}
async function archiveCustomer(customer){
 if(!window.confirm("Archive "+customer.name+"? Its account history will be retained and can still be viewed."))return;
 try{await window.shekhDesktop.archiveCustomer({token:window.shekhDesktopSession.token,customerId:customer.id});if(currentLedger?.customer?.id===customer.id)setStatementPlaceholder("Customer archived. Historical entries remain available.");await refresh();}
 catch(error){setStatus("customerAccountsStatus",error.message||"Customer could not be archived.");}
}
async function restoreCustomer(customer){
 try{await window.shekhDesktop.restoreCustomer({token:window.shekhDesktopSession.token,customerId:customer.id});await refresh();}
 catch(error){setStatus("customerAccountsStatus",error.message||"Customer could not be restored.");}
}
async function refresh(){
 if(loading)return;currentLedger=null;updateStatementActions();setStatementPlaceholder("Refreshing customer accounts…");setDates();const token=window.shekhDesktopSession?.token;
 if(!setOwnerAccess()){
  const demoOnly=typeof window.shekhDesktop?.getCustomerAccountSummary!=="function";
  setStatus("customerAccountsStatus",demoOnly?"Demo preview only. Customer balances and entries are available in the installed Windows app.":"Sign in with the owner account to access customer financial records.");
  setStatementPlaceholder(demoOnly?"Customer statements are available in the installed Windows app.":"Owner sign-in is required to view customer statements.");
  const body=$("customerAccountRows");if(body){body.replaceChildren();const row=document.createElement("tr");const message=cell(row,demoOnly?"Customer records are available in the installed Windows app.":"Owner sign-in is required to view customer records.");message.colSpan=5;body.appendChild(row);}
  return;
 }
 if(!token){setStatementPlaceholder("Owner sign-in is required to view customer statements.");return;}
 loading=true;setStatus("customerAccountsStatus","Refreshing customer accounts…");
 try{
  const locationId=$("customerAccountLocationFilter")?.value||null,search=$("customerAccountSearch")?.value||"";
  const [summary,shopList]=await Promise.all([window.shekhDesktop.getCustomerAccountSummary({token,filters:{locationId,search}}),locations.length?Promise.resolve(locations):window.shekhDesktop.getLocations({token})]);
  locations=shopList||[];customers=summary.customers||[];
  directoryCustomers=$("customerShowArchived")?.checked?await window.shekhDesktop.listCustomers({token,filters:{locationId,search,includeArchived:true}}):customers;
  for(const id of ["customerAccountLocationFilter","customerUdhaarLocation","customerPaymentLocation","customerOpeningLocation","customerLedgerLocation"])fillLocationSelect(id,id==="customerAccountLocationFilter"||id==="customerLedgerLocation");
  for(const id of ["customerUdhaarCustomer","customerPaymentCustomer","customerOpeningCustomer","customerLedgerCustomer"])fillCustomerSelect(id);
  if(locationId&&$("customerAccountLocationFilter"))$("customerAccountLocationFilter").value=locationId;
  text($("customerTotalReceivable"),money(summary.totalReceivableMinor));text($("customerTotalAdvance"),money(summary.totalAdvanceMinor));text($("customerOutstandingCount"),summary.outstandingCustomers);text($("customerCount"),summary.customerCount);
  const aging=summary.aging||{};text($("customerOverdueTotal"),money(aging.totalOverdueMinor));
  const agingBody=$("customerAgingRows");if(agingBody){agingBody.replaceChildren();for(const [label,value] of [["Not yet due",aging.notDueMinor],["No due date",aging.noDueDateMinor],["1–30 days overdue",aging.overdue1To30Minor],["31–60 days overdue",aging.overdue31To60Minor],["61–90 days overdue",aging.overdue61To90Minor],["Over 90 days overdue",aging.overdueOver90Minor]]){const tr=document.createElement("tr");cell(tr,label);cell(tr,money(value));agingBody.appendChild(tr);}}
  renderCustomerRows();setStatus("customerAccountsStatus",customers.length+" customer record(s). Customer due and advance balances are shown separately.");
  setDates();
  if($("customerLedgerCustomer")?.value)await renderLedger();else setStatementPlaceholder("Select a customer to view the statement.");
 }catch(error){setStatus("customerAccountsStatus",error.message||"Customer accounts could not be loaded.");setStatementPlaceholder(error.message||"Customer accounts could not be loaded.");}
 finally{loading=false;}
}
async function renderLedger(){
 const token=window.shekhDesktopSession?.token,id=$("customerLedgerCustomer")?.value;
 if(!token||!id){setStatementPlaceholder("Select a customer to view the statement.");return;}
 const locationId=$("customerLedgerLocation")?.value||null;
 setStatementPlaceholder("Loading customer statement…");
 try{
  const result=await window.shekhDesktop.getCustomerLedger({token,customerId:id,filters:{locationId}});
  const invoices=await window.shekhDesktop.getCustomerInvoiceBalances({token,customerId:id,filters:{locationId}});
  currentLedger=result;updateStatementActions();
  const invoiceBody=$("customerInvoiceBalanceRows");
  if(invoiceBody){
   invoiceBody.replaceChildren();
   for(const invoice of invoices){
    const tr=document.createElement("tr");
    cell(tr,invoice.entry_date||"—");
    cell(tr,invoice.invoice_number||invoice.sale_id);
    cell(tr,invoice.location_name||"—");
    cell(tr,money(invoice.original_minor));
    cell(tr,money(invoice.allocated_minor));
    cell(tr,money(invoice.outstanding_minor));
    invoiceBody.appendChild(tr);
   }
   if(!invoices.length){const tr=document.createElement("tr");cell(tr,"No linked sale invoices.").colSpan=6;invoiceBody.appendChild(tr);}
  }
  text($("customerStatementPrintHeading"),result.customer.name+" — Customer Statement");
  const locationLabel=$("customerLedgerLocation")?.selectedOptions?.[0]?.textContent||"All locations";
  text($("customerStatementPrintMeta"),(result.customer.phone?"Mobile: "+result.customer.phone+" · ":"")+"Location: "+locationLabel+" · Generated: "+today());
  text($("customerLedgerBalance"),result.customer.name+" · "+(result.balanceMinor>0?money(result.balanceMinor)+" Due":result.balanceMinor<0?money(-result.balanceMinor)+" Advance":"Settled"));
  const body=$("customerLedgerRows");body.replaceChildren();
  for(const entry of result.entries){const tr=document.createElement("tr");cell(tr,entry.entry_date);cell(tr,entry.entry_type.replaceAll("_"," "));const applied=(entry.allocation_references||[]).map(item=>(item.reference||"Account entry")+" "+money(item.amount_minor)+(item.location_name?" · "+item.location_name:"")).join(", ");const details=[entry.note||entry.reference,applied?"Applied: "+applied:""].filter(Boolean).join(" · ");cell(tr,details||"—");cell(tr,entry.location_name||"All locations");cell(tr,entry.direction==="debit"?money(entry.amount_minor):"—");cell(tr,entry.direction==="credit"?money(entry.amount_minor):"—");cell(tr,entry.running_balance_minor>0?money(entry.running_balance_minor)+" Due":entry.running_balance_minor<0?money(-entry.running_balance_minor)+" Advance":"Settled");body.appendChild(tr);}
  if(!result.entries.length){const tr=document.createElement("tr");cell(tr,"No account entries yet.").colSpan=7;body.appendChild(tr);}
 }catch(error){setStatementPlaceholder(error.message||"Customer statement could not be loaded.");}
}
function bindForm(id,handler){
 const form=$(id);if(!form||form.dataset.bound)return;form.dataset.bound="1";
 form.addEventListener("submit",async event=>{event.preventDefault();const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;try{await handler();}catch(error){const status=form.querySelector('[role="status"]');if(status)status.textContent=error.message||"The request could not be saved.";}finally{if(button)button.disabled=false;}});
}
function bind(){
 const editClose=$("closeCustomerEditDialog");if(editClose&&!editClose.dataset.bound){editClose.dataset.bound="1";editClose.addEventListener("click",()=>$("customerEditDialog").close());}
 const printButton=$("printCustomerStatement");if(printButton&&!printButton.dataset.bound){printButton.dataset.bound="1";printButton.addEventListener("click",()=>{if(!currentLedger)return;window.print();});}
 const exportButton=$("exportCustomerStatementCsv");if(exportButton&&!exportButton.dataset.bound){exportButton.dataset.bound="1";exportButton.addEventListener("click",()=>{try{if(!currentLedger)throw new Error("Select a customer before exporting a statement.");const formatter=window.shekhCustomerStatementExport?.buildCsv;if(typeof formatter!=="function")throw new Error("Statement export is unavailable. Restart Shekh Stock and try again.");const csv=formatter(currentLedger),blob=new Blob([String.fromCharCode(0xFEFF),csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),anchor=document.createElement("a");const slug=String(currentLedger.customer.name||"customer").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"customer";anchor.href=url;anchor.download="Shekh-Stock-"+slug+"-statement-"+today()+".csv";anchor.style.display="none";document.body.appendChild(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus("customerStatementExportStatus","CSV statement export started.");}catch(error){setStatus("customerStatementExportStatus",error.message||"Could not export the customer statement.");}});}
 updateStatementActions();
 const refreshButton=$("refreshCustomerAccounts");if(refreshButton&&!refreshButton.dataset.bound){refreshButton.dataset.bound="1";refreshButton.addEventListener("click",()=>void refresh());}
 const search=$("customerAccountSearch");if(search&&!search.dataset.bound){search.dataset.bound="1";search.addEventListener("input",()=>void refresh());}
 const filter=$("customerAccountLocationFilter");if(filter&&!filter.dataset.bound){filter.dataset.bound="1";filter.addEventListener("change",()=>void refresh());}
 const archived=$("customerShowArchived");if(archived&&!archived.dataset.bound){archived.dataset.bound="1";archived.addEventListener("change",()=>void refresh());}
 const ledgerCustomer=$("customerLedgerCustomer");if(ledgerCustomer&&!ledgerCustomer.dataset.bound){ledgerCustomer.dataset.bound="1";ledgerCustomer.addEventListener("change",()=>void renderLedger());}
 const ledgerLocation=$("customerLedgerLocation");if(ledgerLocation&&!ledgerLocation.dataset.bound){ledgerLocation.dataset.bound="1";ledgerLocation.addEventListener("change",()=>void renderLedger());}
 bindForm("customerEditForm",async()=>{const token=window.shekhDesktopSession.token,id=$("customerEditId").value;await window.shekhDesktop.updateCustomer({token,customer:{customerId:id,name:$("customerEditName").value,phone:$("customerEditPhone").value,address:$("customerEditAddress").value,note:$("customerEditNote").value}});$("customerEditDialog").close();setStatus("customerAccountsStatus","Customer details updated.");await refresh();$("customerLedgerCustomer").value=id;await renderLedger();});
 bindForm("customerCreateForm",async()=>{const token=window.shekhDesktopSession.token;const result=await window.shekhDesktop.createCustomer({token,customer:{name:$("customerNewName").value,phone:$("customerNewPhone").value,address:$("customerNewAddress").value,note:$("customerNewNote").value}});$("customerCreateForm").reset();setStatus("customerCreateStatus","Customer saved successfully.");await refresh();$("customerLedgerCustomer").value=result.customerId;await renderLedger();});
 bindForm("customerUdhaarForm",async()=>{const token=window.shekhDesktopSession.token;const result=await window.shekhDesktop.createCustomerUdhaar({token,entry:{customerId:$("customerUdhaarCustomer").value,locationId:$("customerUdhaarLocation").value,amountMinor:amountMinor($("customerUdhaarAmount").value),entryDate:$("customerUdhaarDate").value,dueDate:$("customerUdhaarDueDate").value||null,reference:$("customerUdhaarReference").value,note:$("customerUdhaarNote").value,idempotencyKey:key()}});$("customerUdhaarForm").reset();setDates();setStatus("customerUdhaarStatus","Udhaar saved. Updated balance: "+money(result.balanceMinor));await refresh();$("customerLedgerCustomer").value=result.customerId;await renderLedger();});
 bindForm("customerPaymentForm",async()=>{const token=window.shekhDesktopSession.token;const result=await window.shekhDesktop.receiveCustomerPayment({token,payment:{customerId:$("customerPaymentCustomer").value,locationId:$("customerPaymentLocation").value,amountMinor:amountMinor($("customerPaymentAmount").value),entryDate:$("customerPaymentDate").value,paymentMode:$("customerPaymentMode").value,reference:$("customerPaymentReference").value,note:$("customerPaymentNote").value,allowAdvance:$("customerAllowAdvance").checked,idempotencyKey:key()}});$("customerPaymentForm").reset();setDates();setStatus("customerPaymentStatus","Payment saved. Updated balance: "+money(result.balanceMinor));await refresh();$("customerLedgerCustomer").value=result.customerId;await renderLedger();});
 bindForm("customerOpeningForm",async()=>{const token=window.shekhDesktopSession.token;const result=await window.shekhDesktop.recordCustomerOpeningBalance({token,entry:{customerId:$("customerOpeningCustomer").value,locationId:$("customerOpeningLocation").value,direction:$("customerOpeningDirection").value,amountMinor:amountMinor($("customerOpeningAmount").value),entryDate:$("customerOpeningDate").value,note:$("customerOpeningNote").value,idempotencyKey:key()}});$("customerOpeningForm").reset();setDates();setStatus("customerOpeningStatus","Opening balance saved. Updated balance: "+money(result.balanceMinor));await refresh();$("customerLedgerCustomer").value=result.customerId;await renderLedger();});
}
bind();
document.addEventListener("click",event=>{const page=event.target.closest('[data-ui-page="customerAccounts"]');if(page)void refresh();});
document.addEventListener("DOMContentLoaded",()=>{bind();});
window.addEventListener("shekh-stock-session-ready",()=>{if(document.querySelector("#customerAccounts.active"))void refresh();});
})();
