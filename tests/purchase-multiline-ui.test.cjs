"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");
const service=fs.readFileSync(path.join(root,"electron","commerce","service.cjs"),"utf8");
const database=fs.readFileSync(path.join(root,"electron","database","database.cjs"),"utf8");
const billDateMigration=fs.readFileSync(path.join(root,"electron","database","migrations","043_purchase_supplier_bill_date.sql"),"utf8");

test("normalized Purchase workspace supports repeatable invoice item lines",()=>{
  for(const id of ["sqlitePurchaseLines","sqlitePurchaseAddLine","sqlitePurchaseSubtotal","sqlitePurchaseTaxTotal","sqlitePurchaseGrandTotal","sqlitePurchaseTotalLines"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("One supplier invoice can include multiple products and batches"));
  assert.ok(ui.includes("const addLine="));
  assert.ok(ui.includes("data-remove-purchase-line"));
  assert.ok(ui.includes("items};"));
  assert.ok(ui.includes("result.itemCount"));
});

test("each Purchase line validates mobile IMEIs and accessory quantities before one atomic invoice submit",()=>{
  assert.ok(ui.includes('row.querySelector("[data-line-imeis]")'));
  assert.ok(ui.includes('row.querySelector("[data-line-qty]")'));
  assert.ok(ui.includes("Duplicate IMEI appears on more than one purchase line."));
  assert.ok(service.includes("Every purchased mobile phone must have one unique 15-digit IMEI."));
  assert.ok(service.includes("const createPurchaseTx = db.transaction"));
  assert.ok(service.includes("for (const item of prepared)"));
  assert.ok(service.includes("if (idempotencyKey)"));
});

test("Purchase barcode and IMEI scans are assigned to the active invoice line",()=>{
  assert.ok(ui.includes('row.querySelector("[data-line-scan]")'));
  assert.ok(ui.includes("Product barcode not found in the active catalogue."));
  assert.ok(ui.includes("IMEI added to this purchase line."));
  assert.ok(ui.includes("await setRowProduct(row,p.id)"));
});

test("Purchase invoice totals are calculated from all lines in integer paise",()=>{
  assert.ok(ui.includes("const line=qty*cost,lineTax=Math.round(line*gst/100)"));
  assert.ok(ui.includes('$("sqlitePurchaseGrandTotal").textContent=money(total)'));
  assert.ok(ui.includes("items.push({productId:p.id,quantity,unitCostMinor:cost,unitSellingPriceMinor:selling,gstPercent:gst"));
});

test("supplier bill number and bill date are stored and shown in purchase history",()=>{
  assert.ok(html.includes('id="sqlitePurchaseNumber"'));
  assert.ok(html.includes('id="sqlitePurchaseBillDate"'));
  assert.ok(html.includes("purchase-lines-header"));
  assert.ok(html.includes("<span>Batch</span>"));
  assert.ok(ui.includes('data-line-batch'));
  assert.ok(ui.includes('batchNumber:row.querySelector("[data-line-batch]").value.trim()'));
  assert.ok(ui.includes('supplierBillDate:$("sqlitePurchaseBillDate").value'));
  assert.ok(ui.includes("date(p.supplier_bill_date||p.created_at)"));
  assert.ok(ui.includes("Bill date: \"+date(p.supplier_bill_date||p.created_at)"));
  assert.ok(ui.includes('localDateKey(new Date())'));
  assert.ok(service.includes("supplierBillDate"));
  assert.ok(service.includes("supplier_bill_date"));
  assert.ok(service.includes("Supplier bill date must be a valid YYYY-MM-DD date."));
  assert.ok(service.includes("p.supplier_bill_date"));
  assert.ok(database.includes("const SCHEMA_VERSION = 43;"));
  assert.ok(database.includes("043_purchase_supplier_bill_date.sql"));
  assert.match(billDateMigration,/ALTER TABLE purchases ADD COLUMN supplier_bill_date TEXT/);
});

test("Purchase invoice header keeps supplier, location, bill number and date in one compact desktop row",()=>{
  assert.ok(html.includes("grid-template-columns:minmax(190px,1.4fr) minmax(170px,1fr) minmax(160px,1fr) minmax(160px,1fr)!important"));
  assert.ok(html.includes('class="purchase-section-heading"><strong>Supplier &amp; receiving location</strong>'));
  assert.ok(html.includes('class="purchase-section-heading"><strong>Purchase invoice items</strong>'));
  assert.ok(html.includes("html body.ss-desktop-mode #purchase.active #sqlitePurchaseEntryForm .purchase-invoice-meta>div{grid-column:auto!important;"));
  assert.ok(html.includes("html body.ss-desktop-mode #purchase.active #sqlitePurchaseEntryForm>.purchase-section-heading{grid-column:1/-1!important;"));
});

test("Purchase invoice items use compact table-like separators rather than rounded row cards",()=>{
  assert.ok(html.includes("#purchase .sqlite-purchase-line{border:0!important;border-bottom:1px solid #e8eaf3!important;border-radius:0!important;background:transparent!important;padding:10px 8px!important}"));
  assert.ok(html.includes("#purchase .purchase-lines-header{border-bottom:1px solid #e8eaf3!important;"));
});
test("Purchase Entry workspace removes the stale guide rail and fills the panel width",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #purchase>.panel#sqlitePurchaseEntryPanel{display:block!important;grid-template-columns:1fr!important;width:100%!important;min-width:0!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #purchase>.panel#sqlitePurchaseEntryPanel>form#sqlitePurchaseEntryForm{grid-column:1/-1!important;grid-row:auto!important;width:100%!important;max-width:none!important}"));
});
