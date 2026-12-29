"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const appUi=fs.readFileSync(path.join(__dirname,"..","renderer","app-ui.js"),"utf8");

test("Damage and Replacement preserve independent forms and mobile IMEI controls",()=>{
  for(const id of [
    "damage","sqliteDamagePanel","sqliteReplacementPanel","sqliteDamageForm",
    "sqliteReplacementForm","sqliteDamageLocation","sqliteDamageProduct",
    "sqliteDamageQty","sqliteDamageImeiWrap","sqliteDamageImei","sqliteDamageReason",
    "sqliteReplacementDamage","sqliteReplacementMobileWrap","sqliteReplacementImei","sqliteReplacementQty",
    "sqliteReplacementCost","sqliteReplacementPrice","sqliteReplacementCompany",
    "sqliteReplacementNote"
  ]) assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("Damaged items are removed from usable stock."));
  assert.ok(html.includes("Only received replacement items are added back to usable stock."));
});

test("Damage and Replacement submit exact mobile IMEIs and link received replacements to the original damage record",()=>{
  assert.ok(appUi.includes('const damage={locationId:$("sqliteDamageLocation").value,productId:product.id,quantity,...(deviceId?{deviceId}:{}),reason:'));
  assert.ok(appUi.includes('filters:{locationId,productId}});$("sqliteDamageImei").innerHTML=devices.map'));
  assert.ok(appUi.includes('damageRecordId:damage.id,locationId:damage.location_id,quantity,unitCostMinor:Math.round(cost*100),'));
  assert.ok(appUi.includes('...(mobile?{imei}:{}),'));
  assert.ok(appUi.includes("Mobile replacements need a new 15-digit IMEI."));
  assert.ok(appUi.includes('window.sqliteReplacementDamages=(history.damages||[]).filter(d=>Number(d.quantity)-Number(received[d.id]||0)>0)'));
});

test("Damage and Replacement stack at compact desktop widths while remaining side-by-side on wide screens",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #damage{"));
  assert.ok(html.includes("grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important"));
  assert.ok(html.includes("@media(min-width:761px) and (max-width:1120px)"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active{grid-template-columns:minmax(0,1fr)!important;column-gap:0!important;row-gap:14px!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active>.panel#sqliteDamagePanel,"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active>.panel#sqliteReplacementPanel{grid-column:1!important;width:100%!important;min-width:0!important}"));
});

test("Damage and Replacement toggle required fields with mobile/accessory mode",()=>{
  const damage=appUi.slice(appUi.indexOf("async function syncSqliteDamageDevices"),appUi.indexOf("async function bindNormalizedDamage"));
  const replacement=appUi.slice(appUi.indexOf("async function syncSqliteReplacementFields"),appUi.indexOf("async function bindNormalizedReplacement"));
  assert.ok(damage.includes('$("sqliteDamageImei").required=mobile;$("sqliteDamageQty").required=!mobile;'));
  assert.ok(replacement.includes('$("sqliteReplacementImei").required=mobile;$("sqliteReplacementQty").required=!mobile;'));
});

test("Damage and Replacement use compact unnumbered section headings without changing the split workspace",()=>{
  const damage=html.slice(html.indexOf('<section id="damage"'),html.indexOf('<section id="sales"'));
  assert.equal((damage.match(/class="damage-section-heading"/g)||[]).length,4);
  assert.ok(damage.includes('<strong>Damaged stock</strong>'));
  assert.ok(damage.includes('<strong>Damage details</strong>'));
  assert.ok(damage.includes('<strong>Original damage record</strong>'));
  assert.ok(damage.includes('<strong>Replacement details</strong>'));
  assert.ok(!damage.includes('class="workspace-step-heading"'));
  assert.ok(html.includes("grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important"));
  assert.ok(html.includes("body.ss-desktop-mode #damage{display:block!important}"));
  assert.ok(html.includes("#sqliteDamageStatus"));
  assert.ok(html.includes("#sqliteReplacementStatus"));
  assert.ok(html.includes("align-items:flex-start!important;text-align:left!important;"));
});
