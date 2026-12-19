const test = require("node:test");
const assert = require("node:assert/strict");
const { planLegacyTransactions } = require("./plan-legacy-transactions.cjs");

test("legacy transaction planner validates linked purchases, sales, returns and stock history without writes", () => {
  const data = {
    locations: ["Shop 1", "Main Godown"],
    products: [{ id: "p1", type: "accessory" }],
    suppliers: [{ id: "sup1", name: "Supplier" }],
    batches: [{ id: "b1" }],
    purchases: [{ id: "purchase1", productId: "p1", location: "Main Godown", qty: 4, unitPrice: 80, batchId: "b1", supplierId: "sup1" }],
    sales: [{ id: "sale1", invoiceNo: "INV-1", location: "Shop 1", subtotal: 200, discount: 0, total: 200, items: [{ productId: "p1", qty: 2, unitPrice: 100, batchAllocations: [{ batchId: "b1", qty: 2 }] }] }],
    returns: [{ id: "return1", type: "customer", productId: "p1", location: "Shop 1", qty: 1, saleId: "sale1", saleItemIndex: 0, batchAllocations: [{ batchId: "b1", qty: 1 }] }],
    damages: [{ id: "damage1", productId: "p1", location: "Shop 1", qty: 1, costLayers: [{ batchId: "b1", qty: 1 }] }],
    transfers: [{ id: "transfer1", productId: "p1", from: "Main Godown", to: "Shop 1", qty: 1, batchId: "b1" }],
    stockOuts: [{ id: "out1", productId: "p1", location: "Shop 1", qty: 1, batchId: "b1" }],
    adjustments: [{ id: "adjust1", productId: "p1", location: "Shop 1", qty: 1, before: 0, after: 1 }],
    supplierPayments: [{ id: "payment1", supplierId: "sup1", amount: 100 }],
    purchaseReturns: [{ id: "pr1", productId: "p1", location: "Main Godown", qty: 1, purchaseId: "purchase1", supplierId: "sup1", batchId: "b1" }]
  };
  const report = planLegacyTransactions(data);
  assert.equal(report.ready, true, report.blockers.join("\n"));
  assert.equal(report.counts.sales, 1);
  assert.equal(report.counts.saleItems, 1);
  assert.equal(report.sourceTotals.purchaseLineValueMinor, 32000);
  assert.equal(report.sourceTotals.saleLineValueMinor, 20000);
  assert.match(report.note, /Read-only/);
});

test("legacy transaction planner blocks orphaned references, duplicate IDs and invalid quantities", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "p1" }],
    sales: [
      { id: "s1", location: "Shop 1", items: [{ productId: "missing", qty: 0, unitPrice: -1, batchAllocations: [{ batchId: "gone" }] }] },
      { id: "s1", location: "Unknown Shop", items: [{ productId: "p1", qty: 1, unitPrice: 10 }] }
    ],
    returns: [{ id: "r1", type: "customer", productId: "p1", location: "Shop 1", qty: 1, saleId: "missing-sale", saleItemIndex: -1 }]
  });
  assert.equal(report.ready, false);
  assert.ok(report.blockers.some(x => x.includes("Duplicate sale ID")));
  assert.ok(report.blockers.some(x => x.includes("unknown product")));
  assert.ok(report.blockers.some(x => x.includes("invalid quantity")));
  assert.ok(report.blockers.some(x => x.includes("missing batch")));
  assert.ok(report.blockers.some(x => x.includes("unknown location")));
  assert.ok(report.blockers.some(x => x.includes("unknown original sale")));
});

test("legacy transaction planner accepts an empty history but rejects malformed input", () => {
  assert.equal(planLegacyTransactions({}).ready, true);
  assert.throws(() => planLegacyTransactions([]), /data object/);
});


test("legacy transaction planner accepts valid 15-digit IMEIs in sale items", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "mobile1" }],
    sales: [{
      id: "sale-imei",
      invoiceNo: "IMEI-1",
      location: "Shop 1",
      total: 12000,
      items: [{ productId: "mobile1", qty: 1, unitPrice: 12000, imei: "123456789012345" }]
    }]
  });
  assert.equal(report.ready, true, report.blockers.join("\n"));
});

test("legacy transaction planner matches customer return IMEIs after whitespace normalization", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "mobile1" }],
    sales: [{
      id: "sale-imei-return",
      invoiceNo: "IMEI-RETURN-1",
      location: "Shop 1",
      total: 12000,
      items: [{ productId: "mobile1", qty: 1, unitPrice: 12000, imei: "123456789012345" }]
    }],
    returns: [{
      id: "return-imei",
      type: "customer",
      productId: "mobile1",
      location: "Shop 1",
      qty: 1,
      imei: "123 456 789 012 345"
    }]
  });
  assert.equal(report.ready, true, report.blockers.join("\n"));
});


test("legacy transaction planner supports uppercase IMEI fields used by older exports", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "mobile1" }],
    sales: [{
      id: "sale-uppercase-imei",
      invoiceNo: "IMEI-UPPER-1",
      location: "Shop 1",
      total: 12000,
      items: [{ productId: "mobile1", qty: 1, unitPrice: 12000, IMEI: "123456789012345" }]
    }],
    returns: [{
      id: "return-uppercase-imei",
      type: "customer",
      productId: "mobile1",
      location: "Shop 1",
      IMEI: "123456789012345"
    }]
  });
  assert.equal(report.ready, true, report.blockers.join("\n"));
});


