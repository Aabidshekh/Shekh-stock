const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeHeader, detectDelimiter, parseDelimitedText, planMappedImport } = require("./external-import.cjs");

test("normalizes headers and detects common export separators", () => {
  assert.equal(normalizeHeader(" IMEI Number "), "imei_number");
  assert.equal(detectDelimiter("Name;Price"), ";");
  assert.equal(detectDelimiter("Name\tPrice"), "\t");
});

test("parses quoted commas, escaped quotes, and multiline cells", () => {
  const parsed = parseDelimitedText('Name,Note,Price\r\nCase,"Blue, ""premium"" case",120\r\nCable,"Line one\nLine two",80');
  assert.deepEqual(parsed.headers, ["Name", "Note", "Price"]);
  assert.equal(parsed.rows[0].values.Note, 'Blue, "premium" case');
  assert.equal(parsed.rows[1].values.Note, "Line one\nLine two");
  assert.deepEqual(parsed.issues, []);
});

test("reports malformed quoting, duplicate headers and inconsistent row widths", () => {
  const parsed = parseDelimitedText('Name,Name\nA,B,C\n"unfinished,2');
  assert.ok(parsed.issues.some(issue => issue.message.includes("Duplicate column header")));
  assert.ok(parsed.issues.some(issue => issue.message.includes("Expected 2 columns")));
  assert.ok(parsed.issues.some(issue => issue.message.includes("not closed")));
});

test("mapping preview blocks missing required mappings and duplicate identifiers", () => {
  const parsed = parseDelimitedText("Product Name,Barcode,Qty\nCase,89001,4\nCable,89001,3");
  const report = planMappedImport({
    headers: parsed.headers, rows: parsed.rows,
    mapping: { name: "Product Name", barcode: "Barcode", quantity: "Qty" },
    requiredFields: ["name", "barcode", "quantity"], uniqueFields: ["barcode"],
    validateRow: row => Number.isSafeInteger(Number(row.quantity)) && Number(row.quantity) > 0 ? [] : ["quantity must be a positive whole number."]
  });
  assert.equal(report.ready, false);
  assert.equal(report.counts.mappedRows, 2);
  assert.equal(report.counts.invalidRows, 1);
  assert.match(report.rowErrors[0].errors[0], /duplicates row/);
  assert.equal(report.note.includes("No database"), true);
});

test("mapping preview is read-only and does not accept an absent source column", () => {
  const parsed = parseDelimitedText("Name,Qty\nCase,2");
  const report = planMappedImport({
    headers: parsed.headers, rows: parsed.rows,
    mapping: { name: "Name", quantity: "Missing" },
    requiredFields: ["name", "quantity"]
  });
  assert.equal(report.ready, false);
  assert.ok(report.blockers.some(message => message.includes("missing source column")));
});


test("strips a UTF-8 BOM and enforces the import byte-size limit", () => {
  const parsed = parseDelimitedText("\uFEFFName,Qty\nCase,2");
  assert.deepEqual(parsed.headers, ["Name", "Qty"]);
  assert.throws(() => parseDelimitedText("Name\n" + "x".repeat(40), { maxBytes: 20 }), /20 MB safety limit/);
});
