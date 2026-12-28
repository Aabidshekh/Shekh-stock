"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const ui=fs.readFileSync(path.join(__dirname,"..","renderer","app-ui.js"),"utf8");

test("sidebar active state follows delegated data-ui-page navigation",()=>{
  assert.ok(ui.includes('b.getAttribute("data-ui-page")===id'));
  assert.ok(ui.includes('b.getAttribute("onclick")==="show(\'"+id+"\')"'));
});

test("desktop Stock In opens its own normalized workspace instead of redirecting to Purchase",()=>{
  assert.ok(html.includes('<section id="stock" class="stock-in-page">'));
  assert.ok(html.includes('id="stockForm"'));
  assert.ok(html.includes('id="stockScanCode"'));
  assert.ok(html.includes('id="stockProduct"'));
  assert.ok(html.includes('id="stockLocation"'));
  assert.ok(html.includes('id="stockUnitCost"'));
  assert.ok(html.includes('id="stockImeis"'));
  assert.ok(html.includes('id="stockQty"'));
  assert.ok(html.includes('id="stockInStatus"'));
  assert.ok(html.includes("Manual Stock In does not create a supplier due."));
  assert.ok(!ui.includes('if(id==="stock")id="purchase"'));
});

test("Stock In uses normalized purchase batches, preserves IMEI validation and limits receipt to Owner",()=>{
  assert.ok(ui.includes("async function bindNormalizedStockIn()"));
  assert.ok(ui.includes("let sqliteStockInProducts=[],sqliteStockInLocations=[];"));
  const stockInStart=ui.indexOf("async function bindNormalizedStockIn()");
  const stockInEnd=ui.indexOf("async function syncSqlitePurchaseType()",stockInStart);
  assert.ok(stockInStart>=0&&stockInEnd>stockInStart);
  assert.ok(!ui.slice(stockInStart,stockInEnd).includes("message()"));
  assert.ok(ui.includes("const pendingRefresh=sqliteCatalogRefreshPromise;"));
  assert.ok(ui.includes("if(sqliteCatalogRefreshPromise===refreshPromise)sqliteCatalogRefreshPromise=null;"));
  assert.ok(ui.includes('window.shekhDesktop.createPurchase({token:window.shekhDesktopSession.token,purchase:{locationId,supplierName:""'));
  assert.ok(ui.includes('purchaseNumber:"STOCK-IN-"'));
  assert.ok(ui.includes('gstPercent:0,imeis:mobile?deviceImeis:[]'));
  assert.ok(ui.includes('/^\\d{15}$/'));
  assert.ok(ui.includes('const ownerCanReceive=window.shekhDesktopSession.role==="owner"'));
  assert.ok(ui.includes("forEach(control=>control.disabled=!ownerCanReceive)"));
  assert.ok(ui.includes('bindNormalizedStockIn();'));
  assert.ok(ui.includes('form.addEventListener("submit",async event=>{'));
});

test("Stock In uses a compact responsive receiving grid without changing the normalized workflow",()=>{
  assert.ok(html.includes('class="stock-in-section-heading"><strong>Receive stock</strong>'));
  assert.ok(html.includes("html body.ss-desktop-mode #stock.active #stockForm.stock-in-form{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;"));
  assert.ok(html.includes("@media(max-width:1100px){html body.ss-desktop-mode #stock.active #stockForm.stock-in-form{grid-template-columns:repeat(2,minmax(0,1fr))!important}}"));
  assert.ok(html.includes("html body.ss-desktop-mode #stock.active #stockForm .stock-in-form-actions{display:flex!important;justify-content:flex-end!important;"));
  assert.ok(html.includes('#stockForm #stockMobile[style*="display: none"],html body.ss-desktop-mode #stock.active #stockForm #stockAccessory[style*="display: none"]{display:none!important}'));
});

test("Stock In supports product-barcode selection and mobile/accessory quantity modes",()=>{
  assert.ok(ui.includes('const selectByBarcode=value=>'));
  assert.ok(ui.includes('p.barcode||""'));
  assert.ok(ui.includes('imeiWrap.style.display=mobile?"flex":"none"'));
  assert.ok(ui.includes('qtyWrap.style.display=mobile?"none":"flex"'));
  assert.ok(ui.includes('await refreshSqliteCatalogCache();await renderSqliteInventoryOverview();'));
});
