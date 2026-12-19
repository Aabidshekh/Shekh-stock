const { normalizeHeader, planMappedImport } = require("./external-import.cjs");

function parseNumericCell(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const cleaned = String(value).trim().replace(/^(?:₹|rs\.?)\s*/i,"").replace(/,/g,"").replace(/\s/g,"");
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : NaN;
}

const PROFILES = Object.freeze({
  products: {
    label: "Products",
    fields: {
      name: { required: true, aliases: ["name","product","product_name","item","item_name","product_title"] },
      sku: { aliases: ["sku","product_code","item_code","code"] },
      barcode: { aliases: ["barcode","bar_code","ean","upc","scan_code"] },
      brand: { aliases: ["brand","company","manufacturer"] },
      model: { aliases: ["model","model_name"] },
      category: { aliases: ["category","product_category","group"] },
      productType: { aliases: ["product_type","type","item_type"] },
      purchasePrice: { aliases: ["purchase_price","buy_price","cost_price","purchase_rate","cost"] },
      sellingPrice: { aliases: ["selling_price","sale_price","retail_price","mrp","sell_rate"] },
      gstPercent: { aliases: ["gst","gst_percent","tax_percent","tax_rate"] },
      lowStockLimit: { aliases: ["low_stock_limit","minimum_stock","reorder_level","min_qty"] },
      icon: { aliases: ["icon","product_icon","emoji"] },
      hsnCode: { aliases: ["hsn","hsn_code","sac","sac_code","hsn_sac"] },
      saleTaxType: { aliases: ["sale_tax_type","sale_price_type","price_type","gst_price_type","selling_price_type"] }
    },
    unique: ["sku","barcode"],
    validate(row) {
      const errors = [];
      for (const field of ["purchasePrice","sellingPrice","gstPercent","lowStockLimit"]) {
        if (row[field] === undefined || row[field] === "") continue;
        const n = parseNumericCell(row[field]);
        if (!Number.isFinite(n) || n < 0 || (field === "gstPercent" && n > 100) || (["purchasePrice","sellingPrice"].includes(field) && !Number.isSafeInteger(Math.round(n * 100)))) errors.push(field + " must be a valid non-negative number" + (field === "gstPercent" ? " up to 100" : "") + ".");
        if (["purchasePrice","sellingPrice"].includes(field) && Number.isFinite(n) && Math.round(n * 100) !== n * 100) errors.push(field + " may have at most 2 decimal places.");
      }
      if (row.productType && !["mobile","accessory","service","other"].includes(row.productType.trim().toLowerCase())) errors.push("productType must be mobile, accessory, service or other.");
      if (row.barcode && row.barcode.length > 80) errors.push("barcode is longer than 80 characters.");
      if (row.sku && row.sku.length > 80) errors.push("sku is longer than 80 characters.");
      if (row.icon && row.icon.length > 8) errors.push("icon is longer than 8 characters.");
      if (row.hsnCode && row.hsnCode.length > 20) errors.push("hsnCode is longer than 20 characters.");
      if (row.saleTaxType && !["exclusive","inclusive"].includes(row.saleTaxType.trim().toLowerCase())) errors.push("saleTaxType must be exclusive or inclusive.");
      return errors;
    }
  },
  suppliers: {
    label: "Suppliers",
    fields: {
      name: { required: true, aliases: ["name","supplier","supplier_name","vendor","vendor_name","company"] },
      phone: { aliases: ["phone","mobile","mobile_number","contact","contact_number"] },
      gstin: { aliases: ["gstin","gst_number","gst_no","tax_id"] },
      address: { aliases: ["address","supplier_address","vendor_address"] },
      note: { aliases: ["note","notes","remark","remarks"] }
    },
    unique: ["name","phone"],
    validate(row) {
      const errors = [];
      if (row.phone && !/^[0-9+(). -]{7,20}$/.test(row.phone)) errors.push("phone format is invalid.");
      if (row.gstin && !/^[0-9A-Z]{15}$/i.test(row.gstin.replace(/\s/g,""))) errors.push("gstin must contain 15 letters/numbers.");
      return errors;
    }
  },
  customers: {
    label: "Customers",
    fields: {
      name: { required: true, aliases: ["name","customer","customer_name","client","client_name"] },
      phone: { aliases: ["phone","mobile","mobile_number","contact","contact_number"] },
      address: { aliases: ["address","customer_address"] },
      note: { aliases: ["note","notes","remark","remarks"] }
    },
    unique: ["phone"],
    validate(row) {
      const errors = [];
      if (row.phone && !/^[0-9+(). -]{7,20}$/.test(row.phone)) errors.push("phone format is invalid.");
      return errors;
    }
  },
  locations: {
    label: "Shops and Godowns",
    fields: {
      name: { required: true, aliases: ["name","location","location_name","shop","shop_name","godown","warehouse","warehouse_name"] },
      type: { required: true, aliases: ["type","location_type","shop_type"] },
      gstin: { aliases: ["gstin","gst_number","gst_no","tax_id"] }
    },
    unique: ["name"],
    validate(row) {
      const errors = [];
      if (row.type && !["shop","godown"].includes(row.type.trim().toLowerCase())) errors.push("type must be shop or godown.");
      if (row.gstin && !/^[0-9A-Z]{15}$/i.test(row.gstin.replace(/\s/g,""))) errors.push("gstin must contain 15 letters/numbers.");
      return errors;
    }
  },
  opening_stock: {
    label: "Opening Stock",
    fields: {
      productBarcode: { aliases: ["barcode","product_barcode","scan_code"] },
      productSku: { aliases: ["sku","product_sku","product_code","item_code"] },
      productName: { aliases: ["product","product_name","item","item_name","name"] },
      locationName: { required: true, aliases: ["location","location_name","shop","shop_name","godown","warehouse"] },
      quantity: { required: true, aliases: ["quantity","qty","stock","opening_stock","opening_qty","balance"] },
      purchasePrice: { aliases: ["purchase_price","buy_price","cost_price","cost"] },
      sellingPrice: { aliases: ["selling_price","sale_price","retail_price","mrp"] },
      imei: { aliases: ["imei","imei_number","serial_number","serial"] }
    },
    unique: [],
    validate(row) {
      const errors = [];
      if (!row.productBarcode && !row.productSku && !row.productName) errors.push("At least one product identifier (barcode, SKU or product name) is required.");
      const qty = parseNumericCell(row.quantity);
      if (!Number.isSafeInteger(qty) || qty <= 0) errors.push("quantity must be a positive whole number.");
      for (const field of ["purchasePrice","sellingPrice"]) {
        if (row[field] !== undefined && row[field] !== "") {
          const n = parseNumericCell(row[field]);
          if (!Number.isFinite(n) || n < 0 || Math.round(n*100) !== n*100 || !Number.isSafeInteger(Math.round(n*100))) errors.push(field + " must be a safe non-negative amount with at most 2 decimals.");
        }
      }
      if (row.imei && !/^\d{15}$/.test(row.imei.replace(/\s/g,""))) errors.push("imei must contain exactly 15 digits.");
      if (row.imei && Number.isSafeInteger(qty) && qty !== 1) errors.push("An IMEI row must have quantity 1; use one row per phone.");
      return errors;
    }
  }
});

