const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { deflateRawSync } = require("node:zlib");
const { openDatabase } = require("../electron/database/database.cjs");
const { createAuthService } = require("../electron/security/auth.cjs");
const { parseDelimitedText, planMappedImport } = require("../electron/import/external-import.cjs");
const { parseXlsxWorkbook, parseXlsxSheet } = require("../electron/import/external-import-xlsx.cjs");
const { previewProfileImport } = require("../electron/import/import-profiles.cjs");
const { createExternalImportService } = require("../electron/import/external-import-service.cjs");

function crc32(buffer) {
  let crc=0xffffffff;
  for(const byte of buffer){
    crc^=byte;
    for(let bit=0;bit<8;bit++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;
  }
  return (crc^0xffffffff)>>>0;
}

function makeZip(entries) {
  const localParts=[],centralParts=[];
  let offset=0,centralSize=0;
  for(const [name,value] of Object.entries(entries)){
    const nameBytes=Buffer.from(name,"utf8"),data=Buffer.from(value,"utf8"),compressed=deflateRawSync(data),crc=crc32(data);
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0,6);local.writeUInt16LE(8,8);
    local.writeUInt16LE(0,10);local.writeUInt16LE(0,12);local.writeUInt32LE(crc,14);
    local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(nameBytes.length,26);local.writeUInt16LE(0,28);
    localParts.push(local,nameBytes,compressed);
    const central=Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);
    central.writeUInt16LE(0,8);central.writeUInt16LE(8,10);central.writeUInt16LE(0,12);central.writeUInt16LE(0,14);
    central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(data.length,24);
    central.writeUInt16LE(nameBytes.length,28);central.writeUInt16LE(0,30);central.writeUInt16LE(0,32);
    central.writeUInt16LE(0,34);central.writeUInt16LE(0,36);central.writeUInt32LE(0,38);central.writeUInt32LE(offset,42);
    centralParts.push(central,nameBytes);
    offset+=local.length+nameBytes.length+compressed.length;
    centralSize+=central.length+nameBytes.length;
  }
  const centralOffset=offset,eocd=Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50,0);eocd.writeUInt16LE(0,4);eocd.writeUInt16LE(0,6);
  const count=Object.keys(entries).length;
  eocd.writeUInt16LE(count,8);eocd.writeUInt16LE(count,10);eocd.writeUInt32LE(centralSize,12);eocd.writeUInt32LE(centralOffset,16);eocd.writeUInt16LE(0,20);
  return Buffer.concat([...localParts,...centralParts,eocd]);
}

function makeWorkbook({formula=false}={}) {
  const workbook='<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Products" sheetId="1" r:id="rId1"/></sheets></workbook>';
  const relationships='<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>';
  const cells=[
    '<c r="A1" t="inlineStr"><is><t>Product Name</t></is></c>',
    '<c r="B1" t="inlineStr"><is><t>Product Type</t></is></c>',
    '<c r="C1" t="inlineStr"><is><t>Sale Price Type</t></is></c>',
    '<c r="A2" t="inlineStr"><is><t>USB Charger</t></is></c>',
    '<c r="B2" t="inlineStr"><is><t>accessory</t></is></c>',
    formula?'<c r="C2"><f>CONCAT("incl","usive")</f><v>inclusive</v></c>':'<c r="C2" t="inlineStr"><is><t>inclusive</t></is></c>'
  ].join("");
  const sheet='<?xml version="1.0"?><worksheet><sheetData><row r="1">'+cells.slice(0,cells.indexOf('<c r="A2"'))+'</row><row r="2">'+cells.slice(cells.indexOf('<c r="A2"'))+'</row></sheetData></worksheet>';
  return makeZip({
    "xl/workbook.xml":workbook,
    "xl/_rels/workbook.xml.rels":relationships,
    "xl/worksheets/sheet1.xml":sheet
  });
}

test("delimited import detects separators, preserves quoted values and reports malformed rows",()=>{
  const parsed=parseDelimitedText('Product Name;SKU;Notes\n"USB; Charger";SKU-1;"Fast ""charge"", blue"\nCable;SKU-2');
  assert.equal(parsed.delimiter,";");
  assert.equal(parsed.headers[0],"Product Name");
  assert.equal(parsed.rows[0].values["Product Name"],"USB; Charger");
  assert.equal(parsed.rows[0].values.Notes,'Fast "charge", blue');
  assert.ok(parsed.issues.some(issue=>issue.message.includes("Expected 3 columns but found 2")));
});

