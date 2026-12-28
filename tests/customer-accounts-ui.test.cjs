"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","customer-accounts-ui.js"),"utf8");
const preload=fs.readFileSync(path.join(root,"electron","preload.cjs"),"utf8");
const main=fs.readFileSync(path.join(root,"electron","main.cjs"),"utf8");

test("Customer Accounts page provides separate customer directory, udhaar, receipt, opening balance and statement workspaces",()=>{
  for(const id of ["customerAccounts","customerAccountRows","customerCreateForm","customerEditDialog","customerEditForm","customerShowArchived","customerAgingRows","customerOverdueTotal","customerUdhaarForm","customerPaymentForm","customerOpeningForm","customerLedgerRows","customerTotalReceivable","customerTotalAdvance","customerStatementPanel","customerStatementPrintHeading","customerStatementPrintMeta","customerStatementToolbar","customerInvoiceBalanceRows","printCustomerStatement","exportCustomerStatementCsv","customerStatementExportStatus"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.equal((html.match(/id="customerAccounts"/g)||[]).length,1,"Customer Accounts must have one canonical section");
  assert.ok(html.includes('id="customerAccountEntryForms"'));
  assert.ok(html.includes('id="customerAccountPaymentForms"'));
  assert.ok(html.includes('data-ui-page="customerAccounts"'));
  assert.ok(html.includes("renderer/customer-statement-export.js"));
  assert.ok(html.includes("renderer/customer-accounts-ui.js"));
  assert.ok(html.includes("Record a customer amount due without creating a sale or changing stock"));
  assert.ok(html.includes("Invoice-wise outstanding"));
  assert.ok(html.includes("<th>Allocated</th>"));
});

test("Customer Accounts UI uses owner-only trusted desktop APIs and integer paise conversion",()=>{
  for(const method of ["createCustomer","updateCustomer","archiveCustomer","restoreCustomer","listCustomers","getCustomerAccountSummary","getCustomerLedger","getCustomerInvoiceBalances","createCustomerUdhaar","receiveCustomerPayment","recordCustomerOpeningBalance"])assert.ok(ui.includes("shekhDesktop."+method),method);
  assert.match(ui,/Math\.round\(n\*100\)/);
  assert.match(ui,/allowAdvance:\$\("customerAllowAdvance"\)\.checked/);
  assert.ok(ui.includes('role==="owner"'));
  assert.ok(ui.includes("Demo preview only"));
  for(const channel of ["customers:list","customers:create","customers:update","customers:archive","customers:restore","customer-accounts:summary","customer-accounts:ledger","customer-accounts:invoice-balances","customer-accounts:udhaar:create","customer-accounts:payment:create","customer-accounts:opening-balance:create"])assert.ok(main.includes('handleTrusted("'+channel+'"'),channel);
  assert.ok(preload.includes("getCustomerInvoiceBalances"));
});

test("Customer Accounts desktop workspace pairs the directory with its selected statement",()=>{
  assert.match(ui,/@media\(min-width:851px\)/);
  assert.ok(ui.includes("#customerAccounts.active{display:grid!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAccountDirectoryPanel{grid-column:1!important;grid-row:5!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAgingPanel{grid-column:2!important;grid-row:8!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAccountDirectoryPanel table{width:100%!important;min-width:0!important;table-layout:fixed!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAccountDirectoryPanel td:last-child button"));
  assert.ok(ui.includes("#customerAccounts>#customerStatementPanel{grid-column:2!important;grid-row:5 / span 3!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAccountEntryForms{grid-column:1!important;grid-row:6!important"));
  assert.ok(ui.includes("#customerAccounts>#customerAccountPaymentForms{grid-column:1!important;grid-row:7!important"));
  assert.ok(ui.includes("@media(min-width:851px) and (max-width:1120px)"));
  assert.ok(ui.includes("@media(max-width:760px)"));
});

test("Customer statement print and CSV export use selected data without changing Dashboard or Sale",()=>{
  assert.ok(ui.includes("window.print()"));
  assert.ok(ui.includes("shekhCustomerStatementExport?.buildCsv"));
  assert.ok(ui.includes("URL.createObjectURL"));
  assert.ok(ui.includes("currentLedger"));
  assert.ok(ui.includes("function setStatementPlaceholder"));
  assert.ok(ui.includes("invoice.entry_date"));
  assert.ok(ui.includes("allocation_references"));
  assert.ok(ui.includes("Applied: "));
  assert.ok(ui.includes("currentLedger=null;updateStatementActions()"));
  assert.ok(ui.includes("#customerStatementPanel"));
  assert.ok(html.includes('<section id="dashboard"'));
  assert.ok(html.includes('<section id="sales"'));
});
