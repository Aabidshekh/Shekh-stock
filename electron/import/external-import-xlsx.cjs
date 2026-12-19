const { inflateRawSync } = require("node:zlib");
const path = require("node:path").posix;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_UNCOMPRESSED_BYTES = 80 * 1024 * 1024;
const MAX_ENTRY_BYTES = 32 * 1024 * 1024;
const MAX_ENTRIES = 3000;
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function readZipEntries(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) throw new Error("Excel workbook must be a non-empty file smaller than 20 MB.");
  const min = Math.max(0, buffer.length - 22 - 65535);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("The selected file is not a valid .xlsx workbook.");
  const disk = buffer.readUInt16LE(eocd + 4);
  const centralDisk = buffer.readUInt16LE(eocd + 6);
  const diskEntries = buffer.readUInt16LE(eocd + 8);
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== totalEntries || totalEntries > MAX_ENTRIES || totalEntries === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw new Error("Multi-disk, ZIP64 or oversized Excel archives are not supported.");
  }
  if (centralOffset + centralSize > eocd) throw new Error("The Excel workbook ZIP directory is invalid.");
  const entries = new Map();
  let offset = centralOffset, totalUncompressed = 0;
  for (let index = 0; index < totalEntries; index++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error("The Excel workbook ZIP directory is damaged.");
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const expectedCrc = buffer.readUInt32LE(offset + 16);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const startDisk = buffer.readUInt16LE(offset + 34);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > buffer.length || startDisk !== 0 || (flags & 1) || ![0, 8].includes(method)) throw new Error("The Excel workbook contains an unsupported or encrypted ZIP entry.");
    const name = buffer.toString(flags & 0x800 ? "utf8" : "latin1", offset + 46, offset + 46 + nameLength).replace(/\\/g, "/");
    const normalized = path.normalize(name);
    if (normalized.startsWith("../") || normalized === ".." || path.isAbsolute(normalized)) throw new Error("The Excel workbook contains an unsafe file path.");
    if (!name.endsWith("/")) {
      if (entries.has(normalized)) throw new Error("The Excel workbook contains duplicate ZIP entries.");
      if (uncompressedSize > MAX_ENTRY_BYTES) throw new Error("An Excel workbook entry exceeds the 32 MB safety limit.");
      totalUncompressed += uncompressedSize;
      if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) throw new Error("The Excel workbook expands beyond the 80 MB safety limit.");
      if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) throw new Error("The Excel workbook contains an invalid ZIP entry.");
      const localFlags=buffer.readUInt16LE(localOffset+6),localMethod=buffer.readUInt16LE(localOffset+8);
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const localName=buffer.toString(flags&0x800?"utf8":"latin1",localOffset+30,localOffset+30+localNameLength).replace(/\\/g,"/");
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if(localName!==name||localFlags!==flags||localMethod!==method||localOffset>=centralOffset||dataEnd>centralOffset)throw new Error("The Excel workbook contains an inconsistent or truncated ZIP entry.");
      const compressed = buffer.subarray(dataStart, dataEnd);
      let decoded;
      try {
        decoded = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_BYTES });
      } catch {
        throw new Error("An Excel workbook entry could not be safely decompressed.");
      }
      if (decoded.length !== uncompressedSize || crc32(decoded) !== expectedCrc) throw new Error("The Excel workbook failed ZIP integrity verification.");
      entries.set(normalized, decoded.toString("utf8"));
    }
    offset = end;
  }
  return entries;
}

function xmlText(value) {
  return String(value ?? "").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, code) => {
    if (code[0] === "#") {
      const number = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isInteger(number) && number >= 0 && number <= 0x10ffff ? String.fromCodePoint(number) : "";
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[code.toLowerCase()] ?? entity;
  });
}
function attributes(source) {
  const result = {};
  for (const match of String(source || "").matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g)) result[match[1]] = xmlText(match[3] ?? match[4]);
  return result;
}
function columnIndex(reference) {
  const letters = String(reference || "").match(/^[A-Z]+/i)?.[0]?.toUpperCase();
  if (!letters) return -1;
  let value = 0;
  for (const letter of letters) value = value * 26 + letter.charCodeAt(0) - 64;
  return value - 1;
}
function resolveWorkbookTarget(target) {
  const value = String(target || "").replace(/\\/g, "/");
  const resolved = path.normalize(value.startsWith("/") ? value.slice(1) : path.join("xl", value));
  if (!resolved.startsWith("xl/") || resolved.includes("../")) throw new Error("The Excel workbook contains an invalid sheet reference.");
  return resolved;
}

