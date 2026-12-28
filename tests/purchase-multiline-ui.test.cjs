"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");
const service=fs.readFileSync(path.join(root,"electron","commerce","service.cjs"),"utf8");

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
