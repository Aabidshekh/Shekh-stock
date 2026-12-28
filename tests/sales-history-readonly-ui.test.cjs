"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const appUi=fs.readFileSync(path.join(__dirname,"..","renderer","app-ui.js"),"utf8");
function sourceBetween(start,end){
 const from=appUi.indexOf(start);assert.notEqual(from,-1,start);
 const to=appUi.indexOf(end,from+start.length);assert.notEqual(to,-1,end);
 return appUi.slice(from,to);
}

test("SQLite Sales History is read-only and exposes only invoice viewing and printing",()=>{
 const history=sourceBetween("async function renderSqliteSalesHistory()","async function showSqliteSaleDetails");
 const details=sourceBetween("async function showSqliteSaleDetails(saleId)","function printSqliteInvoice");
 const print=sourceBetween("function printSqliteInvoice(sale,items,taxSummary)","function bindSqliteSalesHistory");
 assert.ok(history.includes("getSalesHistory({token,filters})"));
 assert.ok(history.includes("Completed invoices are read-only."));
 assert.ok(history.includes("data-sqlite-sale-id"));
 assert.ok(details.includes("getSaleDetails({token:window.shekhDesktopSession.token,saleId})"));
 assert.ok(details.includes("id='sqlitePrintInvoice'>Print Invoice"));
 assert.doesNotMatch(details,/<input|<select|<textarea|<form|updateSale|deleteSale|voidSale/i);
 assert.doesNotMatch(print,/updateSale|deleteSale|voidSale|createSale/i);
});

test("SQLite Sales History is scoped to the selected shop unless the owner selects Godown view",()=>{
 const history=sourceBetween("async function renderSqliteSalesHistory()","async function showSqliteSaleDetails");
 assert.ok(history.includes("if(!isGodownView())"));
 assert.ok(history.includes("filters.locationId=selectedLocation.id"));
 assert.ok(history.includes("getLocations({token})"));
});
