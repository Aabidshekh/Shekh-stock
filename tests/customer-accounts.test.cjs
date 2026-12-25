const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Database=require("better-sqlite3-multiple-ciphers");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCustomerAccountsService}=require("../electron/commerce/customer-accounts.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
const PASSWORD="CustomerAccount-Test-123!";
function setup(){
  const db=new Database(":memory:");db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
  const directory=path.join(__dirname,"../electron/database/migrations");
  for(const file of fs.readdirSync(directory).filter(name=>/^[0-9]{3}_.+\.sql$/.test(name)).sort())db.exec(fs.readFileSync(path.join(directory,file),"utf8"));
  const auth=createAuthService(db);return {db,auth,accounts:createCustomerAccountsService(db,auth)};
}
async function ownerSession(auth){await auth.setupFirstOwner({username:"customer-owner",displayName:"Owner",password:PASSWORD});return (await auth.login({username:"customer-owner",password:PASSWORD})).token;}
async function staffSession(auth,owner){await auth.createStaff(owner,{username:"customer-staff",displayName:"Staff",password:"CustomerStaff-123!",locationId:"shop-a"});const first=await auth.login({username:"customer-staff",password:"CustomerStaff-123!"});await auth.changePassword(first.token,"CustomerStaff-123!","CustomerStaff-Changed-123!");return (await auth.login({username:"customer-staff",password:"CustomerStaff-Changed-123!"})).token;}

test("direct udhaar and receipts update a separate customer ledger without sales or stock movement",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const customer=accounts.createCustomer(owner,{name:"Aamir Mobile",phone:"9876543210"}),sales=db.prepare("SELECT COUNT(*) AS n FROM sales").get().n,moves=db.prepare("SELECT COUNT(*) AS n FROM stock_movements").get().n;
  const input={customerId:customer.customerId,locationId:"shop-a",amountMinor:125000,entryDate:"2026-12-25",dueDate:"2027-01-05",note:"Accessories udhaar",idempotencyKey:"udhaar-1"};
  const debt=accounts.createUdhaar(owner,input),replay=accounts.createUdhaar(owner,input);assert.equal(debt.balanceMinor,125000);assert.equal(replay.entryId,debt.entryId);assert.equal(replay.replayed,true);
  const payment=accounts.receivePayment(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:25000,paymentMode:"UPI",reference:"UPI-100",idempotencyKey:"receipt-1"});
  assert.equal(payment.balanceMinor,100000);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sales").get().n,sales);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements").get().n,moves);
  const ledger=accounts.getCustomerLedger(owner,customer.customerId);assert.equal(ledger.entries.length,2);assert.equal(ledger.balanceMinor,100000);assert.equal(ledger.entries[1].running_balance_minor,100000);assert.equal(accounts.getSummary(owner).totalReceivableMinor,100000);db.close();
});
test("excess payment requires explicit advance confirmation and advances remain visible",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  const customer=accounts.createCustomer(owner,{name:"Rizwan"});accounts.createUdhaar(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:50000});
  const input={customerId:customer.customerId,locationId:"shop-a",amountMinor:70000,paymentMode:"Cash"};assert.throws(()=>accounts.receivePayment(owner,input),/greater than the outstanding balance/i);
  const payment=accounts.receivePayment(owner,{...input,allowAdvance:true,idempotencyKey:"advance-payment"});assert.equal(payment.balanceMinor,-20000);
  const summary=accounts.getSummary(owner);assert.equal(summary.totalReceivableMinor,0);assert.equal(summary.totalAdvanceMinor,20000);db.close();
});
test("opening balances, owner-only permissions and validation are audited",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();const staff=await staffSession(auth,owner);
  const customer=accounts.createCustomer(owner,{name:"Sana"}),opening=accounts.recordOpeningBalance(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:9999,direction:"debit",entryDate:"2026-12-01",note:"Opening due",idempotencyKey:"opening-1"});
  assert.equal(opening.balanceMinor,9999);assert.throws(()=>accounts.createUdhaar(staff,{customerId:customer.customerId,amountMinor:100}),/owner only/i);assert.throws(()=>accounts.receivePayment(staff,{customerId:customer.customerId,amountMinor:100}),/owner only/i);assert.throws(()=>accounts.createCustomer(staff,{name:"Forbidden"}),/owner only/i);
  assert.throws(()=>accounts.createUdhaar(owner,{customerId:customer.customerId,amountMinor:1,entryDate:"2026-02-31"}),/valid YYYY-MM-DD/i);assert.throws(()=>accounts.createCustomer(owner,{name:"S"}),/2 to 120/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_type='customer_account_entry'").get().n,1);db.close();
});
test("customer list and ledger filters preserve shop-specific balances",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);db.exec("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')");
  const customer=accounts.createCustomer(owner,{name:"Shop Scope Customer"});accounts.createUdhaar(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:10000});accounts.createUdhaar(owner,{customerId:customer.customerId,locationId:"shop-b",amountMinor:20000});
  assert.equal(accounts.listCustomers(owner,{locationId:"shop-a"})[0].balance_minor,10000);assert.equal(accounts.getCustomerLedger(owner,customer.customerId,{locationId:"shop-b"}).balanceMinor,20000);assert.equal(accounts.getSummary(owner,{locationId:"shop-a"}).totalReceivableMinor,10000);db.close();
});

