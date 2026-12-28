"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");

test("desktop Supplier Accounts uses a directory and selected-account workspace",()=>{
  assert.match(html,/Supplier Accounts — directory \+ selected supplier account workspace/);
  assert.match(html,/Final Supplier Accounts composition override/);
  assert.match(html,/grid-template-columns:minmax\(290px,320px\) minmax\(0,1fr\)/);
  assert.match(html,/panel:has\(>#supplierSearch\)\{grid-column:1!important;grid-row:3!important/);
  assert.match(html,/panel:has\(#supplierLedgerRows\)\{grid-column:2!important;grid-row:3!important/);
  assert.match(html,/grid-template-areas:[\s\S]*"directory ledger"[\s\S]*"create summary"[\s\S]*"create payment"/);
  assert.match(html,/grid-template-areas:"title" "intro" "directory" "ledger" "create" "summary" "payment"/);
});

test("Supplier Accounts retains existing create, directory, payment, summary and ledger controls",()=>{
  for(const id of [
    "supplierForm","supplierName","supplierPhone","supplierGstin","supplierAddress","supplierNote",
    "supplierSearch","supplierRows","sqliteSupplierSummaryPanel","sqliteSupplierSummaryRows",
    "sqliteSupplierPaymentPanel","sqliteSupplierPaymentForm","sqlitePaymentSupplier","sqlitePaymentAmount",
    "sqlitePaymentMode","sqlitePaymentReference","sqlitePaymentNote","sqlitePaymentStatus",
    "supplierLedgerSelect","supplierLedgerPurchases","supplierLedgerReturns","supplierLedgerPayments",
    "supplierLedgerBalance","supplierLedgerRows","refreshSqliteSupplierSummary","supplierLedgerTab","supplierBatchesTab","supplierLedgerView","supplierBatchesView","supplierBatchesStatus","supplierBatchesRows"
  ]) assert.ok(html.includes('id="'+id+'"'),"missing "+id);
});

test("selected supplier continues to load the SQLite ledger and account totals",()=>{
  assert.ok(ui.includes('const token=window.shekhDesktopSession?.token,supplierId=$("supplierLedgerSelect").value'));
  assert.ok(ui.includes('window.shekhDesktop.getSupplierLedger({token,supplierId})'));
  assert.ok(ui.includes('window.shekhDesktop.getSupplierBatchHistory({token,supplierId})'));
  assert.ok(html.includes('data-ui-action="supplierAccountTab"'));
  assert.ok(ui.includes('window.shekhDesktop.getSupplierAccountSummary({token})'));
  assert.ok(ui.includes('$("supplierLedgerBalance").textContent=formatMoney(due/100)'));
  assert.ok(html.includes('data-ui-action="renderSuppliers"'));
});

test("legacy supplier payment and summary panels are hidden only in desktop mode",()=>{
  assert.match(html,/body\.ss-desktop-mode #suppliers>\.panel:has\(>#supplierPaymentForm\),[\s\S]*body\.ss-desktop-mode #suppliers>\.panel:has\(>#supplierAccountRows\)\{display:none!important\}/);
  assert.ok(html.includes('id="supplierPaymentForm"'));
  assert.ok(html.includes('id="supplierAccountRows"'));
});