function suggestProfileMapping(headers, profileId) {
  const profile = PROFILES[profileId];
  if (!profile) throw new Error("Unknown import profile.");
  const normalizedHeaders = headers.map(header => ({ header, normalized: normalizeHeader(header) }));
  const mapping = {};
  for (const [field, spec] of Object.entries(profile.fields)) {
    const aliases = new Set([normalizeHeader(field), ...(spec.aliases || []).map(normalizeHeader)]);
    const match = normalizedHeaders.find(entry => aliases.has(entry.normalized));
    if (match) mapping[field] = match.header;
  }
  return mapping;
}

function mapProfileRows(parsed, profileId, overrides = {}, defaults = {}) {
  const profile = PROFILES[profileId];
  if (!profile) throw new Error("Unknown import profile.");
  const mapping = { ...suggestProfileMapping(parsed.headers, profileId), ...overrides };
  return parsed.rows.map(record => {
    const mapped = Object.fromEntries(Object.keys(profile.fields).map(field => [field, ""]));
    for (const [field, sourceHeader] of Object.entries(mapping)) {
      if (!Object.prototype.hasOwnProperty.call(profile.fields, field)) continue;
      if (!parsed.headers.includes(sourceHeader)) continue;
      mapped[field] = String(record.values?.[sourceHeader] ?? "").trim();
    }
    if (profileId === "products" && !mapped.productType && defaults.productType) mapped.productType = String(defaults.productType).toLowerCase();
    return { line: record.line, values: mapped };
  }).filter(record => Object.values(record.values).some(value => value !== ""));
}

function previewProfileImport(parsed, profileId, overrides = {}, defaults = {}) {
  const profile = PROFILES[profileId];
  if (!profile) throw new Error("Unknown import profile.");
  const suggested = suggestProfileMapping(parsed.headers, profileId);
  const unknownTargets = Object.keys(overrides).filter(field => !Object.prototype.hasOwnProperty.call(profile.fields, field));
  const mapping = { ...suggested, ...overrides };
  const requiredFields = Object.entries(profile.fields).filter(([,spec]) => spec.required).map(([field]) => field);
  const report = planMappedImport({
    headers: parsed.headers,
    rows: parsed.rows,
    mapping,
    requiredFields,
    uniqueFields: profile.unique,
    validateRow: profile.validate
  });
  if (parsed.issues.length) {
    report.blockers.push(...parsed.issues.map(issue => "Line " + issue.line + ": " + issue.message));
    report.ready = false;
  }
  if (profileId === "products") {
    const allowedTypes = ["mobile","accessory","service","other"];
    if (!report.mapping.productType && !defaults.productType) {
      report.blockers.push("Product type is not mapped. Choose a default type or map a product type column.");
    }
    if (defaults.productType && !allowedTypes.includes(String(defaults.productType).toLowerCase())) {
      report.blockers.push("Default product type must be mobile, accessory, service or other.");
    }
    if (report.mapping.productType && !defaults.productType) {
      for (const record of parsed.rows) {
        if (!String(record.values?.[report.mapping.productType] ?? "").trim()) {
          report.rowErrors.push({line:record.line,errors:["productType is blank; choose a default type or correct the source file."]});
        }
      }
    }
    report.ready = report.blockers.length === 0 && report.rowErrors.length === 0;
  }
  for (const field of unknownTargets) report.blockers.push("Unknown target field in mapping: " + field + ".");
  if (unknownTargets.length) report.ready = false;
  const unmapped = Object.keys(profile.fields).filter(field => !report.mapping[field] && !(profileId === "products" && field === "productType" && defaults.productType));
  return {
    ...report,
    profile: profileId,
    profileLabel: profile.label,
    suggestedMapping: suggested,
    availableFields: Object.keys(profile.fields),
    unmappedOptionalFields: unmapped.filter(field => !requiredFields.includes(field))
  };
}

module.exports = { PROFILES, parseNumericCell, suggestProfileMapping, mapProfileRows, previewProfileImport };
