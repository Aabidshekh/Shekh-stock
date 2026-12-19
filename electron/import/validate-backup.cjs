const crypto = require("node:crypto");

const ARRAY_FIELDS = [
  "products", "devices", "accessories", "batches", "transfers", "stockOuts",
  "sales", "returns", "damages", "adjustments", "suppliers", "supplierPayments",
  "purchases", "purchaseReturns", "categories"
];

const PRODUCT_REFERENCE_FIELDS = [
  "devices", "accessories", "batches", "purchases", "returns",
  "damages", "adjustments", "stockOuts", "purchaseReturns"
];

function validateLegacyBackup(payload) {
  const errors = [];
  const warnings = [];
  if (!payload || typeof payload !== "object" || payload.app !== "Shekh Stock" || !payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
    return { valid:false, errors:["This is not a Shekh Stock JSON backup."], warnings:[], counts:{} };
  }

  const data = payload.data;
  for (const key of ARRAY_FIELDS) {
    if (data[key] !== undefined && !Array.isArray(data[key])) errors.push(key + " must be an array.");
  }
  if (data.locations !== undefined && !Array.isArray(data.locations)) errors.push("locations must be an array.");
  if (data.locationTypes !== undefined && (!data.locationTypes || typeof data.locationTypes !== "object" || Array.isArray(data.locationTypes))) {
    errors.push("locationTypes must be an object.");
  }

  const arrays = Object.fromEntries(ARRAY_FIELDS.map(key => [key, Array.isArray(data[key]) ? data[key] : []]));
  const products = arrays.products;
  const devices = arrays.devices;
  const productIds = new Set();
  let duplicateProducts = 0;
  let missingProductIds = 0;

  for (const product of products) {
    const id = String(product?.id || "").trim();
    if (!id) { missingProductIds++; continue; }
    if (productIds.has(id)) duplicateProducts++;
    productIds.add(id);
  }
  if (missingProductIds) errors.push(missingProductIds + " product record(s) have no ID.");
  if (duplicateProducts) errors.push(duplicateProducts + " duplicate product ID(s) found.");

  const imeis = new Set();
  let duplicateImeis = 0;
  for (const device of devices) {
    const imei = String(device?.imei || device?.IMEI || "").replace(/\s+/g,"");
    if (!imei) { warnings.push("A device record has no IMEI."); continue; }
    if (imei.length !== 15 || !/^\d+$/.test(imei)) warnings.push("A device record contains an IMEI that is not exactly 15 digits.");
    if (imeis.has(imei)) duplicateImeis++;
    imeis.add(imei);
  }
  if (duplicateImeis) errors.push(duplicateImeis + " duplicate IMEI value(s) found.");

  const orphanCounts = {};
  for (const field of PRODUCT_REFERENCE_FIELDS) {
    const orphan = arrays[field].filter(record => record?.productId && !productIds.has(String(record.productId))).length;
    orphanCounts[field] = orphan;
    if (orphan) errors.push(orphan + " " + field + " record(s) refer to missing products.");
  }

  const batchIds = new Set();
  let duplicateBatchIds = 0;
  for (const batch of arrays.batches) {
    const id = String(batch?.id || "").trim();
    if (!id) { warnings.push("A stock batch record has no ID."); continue; }
    if (batchIds.has(id)) duplicateBatchIds++;
    batchIds.add(id);
  }
  if (duplicateBatchIds) errors.push(duplicateBatchIds + " duplicate stock batch ID(s) found.");

  let invalidQuantities = 0;
  for (const field of ["accessories","batches","transfers","stockOuts","returns","damages","adjustments","purchaseReturns"]) {
    for (const record of arrays[field]) {
      const value = record?.qty ?? record?.quantity;
      if (value === undefined || value === null || value === "") continue;
      const quantity = Number(value);
      if (!Number.isFinite(quantity) || quantity < 0 || !Number.isInteger(quantity)) invalidQuantities++;
    }
  }
  if (invalidQuantities) errors.push(invalidQuantities + " stock record(s) contain an invalid, negative, or fractional unit quantity.");

  const locations = Array.isArray(data.locations) ? data.locations : [];
  const locationNames = locations.map(location => typeof location === "string" ? location.trim() : String(location?.name || "").trim()).filter(Boolean);
  const uniqueLocations = new Set(locationNames.map(name => name.toLowerCase()));
  const duplicateLocations = locationNames.length - uniqueLocations.size;
  if (duplicateLocations) errors.push(duplicateLocations + " duplicate location name(s) found.");

  const knownLocations = new Set(locationNames.map(name => name.toLowerCase()));
  let unknownLocationReferences = 0;
  if (knownLocations.size) {
    for (const field of ["devices","accessories","batches","sales","transfers","stockOuts","returns","damages","adjustments","purchases","purchaseReturns"]) {
      for (const record of arrays[field]) {
        for (const key of ["location","from","to","fromLocation","toLocation"]) {
          const value = record?.[key];
          if (value && !knownLocations.has(String(value).trim().toLowerCase())) unknownLocationReferences++;
        }
      }
    }
  }
  if (unknownLocationReferences) warnings.push(unknownLocationReferences + " record location reference(s) do not appear in the location list; review them before import.");

  const counts = Object.fromEntries(ARRAY_FIELDS.map(key => [key,arrays[key].length]));
  counts.locations = locations.length;
  counts.duplicateImeis = duplicateImeis;
  counts.duplicateProducts = duplicateProducts;
  counts.duplicateBatchIds = duplicateBatchIds;
  counts.orphanDevices = orphanCounts.devices || 0;
  counts.orphanProductReferences = Object.values(orphanCounts).reduce((sum,count)=>sum+count,0);
  counts.invalidQuantities = invalidQuantities;
  counts.duplicateLocations = duplicateLocations;
  counts.unknownLocationReferences = unknownLocationReferences;

  return {
    valid:errors.length===0,
    errors,
    warnings,
    counts,
    sourceVersion:payload.version ?? null,
    createdAt:payload.createdAt ?? null
  };
}

function createImportSnapshot(payload) {
  const validation = validateLegacyBackup(payload);
  if (!validation.valid) throw new Error("Backup validation failed: " + validation.errors.join(" "));
  return {
    importId: crypto.randomUUID(),
    preview: validation,
    data: payload.data
  };
}

module.exports = { validateLegacyBackup, createImportSnapshot };
