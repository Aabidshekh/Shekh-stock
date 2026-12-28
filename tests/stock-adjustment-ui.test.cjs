"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");

test("Stock Adjustment preserves location, accessory, before/after preview, batch and reason controls",()=>{
  for(const id of [
    "adjustment","sqliteStockAdjustmentPanel","sqliteStockAdjustmentForm",
    "sqliteAdjustLocation","sqliteAdjustProduct","sqliteAdjustStockPreview",
    "sqliteAdjustCurrentQty","sqliteAdjustDelta","sqliteAdjustNewQty",
    "sqliteAdjustDirection","sqliteAdjustQty","sqliteAdjustMethodWrap",
    "sqliteAdjustMethod","sqliteAdjustBatchWrap","sqliteAdjustBatch",
    "sqliteAdjustReason","sqliteAdjustNote","sqliteStockAdjustmentStatus"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Increase creates a cost batch; decrease consumes FIFO or a selected batch."));
  assert.ok(html.includes("Save Stock Adjustment"));
  assert.ok(html.includes("Owner-only stock corrections are recorded with the before/after quantity, reason and permanent audit history."));
  assert.ok(html.includes("Mobile IMEI adjustments are not available in this accessory-only workspace."));
  assert.ok(!html.includes("Secure Owner-only access will be enabled with the real login/backend system."));
});

test("Stock Adjustment uses compact section headings without changing the correction workflow",()=>{
  for(const heading of ["Choose stock to correct","Set quantity change","Explain the correction"]) assert.ok(html.includes('class="stock-adjustment-section-heading"><strong>'+heading+'</strong>'));
  assert.ok(html.includes("html body.ss-desktop-mode #adjustment.active #sqliteStockAdjustmentForm>.stock-adjustment-section-heading{grid-column:1/-1!important;"));
});

test("Stock Adjustment desktop workspace fills the panel and keeps the preview across all columns",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #adjustment.active>.panel#sqliteStockAdjustmentPanel{display:block!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #adjustment.active>.panel#sqliteStockAdjustmentPanel>form#sqliteStockAdjustmentForm{display:grid!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #adjustment.active #sqliteStockAdjustmentForm>.adjust-stock-preview{grid-column:1/-1!important;display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #adjustment.active #sqliteStockAdjustmentForm>button{grid-column:2!important;"));
});

test("Stock Adjustment keeps conditional batch method and batch selector hidden when inactive",()=>{
  assert.ok(html.includes('id="sqliteAdjustMethodWrap" style="display:none"'));
  assert.ok(html.includes('id="sqliteAdjustBatchWrap" style="display:none"'));
  assert.ok(html.includes('#sqliteAdjustMethodWrap[style*="none"]'));
  assert.ok(html.includes('#sqliteAdjustBatchWrap[style*="none"]'));
});