test("legacy transaction planner blocks duplicate IMEIs and IMEI sale quantities above one", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "mobile1" }],
    sales: [{
      id: "sale-one",
      location: "Shop 1",
      items: [
        { productId: "mobile1", qty: 1, unitPrice: 10000, imei: "123456789012345" },
        { productId: "mobile1", qty: 2, unitPrice: 10000, imei: "123456789012345" }
      ]
    }]
  });
  assert.equal(report.ready, false);
  assert.ok(report.blockers.some(x => x.includes("quantity is not exactly one")));
  assert.ok(report.blockers.some(x => x.includes("duplicates an IMEI")));
});

test("legacy transaction planner blocks invalid purchase and sale GST percentages", () => {
  const report = planLegacyTransactions({
    locations: ["Shop 1"],
    products: [{ id: "p1" }],
    purchases: [{ id: "purchase-tax", productId: "p1", location: "Shop 1", qty: 1, unitPrice: 100, gstPercent: 101 }],
    sales: [{
      id: "sale-tax",
      location: "Shop 1",
      items: [{ productId: "p1", qty: 1, unitPrice: 100, gstRate: -1 }]
    }]
  });
  assert.equal(report.ready, false);
  assert.ok(report.blockers.some(x => x.includes("Purchase row 1 has an invalid GST percentage")));
  assert.ok(report.blockers.some(x => x.includes("Sale sale-tax item 1 has an invalid GST percentage")));
});


test("legacy transaction planner reconciles GST-inclusive invoice totals without adding GST twice", () => {
  const report = planLegacyTransactions({
    locations:["Shop 1"],
    products:[{id:"p1",type:"accessory"}],
    sales:[{
      id:"inclusive-sale",invoiceNo:"GST-IN-1",location:"Shop 1",invoiceType:"gst",
      subtotal:118,discount:0,gstAmount:18,taxableTotal:100,total:118,
      items:[{productId:"p1",qty:1,unitPrice:118,amount:118,gstRate:18,taxType:"inclusive"}]
    }]
  });
  assert.equal(report.ready,true,report.blockers.join("\n"));
});

test("legacy transaction planner blocks invoice totals inconsistent with discount or GST treatment", () => {
  const report = planLegacyTransactions({
    locations:["Shop 1"],
    products:[{id:"p1",type:"accessory"}],
    sales:[{
      id:"bad-total",invoiceNo:"GST-BAD-1",location:"Shop 1",invoiceType:"gst",
      subtotal:100,discount:10,gstAmount:18,taxableTotal:90,total:108,
      items:[{productId:"p1",qty:1,unitPrice:100,amount:100,gstRate:18,taxType:"exclusive"}]
    }]
  });
  assert.equal(report.ready,false);
  assert.ok(report.blockers.some(message=>message.includes("total does not reconcile")));
});


test("legacy transaction planner blocks over-returned quantities and return product mismatches",()=>{
  const overReturned=planLegacyTransactions({
    locations:["Shop 1"],products:[{id:"p1",type:"accessory"},{id:"p2",type:"accessory"}],
    sales:[{id:"sale-return-limit",location:"Shop 1",items:[{productId:"p1",qty:1,unitPrice:100}]}],
    returns:[
      {id:"return-limit-1",type:"customer",productId:"p1",location:"Shop 1",saleId:"sale-return-limit",saleItemIndex:0,qty:1},
      {id:"return-limit-2",type:"customer",productId:"p1",location:"Shop 1",saleId:"sale-return-limit",saleItemIndex:0,qty:1}
    ]
  });
  assert.equal(overReturned.ready,false);
  assert.ok(overReturned.blockers.some(message=>message.includes("exceed the quantity sold")));

  const wrongProduct=planLegacyTransactions({
    locations:["Shop 1"],products:[{id:"p1",type:"accessory"},{id:"p2",type:"accessory"}],
    sales:[{id:"sale-return-product",location:"Shop 1",items:[{productId:"p1",qty:1,unitPrice:100}]}],
    returns:[{id:"return-wrong-product",type:"customer",productId:"p2",location:"Shop 1",saleId:"sale-return-product",saleItemIndex:0,qty:1}]
  });
  assert.equal(wrongProduct.ready,false);
  assert.ok(wrongProduct.blockers.some(message=>message.includes("product does not match its original sale item")));
});

test("legacy transaction planner blocks invalid IMEI return quantities and unknown return conditions",()=>{
  const report=planLegacyTransactions({
    locations:["Shop 1"],products:[{id:"mobile1",type:"mobile"}],
    sales:[{id:"sale-imei-qty",location:"Shop 1",items:[{productId:"mobile1",qty:1,unitPrice:10000,imei:"123456789012345"}]}],
    returns:[{id:"return-imei-qty",type:"customer",productId:"mobile1",location:"Shop 1",qty:2,imei:"123456789012345",condition:"unknown"}]
  });
  assert.equal(report.ready,false);
  assert.ok(report.blockers.some(message=>message.includes("IMEI but quantity is not exactly one")));
  assert.ok(report.blockers.some(message=>message.includes("invalid customer return condition")));
});
