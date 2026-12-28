"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const appUi=fs.readFileSync(path.join(__dirname,"..","renderer","app-ui.js"),"utf8");

test("Stock Transfer preserves route, product, quantity, IMEI and receipt controls",()=>{
  for(const id of [
    "transfer","sqliteTransferPanel","sqliteTransferForm","sqliteTransferFrom",
    "sqliteTransferTo","sqliteTransferProduct","sqliteTransferQtyWrap","sqliteTransferQty",
    "sqliteTransferImeiWrap","sqliteTransferImeis","sqliteTransferAddItem","sqliteTransferCartWrap","sqliteTransferCartRows","sqliteTransferStatus",
    "sqliteTransferActions","sqliteTransferApprove","sqliteTransferReject",
    "sqliteTransferDispatch","sqliteTransferReceiveWrap","sqliteTransferReceive"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Stock leaves the source at dispatch and enters the destination only when received."));
  assert.ok(html.includes("Create Transfer Request"));
  assert.ok(html.includes("Record Receipt"));
});

test("Stock Transfer desktop form fills the workspace and aligns route/item controls",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active>.panel#sqliteTransferPanel{display:block!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active>.panel#sqliteTransferPanel>form#sqliteTransferForm{display:grid!important;grid-template-columns:minmax(105px,140px) minmax(0,1fr) minmax(105px,140px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>#sqliteTransferQtyWrap,"));
  assert.ok(html.includes("grid-column:1/-1!important;display:grid!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>#sqliteTransferCartWrap{grid-column:1/-1!important;width:100%!important;min-width:0!important;margin:6px 0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>#sqliteTransferCartWrap table{width:100%!important;min-width:0!important;table-layout:fixed!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>button{grid-column:2!important;"));
});

test("Stock Transfer cart and approval/receipt panels have distinct responsive workspace surfaces",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferForm>#sqliteTransferCartWrap{"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferCartWrap th{"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferCartWrap td{"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferActions{"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferApproveImeiWrap[style*=\"none\"],"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer #sqliteTransferApproveImeiWrap[style*=\"block\"]{display:grid!important}"));
  assert.ok(html.includes("@media(max-width:850px){"));
});

test("Stock Transfer route uses the approved side-by-side source and destination layout",()=>{
  assert.ok(html.includes('<div class="transfer-route-grid"><label for="sqliteTransferFrom">From Location</label><select id="sqliteTransferFrom" required></select><label for="sqliteTransferTo">To Location</label><select id="sqliteTransferTo" required></select></div>'));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>.transfer-route-grid{"));
  assert.ok(html.includes("grid-template-columns:minmax(100px,140px) minmax(0,1fr) minmax(100px,140px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>.transfer-route-grid>label{margin:0!important;grid-column:auto!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>.transfer-route-grid>select{width:100%!important;min-width:0!important;margin:0!important}"));
  assert.ok(html.includes("@media(max-width:850px){"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>.transfer-route-grid>label{grid-column:1!important;margin:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #transfer.active #sqliteTransferForm>.transfer-route-grid>select{grid-column:2!important;width:100%!important;min-width:0!important}"));
});

test("Stock Transfer keeps the optional mobile IMEI selector hidden until a mobile product is chosen",()=>{
  assert.ok(html.includes('id="sqliteTransferImeiWrap" style="display:none"'));
  assert.ok(html.includes('#sqliteTransferImeiWrap[style*="none"]'));
  assert.ok(html.includes('body.ss-desktop-mode #transfer.active #sqliteTransferForm>#sqliteTransferQtyWrap[style*="none"]{display:none!important}'));
  assert.ok(html.includes('#sqliteTransferQtyWrap[style*="none"]{display:none!important}'));
});

test("Stock Transfer supports multiple accessory and mobile item lines with per-item approval and receipt",()=>{
  assert.ok(appUi.includes("let sqliteTransferCart=[]"));
  assert.ok(appUi.includes("const defaultDestination=locations.find(x=>x.id!==from.value);if(defaultDestination)to.value=defaultDestination.id;"));
  assert.ok(appUi.includes("function renderSqliteTransferCart()"));
  assert.ok(appUi.includes('table.style.setProperty("width","100%","important")'));
  assert.ok(appUi.includes('table.style.setProperty("table-layout","fixed","important")'));
  assert.ok(appUi.includes("items,idempotencyKey"));
  assert.ok(appUi.includes("data-transfer-assign-item"));
  assert.ok(appUi.includes("data-transfer-receive-imeis"));
  assert.ok(appUi.includes("data-transfer-receive-qty"));
  assert.ok(appUi.includes('+" · Requested "+dateLabel'));
  assert.ok(html.includes("id=\"sqliteTransferReceiveItems\""));
});