test("Credit / Due sales create one invoice-linked customer receivable and later receipts reduce it",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('credit-product','Power Bank','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",idempotencyKey:"credit-purchase-1",items:[{productId:"credit-product",quantity:2,unitCostMinor:200,unitSellingPriceMinor:500}]});
  const input={locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"credit-sale-1",items:[{productId:"credit-product",quantity:1,unitPriceMinor:500}]};
  const sale=commerce.createSale(owner,input);
  assert.equal(sale.totalMinor,500);
  const saved=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(sale.saleId);
  assert.ok(saved.customer_id);
  const ledger=accounts.getCustomerLedger(owner,saved.customer_id);
  assert.equal(ledger.balanceMinor,500);
  assert.equal(ledger.entries.length,1);
  assert.equal(ledger.entries[0].entry_type,"sale");
  assert.equal(ledger.entries[0].reference,sale.invoiceNumber);
  const replay=commerce.createSale(owner,input);
  assert.equal(replay.replayed,true);
  assert.equal(accounts.getCustomerLedger(owner,saved.customer_id).entries.length,1);
  const receipt=accounts.receivePayment(owner,{customerId:saved.customer_id,locationId:"shop-a",amountMinor:200,paymentMode:"UPI",reference:"UPI-PARTIAL",idempotencyKey:"credit-receipt-1"});
  assert.equal(receipt.balanceMinor,300);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_entries WHERE source_id=?").get(sale.saleId).n,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='credit-product' AND location_id='shop-a'").get().quantity,1);
  db.close();
});
test("Credit / Due sales require a named customer and valid mobile number",async()=>{
  const {db,auth}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('credit-product','Power Bank','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"credit-product",quantity:1,unitCostMinor:200}]});
  assert.throws(()=>commerce.createSale(owner,{locationId:"shop-a",paymentMethod:"Credit / Due",items:[{productId:"credit-product",quantity:1,unitPriceMinor:500}]}),/customer's name/i);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sales").get().n,0);
  db.close();
});

test("customer returns post an idempotent invoice-value credit using cumulative paise rounding",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('return-credit-product','Return Credit Product','accessory',18)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[
    {productId:"return-credit-product",quantity:3,unitCostMinor:1,unitSellingPriceMinor:1}
  ]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"return-credit-sale",items:[
    {productId:"return-credit-product",quantity:3,unitPriceMinor:1}
  ]});
  assert.equal(sale.totalMinor,4);
  const saved=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(sale.saleId);
  const saleItem=db.prepare("SELECT id,line_total_minor FROM sale_items WHERE sale_id=?").get(sale.saleId);
  assert.equal(saleItem.line_total_minor,4);
  const partialReceipt=accounts.receivePayment(owner,{customerId:saved.customer_id,locationId:"shop-a",amountMinor:1,paymentMode:"Cash",reference:"Partial invoice payment",idempotencyKey:"return-credit-partial-payment"});
  assert.equal(partialReceipt.balanceMinor,3);
  const credits=[];
  for(let index=0;index<3;index++){
    const input={saleId:sale.saleId,idempotencyKey:"return-credit-"+index,reason:"Customer return",items:[
      {saleItemId:saleItem.id,quantity:1,condition:"good"}
    ]};
    const returned=commerce.createReturn(owner,input);
    credits.push(db.prepare("SELECT amount_minor FROM customer_account_entries WHERE source_id=?").get(returned.returnId)?.amount_minor??0);
    if(index===0){
      const replay=commerce.createReturn(owner,input);
      assert.equal(replay.returnId,returned.returnId);
      assert.equal(replay.replayed,true);
    }
  }
  assert.equal(credits.reduce((sum,amount)=>sum+amount,0),4);
  assert.ok(credits.every(amount=>Number.isSafeInteger(amount)&&amount>0));
  const ledger=accounts.getCustomerLedger(owner,saved.customer_id);
  assert.equal(ledger.balanceMinor,-1);
  const returnEntries=ledger.entries.filter(entry=>entry.entry_type==="sale_return");
  const insertedOrder=db.prepare("SELECT source_id FROM customer_account_entries WHERE entry_type='sale_return' ORDER BY rowid").all().map(row=>row.source_id);
  assert.deepEqual(returnEntries.map(entry=>entry.source_id),insertedOrder);
  let expectedBalance=3;
  for(const entry of returnEntries){expectedBalance-=entry.amount_minor;assert.equal(entry.running_balance_minor,expectedBalance);}
  assert.equal(expectedBalance,-1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_entries WHERE entry_type='sale_return' AND source_type='sale_return'").get().n,3);
  const returnAllocations=db.prepare("SELECT SUM(amount_minor) AS amount_minor FROM customer_account_allocations WHERE allocation_type='sale_return'").get().amount_minor;
  assert.equal(returnAllocations,3);
  const invoice=accounts.getCustomerInvoiceBalances(owner,saved.customer_id)[0];
  assert.deepEqual([invoice.original_minor,invoice.allocated_minor,invoice.outstanding_minor],[4,4,0]);
  assert.equal(db.prepare("SELECT amount_minor FROM customer_account_entries WHERE idempotency_key='return-credit-partial-payment'").get().amount_minor,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='return-credit-product' AND location_id='shop-a'").get().quantity,3);
  db.close();
});


test("customer receipts allocate FIFO to the oldest open sale invoices within the same shop",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('allocation-product','Allocation Product','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"allocation-product",quantity:3,unitCostMinor:100,unitSellingPriceMinor:500}]});
  const first=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"allocation-sale-1",items:[{productId:"allocation-product",quantity:1,unitPriceMinor:500}]});
  const second=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"allocation-sale-2",items:[{productId:"allocation-product",quantity:1,unitPriceMinor:500}]});
  const customerId=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(first.saleId).customer_id;
  const receipt=accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:600,paymentMode:"UPI",reference:"UPI-FIFO-600",idempotencyKey:"allocation-receipt-1"});
  assert.equal(receipt.balanceMinor,400);
  const replay=accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:600,paymentMode:"UPI",reference:"UPI-FIFO-600",idempotencyKey:"allocation-receipt-1"});
  assert.equal(replay.replayed,true);
  const allocations=db.prepare("SELECT d.source_id AS sale_id,a.amount_minor FROM customer_account_allocations a JOIN customer_account_entries d ON d.id=a.debit_entry_id WHERE a.credit_entry_id=(SELECT id FROM customer_account_entries WHERE idempotency_key='allocation-receipt-1') ORDER BY d.rowid").all();
  assert.deepEqual(allocations,[{sale_id:first.saleId,amount_minor:500},{sale_id:second.saleId,amount_minor:100}]);
  const remaining=db.prepare("SELECT d.source_id AS sale_id,d.amount_minor-COALESCE(SUM(a.amount_minor),0) AS due_minor FROM customer_account_entries d LEFT JOIN customer_account_allocations a ON a.debit_entry_id=d.id WHERE d.entry_type='sale' GROUP BY d.id ORDER BY d.entry_date,d.created_at,d.rowid").all();
  assert.deepEqual(remaining.map(row=>row.due_minor),[0,400]);
  const invoiceBalances=accounts.getCustomerInvoiceBalances(owner,customerId,{locationId:"shop-a"});
  assert.deepEqual(invoiceBalances.map(row=>[row.invoice_number,row.original_minor,row.allocated_minor,row.outstanding_minor]),[[first.invoiceNumber,500,500,0],[second.invoiceNumber,500,100,400]]);
  const statement=accounts.getCustomerLedger(owner,customerId,{locationId:"shop-a"});
  const receiptRow=statement.entries.find(row=>row.entry_type==="receipt");
  assert.deepEqual(receiptRow.allocation_references.map(row=>[row.reference,row.amount_minor]),[[first.invoiceNumber,500],[second.invoiceNumber,100]]);
  db.close();
});

