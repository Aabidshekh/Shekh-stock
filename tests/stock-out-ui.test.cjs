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
  assert.ok(html.includes("Scan product barcode, batch barcode or mobile IMEI"));
  assert.ok(html.includes("Automatic FIFO"));
  assert.ok(html.includes("Select specific batch"));
  assert.ok(html.includes("Mobile phones must be selected by exact IMEI"));
});

test("Stock Out desktop workspace fills the panel and aligns label/control columns",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #stockout.active>.panel#sqliteStockOutPanel{display:block!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout.active>.panel#sqliteStockOutPanel>form#sqliteStockOutForm{display:grid!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout.active #sqliteStockOutForm>.stockout-scan-field,"));
  assert.ok(html.includes("grid-column:1/-1!important;display:grid!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #stockout.active #sqliteStockOutForm>button{grid-column:2!important;"));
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
