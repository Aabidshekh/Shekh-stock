"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");

test("Customer Return preserves original invoice, sold item, quantity, condition and reason controls",()=>{
  for(const id of [
    "returns","sqliteCustomerReturnPanel","sqliteCustomerReturnForm","sqliteReturnSale",
    "sqliteReturnSaleItem","sqliteCustomerReturnQtyWrap","sqliteCustomerReturnQty",
    "sqliteReturnCondition","sqliteCustomerReturnReason","sqliteCustomerReturnStatus",
    "returnRows","returnSearch"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Mobile returns must match the sold IMEI"));
  assert.ok(html.includes("accessory returns cannot exceed the unreturned quantity"));
  assert.ok(html.includes("Save Customer Return"));
});

test("Customer Return uses compact section headings while retaining invoice-linked controls",()=>{
  assert.ok(html.includes('class="customer-return-section-heading"><strong>Original sale and item</strong>'));
  assert.ok(html.includes('class="customer-return-section-heading"><strong>Condition &amp; return reason</strong>'));
  assert.ok(html.includes("html body.ss-desktop-mode #returns.active #sqliteCustomerReturnForm>.customer-return-section-heading{grid-column:1/-1!important;"));
});

test("Customer Return desktop workspace fills the panel and aligns invoice/condition fields",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #returns.active>.panel#sqliteCustomerReturnPanel{display:block!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #returns.active>.panel#sqliteCustomerReturnPanel>form#sqliteCustomerReturnForm{display:grid!important;grid-template-columns:minmax(180px,220px) minmax(0,1fr)!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #returns.active #sqliteCustomerReturnForm>#sqliteCustomerReturnQtyWrap{grid-column:1/-1!important;display:grid!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #returns.active #sqliteCustomerReturnForm>button{grid-column:2!important;"));
});