function parseXlsxWorkbook(input) {
  const entries = readZipEntries(input);
  const workbookXml = entries.get("xl/workbook.xml");
  const relationshipsXml = entries.get("xl/_rels/workbook.xml.rels");
  if (!workbookXml || !relationshipsXml) throw new Error("The .xlsx workbook is missing its workbook or relationship information.");
  const relationships = new Map();
  for (const match of relationshipsXml.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const a = attributes(match[1]);
    if (a.Id && a.Target && a.TargetMode !== "External") relationships.set(a.Id, resolveWorkbookTarget(a.Target));
  }
  const sheets = [];
  for (const match of workbookXml.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const a = attributes(match[1]);
    const target = relationships.get(a["r:id"]);
    if (!a.name || !target || !entries.has(target)) throw new Error("The Excel workbook contains a missing or invalid worksheet reference.");
    sheets.push({ name: a.name, path: target });
  }
  if (!sheets.length) throw new Error("The Excel workbook does not contain any readable worksheets.");
  const customFormats=new Map(),styleFormats=[];
  const stylesXml=entries.get("xl/styles.xml");
  if(stylesXml){
    const numFormats=stylesXml.match(/<numFmts\b[^>]*>([\s\S]*?)<\/numFmts>/)?.[1]||"";
    for(const match of numFormats.matchAll(/<numFmt\b([^>]*?)\/?>/g)){
      const a=attributes(match[1]);if(a.numFmtId&&a.formatCode!==undefined)customFormats.set(a.numFmtId,a.formatCode);
    }
    const cellXfs=stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1]||"";
    for(const match of cellXfs.matchAll(/<xf\b([^>]*?)\/?>/g)){
      const a=attributes(match[1]);styleFormats.push(customFormats.get(a.numFmtId)||"");
    }
  }
  const sharedStrings = [];
  const sharedXml = entries.get("xl/sharedStrings.xml");
  if (sharedXml) {
    for (const match of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const pieces = [...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlText(x[1]));
      sharedStrings.push(pieces.join(""));
    }
  }
  return { entries, sheets, sharedStrings, styleFormats };
}

function parseXlsxSheet(workbook, sheetName) {
  if (!workbook || !Array.isArray(workbook.sheets)) throw new TypeError("A parsed Excel workbook is required.");
  const sheet = workbook.sheets.find(item => item.name === sheetName);
  if (!sheet) throw new Error("Choose a worksheet from this workbook.");
  const xml = workbook.entries.get(sheet.path);
  const matrix = [], issues = [];
  for (const match of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowAttributes = attributes(match[1]);
    const rowNumber = Number(rowAttributes.r) || matrix.length + 1;
    const values = [];
    for (const cell of match[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attributes(cell[1]);
      const body = cell[2] || "";
      const index = columnIndex(a.r);
      if (index < 0 || index > 16383) { issues.push({ line: rowNumber, message: "A worksheet cell has an invalid column reference." }); continue; }
      let value = "";
      if (/<f\b[^>]*>[\s\S]*?<\/f>|<f\b[^>]*\/>/.test(body)) {
        issues.push({ line: rowNumber, message: "Formula cells are not evaluated or imported; replace formulas with fixed values before importing." });
      } else if (a.t === "inlineStr") {
        value = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlText(x[1])).join("");
      } else {
        const raw = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? "";
        if (a.t === "s") {
          const sharedIndex = Number(raw);
          if (!Number.isInteger(sharedIndex) || sharedIndex < 0 || sharedIndex >= workbook.sharedStrings.length) {
            issues.push({ line: rowNumber, message: "A worksheet cell references an invalid shared string." });
          } else value = workbook.sharedStrings[sharedIndex];
        } else if (a.t === "e") {
        issues.push({ line: rowNumber, message: "Excel error cells cannot be imported; correct the source worksheet first." });
      } else if (a.t === "b") value = raw === "1" ? "TRUE" : raw === "0" ? "FALSE" : "";
      else {
        value = xmlText(raw);
        const format=workbook.styleFormats?.[Number(a.s)||0]||"";
        if((!a.t||a.t==="n")&&/^0+$/.test(format)&&/^\d+$/.test(value))value=value.padStart(format.length,"0");
      }
      }
      values[index] = value;
    }
    matrix.push({ line: rowNumber, values });
  }
  const nonEmpty = matrix.filter(row => row.values.some(value => value !== undefined && value !== ""));
  if (!nonEmpty.length) return { sheetName, headers: [], rows: [], issues: [...issues, { line: 1, message: "The selected worksheet is empty." }] };
  const headerRow = nonEmpty[0];
  const width = headerRow.values.length;
  const headers = Array.from({ length: width }, (_, i) => String(headerRow.values[i] ?? "").trim() || "Column " + (i + 1));
  const seen = new Set();
  for (const header of headers) {
    const key = header.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    if (!key || seen.has(key)) issues.push({ line: headerRow.line, message: "Duplicate or unusable worksheet column header: " + header + "." });
    seen.add(key);
  }
  const rows = nonEmpty.slice(1).map(row => {
    const item = {};
    headers.forEach((header, index) => { item[header] = String(row.values[index] ?? "").trim(); });
    return { line: row.line, values: item };
  });
  return { sheetName, delimiter: "xlsx", headers, rows, issues };
}

module.exports = { parseXlsxWorkbook, parseXlsxSheet, readZipEntries };