test("customer receipt allocations stay within the selected shop and leave confirmed excess unapplied",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.exec("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')");
  const customer=accounts.createCustomer(owner,{name:"Location Allocation Customer"});
  const a=accounts.createUdhaar(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:1000,entryDate:"2026-12-24"});
  const b=accounts.createUdhaar(owner,{customerId:customer.customerId,locationId:"shop-b",amountMinor:2000,entryDate:"2026-12-24"});
  const receipt=accounts.receivePayment(owner,{customerId:customer.customerId,locationId:"shop-a",amountMinor:1500,entryDate:"2026-12-25",allowAdvance:true,idempotencyKey:"location-allocation-receipt"});
  assert.equal(receipt.balanceMinor,1500);
  const allocation=db.prepare("SELECT debit_entry_id,amount_minor FROM customer_account_allocations WHERE credit_entry_id=?").get(db.prepare("SELECT id FROM customer_account_entries WHERE idempotency_key='location-allocation-receipt'").get().id);
  assert.deepEqual(allocation,{debit_entry_id:a.entryId,amount_minor:1000});
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_allocations WHERE debit_entry_id=?").get(b.entryId).n,0);
  db.close();
});


test("all-location receipts allocate FIFO across shops and keep confirmed excess as an advance",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('all-location-product','All Location Product','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier A",items:[{productId:"all-location-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:500}]});
  commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier B",items:[{productId:"all-location-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:500}]});
  const first=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"all-location-sale-a",items:[{productId:"all-location-product",quantity:1,unitPriceMinor:500}]});
  const second=commerce.createSale(owner,{locationId:"shop-b",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"all-location-sale-b",items:[{productId:"all-location-product",quantity:1,unitPriceMinor:500}]});
  const customerId=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(first.saleId).customer_id;
  assert.throws(()=>accounts.receivePayment(owner,{customerId,amountMinor:1200,paymentMode:"UPI",idempotencyKey:"all-location-receipt"}),/greater than the outstanding balance/i);
  const receipt=accounts.receivePayment(owner,{customerId,amountMinor:1200,paymentMode:"UPI",allowAdvance:true,idempotencyKey:"all-location-receipt"});
  assert.equal(receipt.balanceMinor,-200);
  const allocations=db.prepare("SELECT d.source_id AS sale_id,a.amount_minor FROM customer_account_allocations a JOIN customer_account_entries d ON d.id=a.debit_entry_id WHERE a.credit_entry_id=(SELECT id FROM customer_account_entries WHERE idempotency_key='all-location-receipt') ORDER BY d.rowid").all();
  assert.deepEqual(allocations,[{sale_id:first.saleId,amount_minor:500},{sale_id:second.saleId,amount_minor:500}]);
  const credit=db.prepare("SELECT id,amount_minor FROM customer_account_entries WHERE idempotency_key='all-location-receipt'").get();
  const allocated=db.prepare("SELECT COALESCE(SUM(amount_minor),0) AS amount_minor FROM customer_account_allocations WHERE credit_entry_id=?").get(credit.id).amount_minor;
  assert.equal(credit.amount_minor-allocated,200);
  const shopALedger=accounts.getCustomerLedger(owner,customerId,{locationId:"shop-a"});
  const shopBLedger=accounts.getCustomerLedger(owner,customerId,{locationId:"shop-b"});
  assert.equal(shopALedger.balanceMinor,0);
  assert.equal(shopBLedger.balanceMinor,0);
  assert.equal(shopALedger.entries.filter(entry=>entry.entry_type==="receipt_allocation").reduce((sum,entry)=>sum+entry.amount_minor,0),500);
  assert.equal(shopBLedger.entries.filter(entry=>entry.entry_type==="receipt_allocation").reduce((sum,entry)=>sum+entry.amount_minor,0),500);
  const shopSummary=accounts.getSummary(owner,{locationId:"shop-a"});
  assert.equal(shopSummary.totalReceivableMinor,0);
  assert.equal(shopSummary.totalAdvanceMinor,0);
  assert.equal(shopSummary.netBalanceMinor,0);
  assert.equal(shopSummary.customers[0].balance_minor,0);
  const overallSummary=accounts.getSummary(owner);
  assert.equal(overallSummary.totalReceivableMinor,0);
  assert.equal(overallSummary.totalAdvanceMinor,200);
  assert.equal(overallSummary.netBalanceMinor,-200);
  db.close();
});

