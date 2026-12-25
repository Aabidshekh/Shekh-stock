"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(root,"renderer","customer-statement-export.js"),"utf8");
const window={};
vm.runInNewContext(source,{window,Intl,Number,String,Array,Object,JSON});
const buildCsv=window.shekhCustomerStatementExport?.buildCsv;

test("customer statement CSV includes customer identity, entries and paise-accurate INR balances",()=>{
 assert.equal(typeof buildCsv,"function");
 const csv=buildCsv({customer:{name:"Aamir Mobile",phone:"9876543210"},entries:[
  {entry_date:"2026-12-25",entry_type:"sale",note:"Invoice INV-1",location_name:"Shop 1",direction:"debit",amount_minor:125050,running_balance_minor:125050},
  {entry_date:"2026-12-26",entry_type:"receipt",reference:"UPI-REF",location_name:"Shop 1",direction:"credit",amount_minor:25000,running_balance_minor:100050,allocation_references:[{reference:"INV-1",amount_minor:12500,location_name:"Shop 1"},{reference:"INV-2",amount_minor:12500,location_name:"Shop 1"}]}
 ]});
 const rows=csv.split("\r\n");
 assert.match(rows[0],/Customer,Mobile,Date,Entry,Details,Location,Debit \(INR\),Credit \(INR\),Running Balance \(INR\)/);
 assert.match(rows[1],/Aamir Mobile/);
 assert.match(rows[1],/1250\.50/);
 assert.match(rows[2],/250\.00/);
 assert.match(rows[2],/1000\.50/);
 assert.match(rows[2],/Applied: INV-1: 125\.00 \(Shop 1\); INV-2: 125\.00 \(Shop 1\)/);
});

test("customer statement CSV safely quotes delimiters, quotes, newlines and formula-like text",()=>{
 const csv=buildCsv({customer:{name:"Aamir, \"The Shop\"",phone:"  =HYPERLINK(\"x\")"},entries:[
  {entry_date:"2026-12-25",entry_type:"udhaar",note:"First line, \"quoted\"\n=SUM(1,1)",location_name:"Shop, 1",direction:"debit",amount_minor:100,running_balance_minor:100}
 ]});
 assert.match(csv,/\"Aamir, \"\"The Shop\"\"\"/);
 assert.match(csv,/"\x27  =HYPERLINK/);
 assert.ok(csv.includes('"First line, ""quoted""\n=SUM(1,1)"'));
 assert.match(csv,/\"Shop, 1\"/);
});

test("customer statement CSV preserves negative advance balances and exports empty statements",()=>{
 const csv=buildCsv({customer:{name:"Rizwan",phone:""},entries:[
  {entry_date:"2026-12-25",entry_type:"receipt",note:"Advance",location_name:"Shop 2",direction:"credit",amount_minor:5000,running_balance_minor:-5000}
 ]});
 assert.match(csv,/-50\.00/);
 const empty=buildCsv({customer:{name:"Sana",phone:null},entries:[]});
 assert.equal(empty.split("\r\n").length,1);
});

test("customer statement CSV rejects malformed ledger amounts and directions",()=>{
 assert.throws(()=>buildCsv({customer:{name:"A"},entries:[{direction:"debit",amount_minor:0,running_balance_minor:0}]}),/amount/i);
 assert.throws(()=>buildCsv({customer:{name:"A"},entries:[{direction:"other",amount_minor:100,running_balance_minor:100}]}),/direction/i);
});
