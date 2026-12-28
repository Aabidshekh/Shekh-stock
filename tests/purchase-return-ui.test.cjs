"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");

test("Purchase Return preserves original-purchase, IMEI, quantity, reason, reference and history controls",()=>{
  for(const id of [
    "purchaseReturns","sqlitePurchaseReturnPanel","sqlitePurchaseReturnForm",
    "sqliteReturnPurchase","sqliteReturnItem","sqliteReturnImeiWrap","sqliteReturnImei",
    "sqliteReturnQtyWrap","sqliteReturnQty","sqliteReturnReason","sqliteReturnReference",
    "sqlitePurchaseReturnStatus","purchaseReturnSearch","purchaseReturnRows"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Only available quantities from purchased batches can be returned."));
  assert.ok(html.includes("Select the original purchase and item."));
  assert.ok(html.includes("Save Purchase Return"));
});

test("Purchase Return uses compact section headings without changing original-purchase traceability",()=>{
  assert.ok(html.includes('class="purchase-return-section-heading"><strong>Original purchase and item</strong>'));
  assert.ok(html.includes('class="purchase-return-section-heading"><strong>Return details</strong>'));
  assert.ok(html.includes("html body.ss-desktop-mode #purchaseReturns.active #sqlitePurchaseReturnForm>.purchase-return-section-heading{grid-column:1/-1!important;"));
});

test("Purchase Return desktop form uses the full panel width and aligned field columns",()=>{
  assert.ok(html.includes("#purchaseReturns>.panel#sqlitePurchaseReturnPanel{display:block!important;grid-template-columns:1fr!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("#purchaseReturns>.panel#sqlitePurchaseReturnPanel>form#sqlitePurchaseReturnForm{display:grid!important;grid-column:1/-1!important;grid-row:auto!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("#purchaseReturns #sqlitePurchaseReturnForm>button{grid-column:2!important;"));
  assert.ok(html.includes("@media(max-width:760px)"));
  assert.ok(html.includes("#purchaseReturns>.panel#sqlitePurchaseReturnPanel{display:block!important;grid-template-columns:1fr!important;width:100%!important}"));
});