test("receipt and allocation writes roll back together when allocation persistence fails",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('rollback-product','Rollback Product','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"rollback-product",quantity:1,unitCostMinor:100,unitSellingPriceMinor:500}]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"rollback-sale",items:[{productId:"rollback-product",quantity:1,unitPriceMinor:500}]});
  const customerId=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(sale.saleId).customer_id;
  db.exec("CREATE TRIGGER reject_customer_allocation BEFORE INSERT ON customer_account_allocations BEGIN SELECT RAISE(ABORT,'forced allocation failure'); END;");
  assert.throws(()=>accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:500,paymentMode:"UPI",idempotencyKey:"rollback-receipt"}),/forced allocation failure/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_entries WHERE idempotency_key='rollback-receipt'").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_allocations").get().n,0);
  assert.equal(accounts.getCustomerLedger(owner,customerId).balanceMinor,500);
  db.close();
});

test("partial and fully-paid returns allocate only to their original invoice; excess becomes advance",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('return-allocation-product','Return Allocation Product','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"return-allocation-product",quantity:5,unitCostMinor:100,unitSellingPriceMinor:250}]});
  const first=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"return-allocation-sale-1",items:[{productId:"return-allocation-product",quantity:2,unitPriceMinor:250}]});
  const second=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"return-allocation-sale-2",items:[{productId:"return-allocation-product",quantity:2,unitPriceMinor:250}]});
  const customerId=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(first.saleId).customer_id;
  accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:200,paymentMode:"UPI",idempotencyKey:"return-allocation-payment-1"});
  const firstItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(first.saleId);
  const partialReturn=commerce.createReturn(owner,{saleId:first.saleId,idempotencyKey:"return-allocation-partial",reason:"Partial return",items:[{saleItemId:firstItem.id,quantity:1,condition:"good"}]});
  const partialCredit=db.prepare("SELECT id FROM customer_account_entries WHERE source_id=? AND entry_type='sale_return'").get(partialReturn.returnId);
  const partialAllocation=db.prepare("SELECT d.source_id AS sale_id,a.amount_minor FROM customer_account_allocations a JOIN customer_account_entries d ON d.id=a.debit_entry_id WHERE a.credit_entry_id=?").get(partialCredit.id);
  assert.deepEqual(partialAllocation,{sale_id:first.saleId,amount_minor:250});
  let balances=accounts.getCustomerInvoiceBalances(owner,customerId);
  assert.deepEqual(balances.map(row=>[row.sale_id,row.outstanding_minor]),[[first.saleId,50],[second.saleId,500]]);
  accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:550,paymentMode:"UPI",idempotencyKey:"return-allocation-payment-2"});
  const third=commerce.createSale(owner,{locationId:"shop-a",customerName:"Aamir Mobile",customerPhone:"9876543210",paymentMethod:"Credit / Due",idempotencyKey:"return-allocation-sale-3",items:[{productId:"return-allocation-product",quantity:1,unitPriceMinor:500}]});
  const secondItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(second.saleId);
  const paidReturn=commerce.createReturn(owner,{saleId:second.saleId,idempotencyKey:"return-allocation-paid",reason:"Damaged return",items:[{saleItemId:secondItem.id,quantity:1,condition:"damaged"}]});
  const paidCredit=db.prepare("SELECT id FROM customer_account_entries WHERE source_id=? AND entry_type='sale_return'").get(paidReturn.returnId);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_allocations WHERE credit_entry_id=? AND allocation_type='sale_return'").get(paidCredit.id).n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM damage_records WHERE sale_return_id=?").get(paidReturn.returnId).n,1);
  balances=accounts.getCustomerInvoiceBalances(owner,customerId);
  assert.deepEqual(balances.map(row=>[row.sale_id,row.outstanding_minor]),[[first.saleId,0],[second.saleId,0],[third.saleId,500]]);
  assert.equal(accounts.getCustomerLedger(owner,customerId).balanceMinor,250);
  const summary=accounts.getSummary(owner,{locationId:"shop-a"});
  assert.equal(summary.totalReceivableMinor,500);
  assert.equal(summary.totalAdvanceMinor,250);
  assert.equal(summary.netBalanceMinor,250);
  assert.equal(summary.customers[0].receivable_minor,500);
  assert.equal(summary.customers[0].advance_minor,250);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='return-allocation-product' AND location_id='shop-a'").get().quantity,1);
  db.close();
});

