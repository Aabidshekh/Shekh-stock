const test = require("node:test");
const assert = require("node:assert/strict");
const { parseDelimitedText } = require("./external-import.cjs");
const { PROFILES, parseNumericCell, suggestProfileMapping, previewProfileImport } = require("./import-profiles.cjs");

test("suggests product fields from common Indian inventory export headers", () => {
  const parsed = parseDelimitedText("Product Name,Item Code,Barcode,Purchase Rate,MRP,GST,Category\nUSB Cable,C-1,89001,35.50,60,18,Cables");
  const mapping = suggestProfileMapping(parsed.headers, "products");
  assert.equal(mapping.name, "Product Name");
  assert.equal(mapping.sku, "Item Code");
  assert.equal(mapping.barcode, "Barcode");
  assert.equal(mapping.purchasePrice, "Purchase Rate");
  assert.equal(mapping.sellingPrice, "MRP");
  const preview = previewProfileImport(parsed, "products", {}, {productType:"accessory"});
  assert.equal(preview.ready, true);
  assert.equal(preview.counts.validRows, 1);
});

test("supplier and customer profiles validate phone and GSTIN formats", () => {
  const suppliers = parseDelimitedText("Supplier Name,Mobile,GST No\nVendor A,9876543210,22AAAAA0000A1Z5");
  assert.equal(previewProfileImport(suppliers, "suppliers").ready, true);
  const bad = parseDelimitedText("Supplier Name,Mobile,GST No\nVendor A,abc,123");
  const report = previewProfileImport(bad, "suppliers");
  assert.equal(report.ready, false);
  assert.equal(report.rowErrors.length, 1);
});

test("location profile only accepts shop and godown types", () => {
  const parsed = parseDelimitedText("Shop Name,Location Type\nMain Shop,shop\nWarehouse,warehouse");
  const report = previewProfileImport(parsed, "locations");
  assert.equal(report.ready, false);
  assert.equal(report.rowErrors.length, 1);
});

test("opening stock requires a product identifier, valid location, positive quantity and 15 digit IMEI", () => {
  const parsed = parseDelimitedText("Product Name,Shop,Qty,IMEI\nPhone A,Main Shop,1,123456789012345\nPhone B,Main Shop,0,123");
  const report = previewProfileImport(parsed, "opening_stock");
  assert.equal(report.ready, false);
  assert.equal(report.counts.mappedRows, 2);
  assert.equal(report.rowErrors.length, 1);
  assert.ok(report.rowErrors[0].errors.some(error => error.includes("positive whole number")));
  assert.ok(report.rowErrors[0].errors.some(error => error.includes("15 digits")));
});

test("unknown profiles are rejected and optional unmapped fields are identified", () => {
  assert.throws(() => suggestProfileMapping(["Name"], "not-a-profile"), /Unknown import profile/);
  const parsed = parseDelimitedText("Name\nUSB Cable");
  const report = previewProfileImport(parsed, "products", {}, {productType:"accessory"});
  assert.equal(report.ready, true);
  assert.ok(report.unmappedOptionalFields.includes("barcode"));
});

test("parses rupee symbols, Rs prefixes and Indian comma grouping", () => {
  assert.equal(parseNumericCell("₹ 1,20,500.50"), 120500.5);
  assert.equal(parseNumericCell("Rs. 2,450"), 2450);
  const parsed = parseDelimitedText(`Product Name,Purchase Price,MRP\nCable,"₹ 1,200.50","Rs. 1,499"`);
  const preview = previewProfileImport(parsed, "products", {}, {productType:"accessory"});
  assert.equal(preview.ready, true);
});

test("does not silently assume all imported products are accessories", () => {
  const parsed = parseDelimitedText("Name,SKU\nPhone A,P-1");
  const blocked = previewProfileImport(parsed, "products");
  assert.equal(blocked.ready, false);
  assert.ok(blocked.blockers.some(message => message.includes("Product type is not mapped")));
  const explicit = previewProfileImport(parsed, "products", {}, {productType:"mobile"});
  assert.equal(explicit.ready, true);
});
