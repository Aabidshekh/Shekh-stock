"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");

test("Stock Out workspace preserves scan, FIFO/manual batch, mobile IMEI and reason controls",()=>{
  for(const id of [
    "stockout","sqliteStockOutPanel","sqliteStockOutForm","sqliteOutLocation",
    "sqliteOutProduct","sqliteOutScanCode","sqliteOutScanStatus","sqliteOutMethodWrap",
    "sqliteOutMethod","sqliteOutBatchWrap","sqliteOutBatch","sqliteOutImeiWrap",
    "sqliteOutImeis","sqliteOutQty","sqliteOutReason","sqliteOutNote","sqliteStockOutStatus"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Scan barcode, batch barcode or mobile IMEI") || html.includes("Scan barcode, batch barcode or mobile IMEI"));
  assert.ok(html.includes("Automatic FIFO"));
  assert.ok(html.includes("Select specific batch"));
  assert.ok(html.includes("Mobile stock is removed by exact IMEI"));
});

test("Stock Out layout matches the compact reference with purpose, location, automatic date, scan and stock table",()=>{
  for(const id of ["sqliteOutReason","sqliteOutLocation","sqliteOutDate","sqliteOutScanCode","sqliteOutProduct","sqliteOutAvailable","sqliteOutQty","sqliteOutLocationName","sqliteOutNote"]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("To / Purpose"));
  assert.ok(html.includes("Date (automatic)"));
  assert.ok(html.includes('<span role="columnheader">Available</span><span role="columnheader">Qty</span><span role="columnheader">Location</span>'));
  assert.ok(html.includes("stockout-meta-grid") && html.includes("stockout-items-grid"));
  assert.ok(html.includes('class="stockout-grid-row" role="row"'));
  assert.ok(html.includes("stockout-grid-header,html body.ss-desktop-mode #stockout.active .stockout-grid-row{display:grid!important;"));
  assert.ok(html.includes("grid-template-columns:minmax(36px,.06fr) minmax(180px,.39fr) minmax(90px,.17fr) minmax(80px,.15fr) minmax(120px,.23fr)!important;"));
  assert.ok(html.includes('class="stockout-grid-header" role="row"'));
  assert.ok(html.includes('aria-label="Product"'));
  assert.ok(html.includes("flex-direction:row!important;flex-wrap:nowrap!important;"));
  assert.ok(html.includes("stockout-grid-header,html body.ss-desktop-mode #stockout.active .stockout-grid-row{display:grid!important;"));
});

test("Stock Out keeps the approved in-card heading and hides the extra outer page heading",()=>{
  assert.ok(html.includes('@media(min-width:761px){html body main>section#stockout.active>h2,html body main>section#stockout.active>p.muted{display:none!important;visibility:hidden!important;height:0!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important}}'));
  assert.ok(html.includes('body.ss-desktop-mode #stockout.active #sqliteStockOutPanel>.stockout-panel-heading{display:flex!important}'));
});

test("Stock Out desktop workspace makes barcode scanning the primary first action",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #stockout>.panel#sqliteStockOutPanel,"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout #sqliteStockOutForm>.stockout-scan-field{"));
  assert.ok(html.includes("stockout-scan-field"));
  assert.ok(html.includes("grid-template-columns:48px minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout #sqliteOutScanCode{"));
  assert.ok(html.includes("min-height:48px!important;height:48px!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout #sqliteOutScanStatus{"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout #sqliteOutScanCode:focus{"));
  assert.ok(html.includes("@media(max-width:760px){"));
});

test("Stock Out keeps conditional batch and IMEI selectors hidden until their method/product needs them",()=>{
  for(const id of ["sqliteOutMethodWrap","sqliteOutBatchWrap","sqliteOutImeiWrap"]) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
  for(const id of ["sqliteOutBatchWrap","sqliteOutImeiWrap"]) {
    assert.ok(html.includes('id="'+id+'" style="display:none"') || html.includes('id="'+id+'" style="display:none;'));
  }
  assert.ok(html.includes('#sqliteOutMethodWrap[style*="none"]'));
  assert.ok(html.includes('#sqliteOutBatchWrap[style*="none"]'));
  assert.ok(html.includes('#sqliteOutImeiWrap[style*="none"]'));
});
