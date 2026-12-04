const DELIMITERS = [",", ";", "\t", "|"];

function normalizeHeader(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function detectDelimiter(input) {
  const sample = String(input ?? "").split(/\r?\n/, 1)[0] || "";
  let best = ",", bestCount = -1;
  for (const delimiter of DELIMITERS) {
    let count = 0, quoted = false;
    for (let i = 0; i < sample.length; i++) {
      if (sample[i] === '"') {
        if (quoted && sample[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted && sample[i] === delimiter) count++;
    }
    if (count > bestCount) { best = delimiter; bestCount = count; }
  }
  return best;
}

// RFC-4180-style parser. It deliberately returns row-level issues instead of
// silently dropping malformed records or shifting values into wrong columns.
function parseDelimitedText(input, options = {}) {
  if (typeof input !== "string") throw new TypeError("Import content must be text.");
  if (Buffer.byteLength(input, "utf8") > (options.maxBytes ?? 20 * 1024 * 1024)) {
    throw new Error("Import file exceeds the 20 MB safety limit.");
  }
  const delimiter = options.delimiter || detectDelimiter(input);
  if (!DELIMITERS.includes(delimiter)) throw new Error("Unsupported column separator.");
  const source = input.replace(/^\uFEFF/, "");
  const records = [];
  const issues = [];
  let row = [], field = "", quoted = false, afterQuote = false, line = 1, rowLine = 1;

  const pushField = () => { row.push(field); field = ""; afterQuote = false; };
  const pushRow = () => {
    pushField();
    if (!(row.length === 1 && row[0] === "")) records.push({ line: rowLine, values: row });
    row = [];
    rowLine = line;
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; afterQuote = true; }
      } else {
        field += ch;
        if (ch === "\n") line++;
        else if (ch === "\r" && source[i + 1] !== "\n") line++;
      }
      continue;
    }
    if (afterQuote && ch !== delimiter && ch !== "\r" && ch !== "\n" && ch !== " " && ch !== "\t") {
      issues.push({ line, message: "Unexpected character after a closing quote." });
      afterQuote = false;
    }
    if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) pushField();
    else if (ch === "\n") { line++; pushRow(); rowLine = line; }
    else if (ch === "\r") {
      if (source[i + 1] === "\n") { i++; line++; pushRow(); rowLine = line; }
      else { line++; pushRow(); rowLine = line; }
    } else if (!afterQuote || (ch !== " " && ch !== "\t")) field += ch;
  }
  if (quoted) issues.push({ line: rowLine, message: "A quoted field was not closed." });
  if (row.length || field.length || afterQuote) pushRow();

  if (!records.length) return { delimiter, headers: [], rows: [], issues: [...issues, { line: 1, message: "The file is empty." }] };
  const headers = records[0].values.map((value, index) => String(value ?? "").trim() || "Column " + (index + 1));
  const normalized = headers.map(normalizeHeader);
  const seen = new Set();
  for (const header of normalized) {
    if (!header) issues.push({ line: records[0].line, message: "A column has an unusable header." });
    else if (seen.has(header)) issues.push({ line: records[0].line, message: "Duplicate column header: " + header + "." });
    seen.add(header);
  }

  const rows = records.slice(1).map(record => {
    const values = record.values;
    const item = {};
    headers.forEach((header, index) => { item[header] = String(values[index] ?? "").trim(); });
    if (values.length !== headers.length) {
      issues.push({ line: record.line, message: "Expected " + headers.length + " columns but found " + values.length + "." });
    }
    return { line: record.line, values: item };
  });
  return { delimiter, headers, rows, issues };
}

function planMappedImport(input) {
  const headers = Array.isArray(input?.headers) ? input.headers : [];
  const rows = Array.isArray(input?.rows) ? input.rows : [];
  const mapping = input?.mapping && typeof input.mapping === "object" ? input.mapping : {};
  const requiredFields = Array.isArray(input?.requiredFields) ? input.requiredFields : [];
  const uniqueFields = Array.isArray(input?.uniqueFields) ? input.uniqueFields : [];
  const blockers = [];
  const warnings = [];
  const headerSet = new Set(headers);
  const activeMapping = {};

  for (const [target, source] of Object.entries(mapping)) {
    if (!String(target).trim() || !headerSet.has(source)) {
      blockers.push("Column mapping for " + target + " refers to a missing source column.");
    } else if (source !== "") activeMapping[target] = source;
  }
  for (const field of requiredFields) {
    if (!activeMapping[field]) blockers.push("Required field is not mapped: " + field + ".");
  }
  if (!rows.length) blockers.push("The file contains no data rows.");

  const seen = new Map();
  const rowErrors = [];
  const mappedRows = [];
  for (const record of rows) {
    const source = record?.values && typeof record.values === "object" ? record.values : record;
    const mapped = {};
    for (const [target, sourceHeader] of Object.entries(activeMapping)) {
      mapped[target] = String(source?.[sourceHeader] ?? "").trim();
    }
    if (Object.values(mapped).every(value => value === "")) continue;
    const errors = [];
    for (const field of requiredFields) if (!mapped[field]) errors.push(field + " is required.");
    for (const field of uniqueFields) {
      if (!mapped[field]) continue;
      const key = String(mapped[field]).trim().toLowerCase();
      if (seen.has(field + ":" + key)) errors.push(field + " duplicates row " + seen.get(field + ":" + key) + ".");
      else seen.set(field + ":" + key, record?.line ?? mappedRows.length + 2);
    }
    if (typeof input.validateRow === "function") {
      const extra = input.validateRow(mapped, record) || [];
      errors.push(...(Array.isArray(extra) ? extra : [String(extra)]));
    }
    if (errors.length) rowErrors.push({ line: record?.line ?? mappedRows.length + 2, errors });
    mappedRows.push(mapped);
  }
  if (mappedRows.length === 0) blockers.push("No usable data rows remain after column mapping.");
  if (rowErrors.length) warnings.push(rowErrors.length + " row(s) need correction before import.");
  return {
    ready: blockers.length === 0 && rowErrors.length === 0,
    blockers, warnings, headers, mapping: activeMapping,
    counts: { sourceRows: rows.length, mappedRows: mappedRows.length, validRows: mappedRows.length - rowErrors.length, invalidRows: rowErrors.length },
    rowErrors, sample: mappedRows.slice(0, 10),
    note: "Preview only. No database records are created or changed."
  };
}

module.exports = { normalizeHeader, detectDelimiter, parseDelimitedText, planMappedImport };
