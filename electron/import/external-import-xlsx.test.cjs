const test = require("node:test");
const assert = require("node:assert/strict");
const { deflateRawSync } = require("node:zlib");
const { parseXlsxWorkbook, parseXlsxSheet, readZipEntries } = require("./external-import-xlsx.cjs");
const { previewProfileImport } = require("./import-profiles.cjs");

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, source] of Object.entries(entries)) {
    const filename = Buffer.from(name);
    const data = Buffer.from(source);
    const compressed = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(filename.length, 26);
    locals.push(local, filename, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(filename.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, filename);
    offset += local.length + filename.length + compressed.length;
  }
  const centralBuffer = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuffer, end]);
}
function workbookFixture() {
  return zip({
    "xl/workbook.xml": '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Inventory" sheetId="1" r:id="rId1"/><sheet name="Notes" sheetId="2" r:id="rId2"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
    "xl/sharedStrings.xml": '<sst><si><t>Product Name</t></si><si><t>USB Cable</t></si><si><r><t>Purchase </t></r><r><t>Price</t></r></si></sst>',
    "xl/styles.xml": '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="000000"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Quantity</t></is></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="inlineStr"><is><t>Barcode</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>12</v></c><c r="C2"><v>35.50</v></c><c r="D2" s="1"><v>123</v></c></row><row r="3"><c r="B3"><f>SUM(B2:B2)</f><v>12</v></c></row></sheetData></worksheet>',
    "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Note</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Do not import</t></is></c></row></sheetData></worksheet>'
  });
}

test("reads XLSX sheets, shared strings, inline strings and numeric values without evaluating formulas", () => {
  const workbook = parseXlsxWorkbook(workbookFixture());
  assert.deepEqual(workbook.sheets.map(sheet => sheet.name), ["Inventory", "Notes"]);
  const parsed = parseXlsxSheet(workbook, "Inventory");
  assert.deepEqual(parsed.headers, ["Product Name", "Quantity", "Purchase Price", "Barcode"]);
  assert.equal(parsed.rows.length, 1);
  assert.deepEqual(parsed.rows[0].values, { "Product Name": "USB Cable", Quantity: "12", "Purchase Price": "35.50", Barcode: "000123" });
  assert.ok(parsed.issues.some(issue => issue.line === 3 && issue.message.includes("Formula cells are not evaluated")));
  const preview = previewProfileImport(parsed, "products", {}, { productType:"accessory" });
  assert.equal(preview.ready, false, "formula cells must block import until replaced with fixed values");
});

test("requires a valid selected sheet and rejects invalid workbook bytes", () => {
  const workbook = parseXlsxWorkbook(workbookFixture());
  assert.throws(() => parseXlsxSheet(workbook, "Missing"), /Choose a worksheet/);
  assert.throws(() => parseXlsxWorkbook(Buffer.from("not a workbook")), /not a valid .xlsx/);
});

test("rejects corrupted ZIP entry data before parsing worksheet contents", () => {
  const buffer = workbookFixture();
  buffer[45] ^= 0xff;
  assert.throws(() => parseXlsxWorkbook(buffer), /integrity verification|ZIP directory|decompressed/);
});


test("rejects unsafe ZIP paths in an Excel workbook", () => {
  const archive = zip({ "../outside.xml":"<outside/>" });
  assert.throws(() => readZipEntries(archive), /unsafe file path/);
});
