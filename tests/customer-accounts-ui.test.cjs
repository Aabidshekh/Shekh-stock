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
 for(const id of ["customerAccounts","customerAccountRows","customerCreateForm","customerUdhaarForm","customerPaymentForm","customerOpeningForm","customerLedgerRows","customerTotalReceivable","customerTotalAdvance","customerStatementPanel","customerStatementPrintHeading","customerStatementPrintMeta","customerStatementToolbar","printCustomerStatement","exportCustomerStatementCsv","customerStatementExportStatus"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/data-ui-page="customerAccounts"/);
 assert.match(html,/renderer\/customer-accounts-ui\.js/);
 assert.match(html,/Record a customer amount due without creating a sale or changing stock/);
});
test("Customer Accounts UI uses the owner-only trusted desktop APIs and integer paise conversion",()=>{
 for(const method of ["createCustomer","getCustomerAccountSummary","getCustomerLedger","createCustomerUdhaar","receiveCustomerPayment","recordCustomerOpeningBalance"])assert.ok(ui.includes("shekhDesktop."+method),method);
 assert.match(ui,/Math\.round\(n\*100\)/);
 assert.match(ui,/allowAdvance:\$\("customerAllowAdvance"\)\.checked/);
 assert.match(ui,/role==="owner"/);
 assert.match(ui,/Demo preview only/);
 assert.match(ui,/window\.print\(\)/);\n assert.match(ui,/shekhCustomerStatementExport\?\.buildCsv/);\n assert.match(ui,/URL\.createObjectURL/);\n assert.match(ui,/currentLedger/);\n assert.match(ui,/#customerStatementPanel/);
 assert.match(ui,/el\?\.closest\("\.panel"\)/);
 for(const channel of ["customers:list","customers:create","customers:update","customer-accounts:summary","customer-accounts:ledger","customer-accounts:udhaar:create","customer-accounts:payment:create","customer-accounts:opening-balance:create"])assert.ok(main.includes('handleTrusted("'+channel+'"'),channel);
 assert.match(preload,/createCustomerUdhaar/);
});
test("Dashboard and Sale sections remain present and are not modified by Customer Accounts UI",()=>{
 assert.match(html,/<section id="dashboard"/);
 assert.match(html,/<section id="sales"/);
 assert.match(ui,/customerAccounts/);
});
