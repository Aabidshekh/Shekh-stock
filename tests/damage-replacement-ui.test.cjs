"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");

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

test("Damage and Replacement stack at compact desktop widths while remaining side-by-side on wide screens",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #damage{"));
  assert.ok(html.includes("grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important"));
  assert.ok(html.includes("@media(min-width:761px) and (max-width:1120px)"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active{grid-template-columns:minmax(0,1fr)!important;column-gap:0!important;row-gap:14px!important}"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active>.panel#sqliteDamagePanel,"));
  assert.ok(html.includes("body.ss-desktop-mode #damage.active>.panel#sqliteReplacementPanel{grid-column:1!important;width:100%!important;min-width:0!important}"));
});
