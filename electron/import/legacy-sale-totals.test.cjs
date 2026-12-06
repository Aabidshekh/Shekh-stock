const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateLegacySaleTotals } = require("./legacy-sale-totals.cjs");

test("calculates exclusive GST after discount and keeps inclusive GST inside the line price", () => {
  const totals = calculateLegacySaleTotals({
    invoiceType:"gst",
    discount:10,
    items:[
      { qty:1, unitPrice:100, amount:100, gstRate:18, taxType:"exclusive" },
      { qty:1, unitPrice:118, amount:118, gstRate:18, taxType:"inclusive" }
    ]
  });
  assert.equal(totals.subtotalMinor,21800);
  assert.equal(totals.discountMinor,1000);
  assert.equal(totals.gstMinor,3434);
  assert.equal(totals.taxableTotalMinor,19083);
  assert.equal(totals.lineDetails.reduce((sum,line)=>sum+line.taxableMinor,0),totals.taxableTotalMinor);
  assert.equal(totals.lineDetails.reduce((sum,line)=>sum+line.taxMinor,0),totals.gstMinor);
  assert.equal(totals.lineDetails.reduce((sum,line)=>sum+line.totalMinor,0),totals.totalMinor);
  assert.equal(totals.totalMinor,22517);
  assert.equal(totals.lineDetails.length,2);
});

test("non-GST invoices ignore GST while retaining the discount", () => {
  const totals = calculateLegacySaleTotals({
    invoiceType:"non-gst", discount:25,
    items:[{qty:2,unitPrice:100,amount:200,gstRate:18,taxType:"exclusive"}]
  });
  assert.equal(totals.gstMinor,0);
  assert.equal(totals.totalMinor,17500);
});

test("rejects unsafe or inconsistent sale values", () => {
  assert.throws(()=>calculateLegacySaleTotals({invoiceType:"gst",discount:101,items:[{qty:1,unitPrice:100,gstRate:18}]}),/discount/);
  assert.throws(()=>calculateLegacySaleTotals({invoiceType:"gst",items:[{qty:1,unitPrice:100,gstRate:101}]}),/GST percentage/);
  assert.throws(()=>calculateLegacySaleTotals({invoiceType:"gst",items:[{qty:1,unitPrice:100,taxType:"unknown"}]}),/tax type/);
});
