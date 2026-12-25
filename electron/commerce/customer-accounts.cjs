const { randomUUID } = require("node:crypto");
const PAYMENT_MODES = new Set(["Cash","UPI","Card","Bank Transfer","Cheque","Other"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value,label,optional=false){
  if((value===undefined||value===null||value==="")&&optional)return null;
  const date=String(value||"").trim();
  if(!ISO_DATE.test(date)||new Date(date+"T00:00:00.000Z").toISOString().slice(0,10)!==date)throw new Error(label+" must be a valid YYYY-MM-DD date.");
  return date;
}
function allocateCustomerCreditTx(db,{creditEntryId,debitEntryId,amountMinor,allocationType,createdBy}) {
  const credit=db.prepare("SELECT id,customer_id,direction,amount_minor,location_id,entry_type,source_id FROM customer_account_entries WHERE id=?").get(creditEntryId);
  const debit=db.prepare("SELECT id,customer_id,direction,amount_minor,location_id,source_type,source_id FROM customer_account_entries WHERE id=?").get(debitEntryId);
  if(!credit||credit.direction!=="credit"||!debit||debit.direction!=="debit"||credit.customer_id!==debit.customer_id)throw new Error("Customer invoice allocation entries are invalid.");
  if(credit.location_id&&credit.location_id!==debit.location_id)throw new Error("Customer invoice allocations cannot cross shop or godown locations.");
  if(allocationType==="receipt"&&credit.entry_type!=="receipt")throw new Error("Receipt allocations require a receipt credit.");
  if(allocationType==="sale_return"){
    const returned=db.prepare("SELECT sale_id FROM sale_returns WHERE id=?").get(credit.source_id);
    if(credit.entry_type!=="sale_return"||!returned||debit.source_type!=="sale"||debit.source_id!==returned.sale_id)throw new Error("Sale-return credits can only be allocated to their original invoice.");
  }
  if(!Number.isSafeInteger(amountMinor)||amountMinor<=0)throw new Error("Customer invoice allocation must be a positive whole number of paise.");
  const already=db.prepare("SELECT COALESCE(SUM(amount_minor),0) AS amount_minor FROM customer_account_allocations WHERE debit_entry_id=?").get(debitEntryId).amount_minor;
  const creditUsed=db.prepare("SELECT COALESCE(SUM(amount_minor),0) AS amount_minor FROM customer_account_allocations WHERE credit_entry_id=?").get(creditEntryId).amount_minor;
  const amount=Math.min(amountMinor,debit.amount_minor-already,credit.amount_minor-creditUsed);
  if(amount<=0)return 0;
  db.prepare("INSERT INTO customer_account_allocations(id,credit_entry_id,debit_entry_id,amount_minor,allocation_type,created_by) VALUES (?,?,?,?,?,?)").run(randomUUID(),creditEntryId,debitEntryId,amount,allocationType,createdBy||null);
  return amount;
}
function createCustomerAccountsService(db,auth){
  const requireOwner=token=>{const user=auth.requireSession(token);if(user.role!=="owner")throw new Error("Customer accounts are available to the owner only.");return user;};
  const customerById=db.prepare("SELECT * FROM customers WHERE id=? AND is_active=1");
  const customerByIdAny=db.prepare("SELECT * FROM customers WHERE id=?");
  const balanceFor=(customerId,locationId=null)=>db.prepare("SELECT COALESCE(SUM(CASE direction WHEN 'debit' THEN amount_minor ELSE -amount_minor END),0) AS balance_minor FROM customer_account_entries WHERE customer_id=? AND (? IS NULL OR location_id=?)").get(customerId,locationId,locationId).balance_minor;
  const audit=(user,action,entityId,details)=>db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),user.id,action,"customer_account_entry",entityId,JSON.stringify(details));
  function validateCustomer(input={},current={}){
    const name=String(input.name??current.name??"").trim(),phone=String(input.phone??current.phone??"").trim(),address=String(input.address??current.address??"").trim(),note=String(input.note??current.note??"").trim();
    if(name.length<2||name.length>120)throw new Error("Customer name must contain 2 to 120 characters.");
    if(phone.length>20||(phone&&!/^[+0-9() -]{7,20}$/.test(phone)))throw new Error("Enter a valid customer phone number.");
    if(address.length>300||note.length>500)throw new Error("Customer contact details exceed the allowed length.");
    return {name,phone:phone||null,address:address||null,note:note||null};
  }
  const createCustomerTx=db.transaction((user,input)=>{
    const v=validateCustomer(input);
    if(v.phone&&db.prepare("SELECT id FROM customers WHERE phone=?").get(v.phone))throw new Error("This phone number already belongs to a customer. Open that customer record instead of creating a duplicate.");
    const id=randomUUID();
    db.prepare("INSERT INTO customers(id,name,phone,address,note) VALUES (?,?,?,?,?)").run(id,v.name,v.phone,v.address,v.note);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),user.id,"customer_created","customer",id,JSON.stringify({name:v.name,phone:v.phone}));
    return {customerId:id,...v,balanceMinor:0};
  });
  const updateCustomerTx=db.transaction((user,input)=>{
    const current=customerById.get(input.customerId);if(!current)throw new Error("Select an active customer.");
    const v=validateCustomer(input,current);
    if(v.phone&&db.prepare("SELECT id FROM customers WHERE phone=? AND id<>?").get(v.phone,current.id))throw new Error("This phone number already belongs to another customer.");
    db.prepare("UPDATE customers SET name=?,phone=?,address=?,note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(v.name,v.phone,v.address,v.note,current.id);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),user.id,"customer_updated","customer",current.id,JSON.stringify({name:v.name,phone:v.phone}));
    return {customerId:current.id,...v,balanceMinor:balanceFor(current.id)};
  });
  const createEntryTx=db.transaction((user,input,entryType,direction)=>{
    const customer=customerById.get(input.customerId);if(!customer)throw new Error("Select an active customer.");
    const amountMinor=input.amountMinor;if(!Number.isSafeInteger(amountMinor)||amountMinor<=0)throw new Error("Amount must be a positive whole number of paise.");
    const entryDate=validDate(input.entryDate||new Date(Date.now()+330*60*1000).toISOString().slice(0,10),"Entry date"),dueDate=validDate(input.dueDate,"Due date",true);
    if(dueDate&&dueDate<entryDate)throw new Error("Due date cannot be earlier than the entry date.");
    const reference=String(input.reference||"").trim(),note=String(input.note||"").trim();
    if(reference.length>100||note.length>500)throw new Error("Reference or note exceeds the allowed length.");
    const locationId=input.locationId?String(input.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    const paymentMode=entryType==="receipt"?String(input.paymentMode||"Cash").trim():null;
    if(paymentMode&&!PAYMENT_MODES.has(paymentMode))throw new Error("Choose a valid payment mode.");
    const idempotencyKey=String(input.idempotencyKey||"").trim();if(idempotencyKey.length>160)throw new Error("Request key is too long.");
    const fingerprint=JSON.stringify({customerId:customer.id,locationId,entryType,direction,amountMinor,entryDate,dueDate,paymentMode,reference,note,createdBy:user.id,allowAdvance:input.allowAdvance===true});
    if(idempotencyKey){
      const existing=db.prepare("SELECT * FROM customer_account_entries WHERE idempotency_key=?").get(idempotencyKey);
      if(existing){if(existing.request_fingerprint!==fingerprint)throw new Error("This request key was already used for a different customer-account entry.");return {entryId:existing.id,customerId:customer.id,amountMinor,entryType,direction,balanceMinor:balanceFor(customer.id),replayed:true};}
    }
    if(direction==="credit"&&entryType==="receipt"&&amountMinor>Math.max(0,balanceFor(customer.id,locationId))&&input.allowAdvance!==true)throw new Error("Payment is greater than the outstanding balance. Confirm that the extra amount is an advance to continue.");
    const id=randomUUID();
    db.prepare("INSERT INTO customer_account_entries(id,customer_id,location_id,entry_type,direction,amount_minor,entry_date,due_date,payment_mode,reference,note,source_type,idempotency_key,request_fingerprint,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id,customer.id,locationId,entryType,direction,amountMinor,entryDate,dueDate,paymentMode,reference,note,"manual",idempotencyKey||null,idempotencyKey?fingerprint:null,user.id);
    if(direction==="credit"&&entryType==="receipt"){
      let remaining=amountMinor;
      const debits=db.prepare("SELECT d.id,d.amount_minor,COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.debit_entry_id=d.id),0) AS allocated_minor FROM customer_account_entries d WHERE d.customer_id=? AND d.direction='debit' AND d.id<>? AND (? IS NULL OR d.location_id=?) ORDER BY d.entry_date,d.created_at,d.rowid").all(customer.id,id,locationId,locationId);
      for(const debit of debits){
        if(remaining<=0)break;
        const open=debit.amount_minor-debit.allocated_minor;
        if(open<=0)continue;
        const applied=allocateCustomerCreditTx(db,{creditEntryId:id,debitEntryId:debit.id,amountMinor:Math.min(remaining,open),allocationType:"receipt",createdBy:user.id});
        remaining-=applied;
      }
    }
    audit(user,"customer_"+entryType+"_recorded",id,{customerId:customer.id,locationId,amountMinor,direction,entryDate,dueDate,paymentMode,reference,allowAdvance:input.allowAdvance===true});
    return {entryId:id,customerId:customer.id,amountMinor,entryType,direction,balanceMinor:balanceFor(customer.id),replayed:false};
  });
  function createCustomer(token,input={}){return createCustomerTx(requireOwner(token),input);}
  function updateCustomer(token,input={}){return updateCustomerTx(requireOwner(token),input);}
  function archiveCustomer(token,customerId){
    const user=requireOwner(token);
    return db.transaction(()=>{
      const customer=customerById.get(customerId);if(!customer)throw new Error("Select an active customer.");
      db.prepare("UPDATE customers SET is_active=0,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(customer.id);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),user.id,"customer_archived","customer",customer.id,JSON.stringify({name:customer.name}));
      return {customerId:customer.id,archived:true};
    })();
  }
  function restoreCustomer(token,customerId){
    const user=requireOwner(token);
    return db.transaction(()=>{
      const customer=customerByIdAny.get(customerId);if(!customer)throw new Error("Customer record not found.");
      if(customer.is_active)return {customerId:customer.id,archived:false,replayed:true};
      if(customer.phone&&db.prepare("SELECT id FROM customers WHERE phone=? AND is_active=1 AND id<>?").get(customer.phone,customer.id))throw new Error("Another active customer already uses this phone number.");
      db.prepare("UPDATE customers SET is_active=1,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(customer.id);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),user.id,"customer_restored","customer",customer.id,JSON.stringify({name:customer.name}));
      return {customerId:customer.id,archived:false};
    })();
  }
  function listCustomers(token,filters={}){
    requireOwner(token);const locationId=filters.locationId?String(filters.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    const search=String(filters.search||"").trim().slice(0,120),includeArchived=filters.includeArchived===true;
    const sql="SELECT c.id,c.name,c.phone,c.address,c.note,c.is_active,c.created_at,c.updated_at,COALESCE(SUM(CASE WHEN e.direction='debit' THEN MAX(0,e.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.debit_entry_id=e.id),0)) WHEN e.direction='credit' THEN -MAX(0,e.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.credit_entry_id=e.id),0)) ELSE 0 END),0) AS balance_minor,COALESCE(SUM(CASE WHEN e.direction='debit' THEN MAX(0,e.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.debit_entry_id=e.id),0)) ELSE 0 END),0) AS receivable_minor,COALESCE(SUM(CASE WHEN e.direction='credit' THEN MAX(0,e.amount_minor-COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.credit_entry_id=e.id),0)) ELSE 0 END),0) AS advance_minor,COUNT(e.id) AS entry_count FROM customers c LEFT JOIN customer_account_entries e ON e.customer_id=c.id AND (? IS NULL OR e.location_id=?) WHERE (?=1 OR c.is_active=1) AND (?='' OR c.name LIKE '%'||?||'%' OR COALESCE(c.phone,'') LIKE '%'||?||'%') GROUP BY c.id ORDER BY c.is_active DESC,lower(c.name),c.id";
    return db.prepare(sql).all(locationId,locationId,includeArchived?1:0,search,search,search);
  }
  function getCustomerLedger(token,customerId,filters={}){
    requireOwner(token);const customer=customerByIdAny.get(customerId);if(!customer)throw new Error("Customer record not found.");
    const locationId=filters.locationId?String(filters.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    // CURRENT_TIMESTAMP has second precision; rowid preserves insertion order for same-second entries.
    const rows=db.prepare("SELECT e.*,l.name AS location_name,u.display_name AS created_by_name,e.rowid AS ledger_sequence,0 AS ledger_subsequence FROM customer_account_entries e LEFT JOIN locations l ON l.id=e.location_id LEFT JOIN users u ON u.id=e.created_by WHERE e.customer_id=? AND (? IS NULL OR e.location_id=?)").all(customer.id,locationId,locationId);
    if(locationId){
      const allocatedReceipts=db.prepare("SELECT 'allocation:'||credit.id||':'||debit.location_id AS id,credit.customer_id,debit.location_id,'receipt_allocation' AS entry_type,'credit' AS direction,SUM(a.amount_minor) AS amount_minor,credit.entry_date,NULL AS due_date,credit.payment_mode,credit.reference,CASE WHEN COALESCE(credit.note,'')='' THEN 'Allocated from all-location receipt' ELSE 'Allocated from all-location receipt: '||credit.note END AS note,'receipt_allocation' AS source_type,credit.id AS source_id,credit.idempotency_key,credit.request_fingerprint,credit.created_by,credit.created_at,l.name AS location_name,u.display_name AS created_by_name,credit.rowid AS ledger_sequence,MIN(a.rowid) AS ledger_subsequence FROM customer_account_allocations a JOIN customer_account_entries credit ON credit.id=a.credit_entry_id JOIN customer_account_entries debit ON debit.id=a.debit_entry_id LEFT JOIN locations l ON l.id=debit.location_id LEFT JOIN users u ON u.id=credit.created_by WHERE credit.customer_id=? AND credit.direction='credit' AND credit.entry_type='receipt' AND credit.location_id IS NULL AND a.allocation_type='receipt' AND debit.location_id=? GROUP BY credit.id,debit.location_id").all(customer.id,locationId);
      rows.push(...allocatedReceipts);
    }
    // Attach auditable invoice/account references to each credit row so printed/exported statements explain where receipts were applied.
    const allocationDetails=db.prepare("SELECT COALESCE(NULLIF(s.invoice_number,''),NULLIF(debit.reference,''),debit.entry_type) AS reference,SUM(a.amount_minor) AS amount_minor,l.name AS location_name FROM customer_account_allocations a JOIN customer_account_entries debit ON debit.id=a.debit_entry_id LEFT JOIN sales s ON debit.source_type='sale' AND s.id=debit.source_id LEFT JOIN locations l ON l.id=debit.location_id WHERE a.credit_entry_id=? AND (? IS NULL OR debit.location_id=?) GROUP BY debit.id ORDER BY debit.entry_date,debit.created_at,debit.rowid");
    for(const row of rows){
      if(row.direction!=="credit"||!["receipt","receipt_allocation","sale_return"].includes(row.entry_type))continue;
      const scope=row.location_id||null;
      // Persisted ledger rows use their entry id as the allocation credit key; all-location synthetic rows carry the original credit id in source_id.
      const creditEntryId=row.entry_type==="receipt_allocation"?row.source_id:row.id;
      row.allocation_references=allocationDetails.all(creditEntryId,scope,scope).map(item=>({reference:item.reference,amount_minor:item.amount_minor,location_name:item.location_name}));
    }
    rows.sort((a,b)=>a.entry_date.localeCompare(b.entry_date)||a.created_at.localeCompare(b.created_at)||a.ledger_sequence-b.ledger_sequence||a.ledger_subsequence-b.ledger_subsequence);
    let running=0;const entries=rows.map(({ledger_sequence,ledger_subsequence,...row})=>{running+=row.direction==="debit"?row.amount_minor:-row.amount_minor;return {...row,running_balance_minor:running};});
    return {customer:{id:customer.id,name:customer.name,phone:customer.phone,address:customer.address,note:customer.note},openingBalanceMinor:0,balanceMinor:running,entries};
  }
  function getCustomerInvoiceBalances(token,customerId,filters={}){
    requireOwner(token);const customer=customerByIdAny.get(customerId);if(!customer)throw new Error("Customer record not found.");
    const locationId=filters.locationId?String(filters.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    const sql="SELECT s.id AS sale_id,s.invoice_number,d.entry_date,s.location_id,l.name AS location_name,s.total_minor AS original_minor,COALESCE(SUM(a.amount_minor),0) AS allocated_minor,MAX(0,s.total_minor-COALESCE(SUM(a.amount_minor),0)) AS outstanding_minor FROM sales s JOIN customer_account_entries d ON d.source_type='sale' AND d.source_id=s.id AND d.entry_type='sale' AND d.direction='debit' LEFT JOIN customer_account_allocations a ON a.debit_entry_id=d.id LEFT JOIN locations l ON l.id=s.location_id WHERE s.customer_id=? AND s.status='completed' AND (? IS NULL OR s.location_id=?) GROUP BY s.id,d.id ORDER BY d.entry_date,d.created_at,d.rowid";
    return db.prepare(sql).all(customer.id,locationId,locationId);
  }
  function getSummary(token,filters={}){
    const customers=listCustomers(token,{...filters,includeArchived:false}),receivable=customers.reduce((sum,row)=>sum+Number(row.receivable_minor||0),0),advance=customers.reduce((sum,row)=>sum+Number(row.advance_minor||0),0);
    const locationId=filters.locationId?String(filters.locationId):null,today=new Date(Date.now()+330*60*1000).toISOString().slice(0,10);
    const dueRows=db.prepare("SELECT e.amount_minor,e.due_date,COALESCE((SELECT SUM(a.amount_minor) FROM customer_account_allocations a WHERE a.debit_entry_id=e.id),0) AS allocated_minor FROM customer_account_entries e JOIN customers c ON c.id=e.customer_id AND c.is_active=1 WHERE e.direction='debit' AND (? IS NULL OR e.location_id=?)").all(locationId,locationId);
    const aging={noDueDateMinor:0,notDueMinor:0,overdue1To30Minor:0,overdue31To60Minor:0,overdue61To90Minor:0,overdueOver90Minor:0,totalOverdueMinor:0};
    const todayMs=Date.parse(today+"T00:00:00.000Z");
    for(const entry of dueRows){
      const open=Math.max(0,Number(entry.amount_minor||0)-Number(entry.allocated_minor||0));if(!open)continue;
      if(!entry.due_date){aging.noDueDateMinor+=open;continue;}
      const lateDays=Math.floor((todayMs-Date.parse(entry.due_date+"T00:00:00.000Z"))/86400000);
      if(lateDays<=0)aging.notDueMinor+=open;
      else if(lateDays<=30)aging.overdue1To30Minor+=open;
      else if(lateDays<=60)aging.overdue31To60Minor+=open;
      else if(lateDays<=90)aging.overdue61To90Minor+=open;
      else aging.overdueOver90Minor+=open;
    }
    aging.totalOverdueMinor=aging.overdue1To30Minor+aging.overdue31To60Minor+aging.overdue61To90Minor+aging.overdueOver90Minor;
    return {customerCount:customers.length,outstandingCustomers:customers.filter(row=>Number(row.receivable_minor||0)>0).length,totalReceivableMinor:receivable,totalAdvanceMinor:advance,netBalanceMinor:receivable-advance,aging,customers};
  }
  function createUdhaar(token,input={}){return createEntryTx(requireOwner(token),input,"udhaar","debit");}
  function receivePayment(token,input={}){return createEntryTx(requireOwner(token),input,"receipt","credit");}
  function recordOpeningBalance(token,input={}){const user=requireOwner(token),direction=input.direction==="credit"?"credit":input.direction==="debit"?"debit":null;if(!direction)throw new Error("Choose whether the opening balance is due or advance.");return createEntryTx(user,input,"opening_balance",direction);}
  return {createCustomer,updateCustomer,archiveCustomer,restoreCustomer,listCustomers,getCustomerLedger,getCustomerInvoiceBalances,getSummary,createUdhaar,receivePayment,recordOpeningBalance};
}
module.exports={createCustomerAccountsService,allocateCustomerCreditTx};