test("customer return credit on a fully paid invoice remains unapplied advance",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop')").run();
  db.prepare("INSERT INTO products(id,name,product_type,gst_percent) VALUES ('fully-paid-return-product','Fully Paid Return Product','accessory',0)").run();
  const commerce=createCommerceService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[
    {productId:"fully-paid-return-product",quantity:1,unitCostMinor:50,unitSellingPriceMinor:100}
  ]});
  const sale=commerce.createSale(owner,{locationId:"shop-a",customerName:"Fully Paid Customer",customerPhone:"9876543211",paymentMethod:"Credit / Due",idempotencyKey:"fully-paid-return-sale",items:[
    {productId:"fully-paid-return-product",quantity:1,unitPriceMinor:100}
  ]});
  const customerId=db.prepare("SELECT customer_id FROM sales WHERE id=?").get(sale.saleId).customer_id;
  const paid=accounts.receivePayment(owner,{customerId,locationId:"shop-a",amountMinor:100,paymentMode:"UPI",idempotencyKey:"fully-paid-return-receipt"});
  assert.equal(paid.balanceMinor,0);
  const saleItem=db.prepare("SELECT id FROM sale_items WHERE sale_id=?").get(sale.saleId);
  const returned=commerce.createReturn(owner,{saleId:sale.saleId,idempotencyKey:"fully-paid-return",reason:"Customer return",items:[
    {saleItemId:saleItem.id,quantity:1,condition:"good"}
  ]});
  assert.notEqual(returned.replayed,true);
  const returnCredit=db.prepare("SELECT id,amount_minor FROM customer_account_entries WHERE source_id=?").get(returned.returnId);
  assert.equal(returnCredit.amount_minor,100);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM customer_account_allocations WHERE credit_entry_id=?").get(returnCredit.id).n,0);
  assert.equal(db.prepare("SELECT SUM(amount_minor) AS amount FROM customer_account_allocations WHERE allocation_type='receipt'").get().amount,100);
  assert.equal(accounts.getCustomerLedger(owner,customerId).balanceMinor,-100);
  const invoice=accounts.getCustomerInvoiceBalances(owner,customerId)[0];
  assert.deepEqual([invoice.original_minor,invoice.allocated_minor,invoice.outstanding_minor],[100,100,0]);
  db.close();
});


