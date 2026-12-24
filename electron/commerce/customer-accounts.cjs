const { randomUUID } = require("node:crypto");
const PAYMENT_MODES = new Set(["Cash","UPI","Card","Bank Transfer","Cheque","Other"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value,label,optional=false){
  if((value===undefined||value===null||value==="")&&optional)return null;
  const date=String(value||"").trim();
  if(!ISO_DATE.test(date)||new Date(date+"T00:00:00.000Z").toISOString().slice(0,10)!==date)throw new Error(label+" must be a valid YYYY-MM-DD date.");
  return date;
}
function createCustomerAccountsService(db,auth){
  const requireOwner=token=>{const user=auth.requireSession(token);if(user.role!=="owner")throw new Error("Customer accounts are available to the owner only.");return user;};
  const customerById=db.prepare("SELECT * FROM customers WHERE id=? AND is_active=1");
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
    audit(user,"customer_"+entryType+"_recorded",id,{customerId:customer.id,locationId,amountMinor,direction,entryDate,dueDate,paymentMode,reference,allowAdvance:input.allowAdvance===true});
    return {entryId:id,customerId:customer.id,amountMinor,entryType,direction,balanceMinor:balanceFor(customer.id),replayed:false};
  });
  function createCustomer(token,input={}){return createCustomerTx(requireOwner(token),input);}
  function updateCustomer(token,input={}){return updateCustomerTx(requireOwner(token),input);}
  function listCustomers(token,filters={}){
    requireOwner(token);const locationId=filters.locationId?String(filters.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    const search=String(filters.search||"").trim().slice(0,120);
    return db.prepare("SELECT c.id,c.name,c.phone,c.address,c.note,c.created_at,c.updated_at,COALESCE(SUM(CASE e.direction WHEN 'debit' THEN e.amount_minor ELSE -e.amount_minor END),0) AS balance_minor,COUNT(e.id) AS entry_count FROM customers c LEFT JOIN customer_account_entries e ON e.customer_id=c.id AND (? IS NULL OR e.location_id=?) WHERE c.is_active=1 AND (?='' OR c.name LIKE '%'||?||'%' OR COALESCE(c.phone,'') LIKE '%'||?||'%') GROUP BY c.id ORDER BY lower(c.name),c.id").all(locationId,locationId,search,search,search);
  }
  function getCustomerLedger(token,customerId,filters={}){
    requireOwner(token);const customer=customerById.get(customerId);if(!customer)throw new Error("Select an active customer.");
    const locationId=filters.locationId?String(filters.locationId):null;
    if(locationId&&!db.prepare("SELECT id FROM locations WHERE id=? AND is_active=1").get(locationId))throw new Error("Select a valid active shop or godown.");
    // CURRENT_TIMESTAMP has second precision; rowid preserves insertion order for same-second entries.
    const rows=db.prepare("SELECT e.*,l.name AS location_name,u.display_name AS created_by_name FROM customer_account_entries e LEFT JOIN locations l ON l.id=e.location_id LEFT JOIN users u ON u.id=e.created_by WHERE e.customer_id=? AND (? IS NULL OR e.location_id=?) ORDER BY e.entry_date,e.created_at,e.rowid").all(customer.id,locationId,locationId);
    let running=0;const entries=rows.map(row=>{running+=row.direction==="debit"?row.amount_minor:-row.amount_minor;return {...row,running_balance_minor:running};});
    return {customer:{id:customer.id,name:customer.name,phone:customer.phone,address:customer.address,note:customer.note},openingBalanceMinor:0,balanceMinor:running,entries};
  }
  function getSummary(token,filters={}){const customers=listCustomers(token,filters),balances=customers.map(row=>Number(row.balance_minor||0));return {customerCount:customers.length,outstandingCustomers:balances.filter(v=>v>0).length,totalReceivableMinor:balances.reduce((s,v)=>s+Math.max(0,v),0),totalAdvanceMinor:balances.reduce((s,v)=>s+Math.max(0,-v),0),customers};}
  function createUdhaar(token,input={}){return createEntryTx(requireOwner(token),input,"udhaar","debit");}
  function receivePayment(token,input={}){return createEntryTx(requireOwner(token),input,"receipt","credit");}
  function recordOpeningBalance(token,input={}){const user=requireOwner(token),direction=input.direction==="credit"?"credit":input.direction==="debit"?"debit":null;if(!direction)throw new Error("Choose whether the opening balance is due or advance.");return createEntryTx(user,input,"opening_balance",direction);}
  return {createCustomer,updateCustomer,listCustomers,getCustomerLedger,getSummary,createUdhaar,receivePayment,recordOpeningBalance};
}
module.exports={createCustomerAccountsService};