test("mapped import preview blocks missing required fields and duplicate source identifiers",()=>{
  const report=planMappedImport({
    headers:["Name","SKU"],
    rows:[
      {line:2,values:{Name:"Cable",SKU:"SKU-1"}},
      {line:3,values:{Name:"Adapter",SKU:"SKU-1"}},
      {line:4,values:{Name:"",SKU:"SKU-3"}}
    ],
    mapping:{name:"Name",sku:"SKU"},
    requiredFields:["name"],
    uniqueFields:["sku"]
  });
  assert.equal(report.ready,false);
  assert.equal(report.counts.invalidRows,2);
  assert.ok(report.rowErrors.some(row=>row.line===3&&row.errors.some(error=>error.includes("duplicates row 2"))));
  assert.ok(report.rowErrors.some(row=>row.line===4&&row.errors.some(error=>error==="name is required.")));
});

test("XLSX workbook parser reads worksheet names, inline strings and flags formula cells",()=>{
  const workbook=parseXlsxWorkbook(makeWorkbook());
  assert.deepEqual(workbook.sheets.map(sheet=>sheet.name),["Products"]);
  const parsed=parseXlsxSheet(workbook,"Products");
  assert.deepEqual(parsed.headers,["Product Name","Product Type","Sale Price Type"]);
  assert.equal(parsed.rows[0].values["Product Name"],"USB Charger");
  assert.equal(parsed.rows[0].values["Sale Price Type"],"inclusive");
  const formulaSheet=parseXlsxSheet(parseXlsxWorkbook(makeWorkbook({formula:true})),"Products");
  assert.ok(formulaSheet.issues.some(issue=>issue.message.includes("Formula cells are not evaluated")));
  assert.equal(previewProfileImport(formulaSheet,"products",{},{}).ready,false);
  assert.throws(()=>parseXlsxWorkbook(Buffer.from("not an xlsx")),/valid \.xlsx workbook/);
});

test("product import mapping carries icon, HSN and inclusive GST metadata into SQLite",async()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-external-import-"));
  const opened=openDatabase(directory),db=opened.db,auth=createAuthService(db);
  try{
    await auth.setupFirstOwner({username:"owner-import",displayName:"Owner",password:"Correct-Horse-42!"});
    const token=(await auth.login({username:"owner-import",password:"Correct-Horse-42!"})).token;
    const user=auth.requireOwner(token);
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-import','Import Shop','shop')").run();
    const parsed=parseDelimitedText(
      "Product Name,SKU,Barcode,Brand,Model,Category,Product Type,Purchase Price,Selling Price,GST,Low Stock Limit,Icon,HSN Code,Sale Price Type\n"+
      "USB Charger,SKU-1,CHG-001,Shekh,20W,Charger,accessory,200,500,18,5,charger,85044090,inclusive"
    );
    const input={parsed,profile:"products",mapping:{},defaults:{},duplicateMode:"error",fileName:"products.csv"};
    const service=createExternalImportService(db);
    const preview=service.preview(user,input);
    assert.equal(preview.ready,true);
    assert.equal(preview.counts.validRows,1);
    const result=service.import(user,input);
    assert.equal(result.imported,1);
    assert.equal(result.replayed,false);
    const product=db.prepare("SELECT icon,hsn_code,sale_tax_type,gst_percent FROM products WHERE sku='SKU-1'").get();
    assert.deepEqual(product,{icon:"charger",hsn_code:"85044090",sale_tax_type:"inclusive",gst_percent:18});
    const replay=service.import(user,input);
    assert.equal(replay.replayed,true);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM products WHERE sku='SKU-1'").get().count,1);
  }finally{
    db.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
});

test("product import rejects invalid GST price type and overlong HSN before database writes",async()=>{
  const parsed=parseDelimitedText("Product Name,Product Type,Sale Price Type,HSN Code\nCable,accessory,including,123456789012345678901");
  const report=previewProfileImport(parsed,"products",{},{});
  assert.equal(report.ready,false);
  assert.ok(report.rowErrors.some(row=>row.errors.some(error=>error.includes("saleTaxType must be exclusive or inclusive"))));
  assert.ok(report.rowErrors.some(row=>row.errors.some(error=>error.includes("hsnCode is longer than 20 characters"))));
});