test("customer archive and restore retain historical statements without allowing new entries while archived",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  const customer=accounts.createCustomer(owner,{name:"Archive Customer",phone:"9876543212"});
  accounts.createUdhaar(owner,{customerId:customer.customerId,amountMinor:5000,note:"Historic due"});
  const archived=accounts.archiveCustomer(owner,customer.customerId);
  assert.equal(archived.archived,true);
  assert.deepEqual(db.prepare("SELECT action,entity_type FROM audit_logs WHERE entity_id=? ORDER BY rowid DESC LIMIT 1").get(customer.customerId),{action:"customer_archived",entity_type:"customer"});
  assert.equal(accounts.listCustomers(owner).length,0);
  const archivedRows=accounts.listCustomers(owner,{includeArchived:true});
  assert.equal(archivedRows.length,1);
  assert.equal(archivedRows[0].is_active,0);
  assert.equal(accounts.getCustomerLedger(owner,customer.customerId).balanceMinor,5000);
  assert.throws(()=>accounts.createUdhaar(owner,{customerId:customer.customerId,amountMinor:100}),/active customer/i);
  accounts.restoreCustomer(owner,customer.customerId);
  assert.equal(accounts.listCustomers(owner).length,1);
  db.close();
});

test("customer due ageing separates not-due, no-date and overdue buckets after allocations",async()=>{
  const {db,auth,accounts}=setup(),owner=await ownerSession(auth);
  const customer=accounts.createCustomer(owner,{name:"Ageing Customer"});
  const shift=(days)=>{const d=new Date(Date.now()+330*60000);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
  for(const [days,amount] of [[5,1000],[-10,2000],[-40,3000],[-70,4000],[-110,5000],[null,6000]]){
    accounts.createUdhaar(owner,{customerId:customer.customerId,amountMinor:amount,entryDate:shift(-120),dueDate:days===null?null:shift(days),idempotencyKey:"age-"+String(days)});
  }
  const aging=accounts.getSummary(owner).aging;
  assert.equal(aging.notDueMinor,1000);
  assert.equal(aging.overdue1To30Minor,2000);
  assert.equal(aging.overdue31To60Minor,3000);
  assert.equal(aging.overdue61To90Minor,4000);
  assert.equal(aging.overdueOver90Minor,5000);
  assert.equal(aging.noDueDateMinor,6000);
  assert.equal(aging.totalOverdueMinor,14000);
  db.close();
});
