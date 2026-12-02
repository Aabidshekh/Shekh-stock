const crypto = require("node:crypto");

function validateLegacyBackup(payload) {
  const errors = [];
  const warnings = [];
  if (!payload || typeof payload !== "object" || payload.app !== "Shekh Stock" || !payload.data || typeof payload.data !== "object") {
    return { valid:false, errors:["This is not a Shekh Stock JSON backup."], warnings:[], counts:{} };
  }
  const data = payload.data;
  const arrays = ["products","devices","accessories","batches","transfers","stockOuts","sales","returns","suppliers","purchases"];
  for (const key of arrays) {
    if (data[key] !== undefined && !Array.isArray(data[key])) errors.push(`${key} must be an array.`);
  }
  const products = Array.isArray(data.products) ? data.products : [];
  const devices = Array.isArray(data.devices) ? data.devices : [];
  const imeis = new Set();
  let duplicateImeis = 0;
  for (const device of devices) {
    const imei = String(device?.imei || device?.IMEI || "").replace(/\s+/g,"");
    if (!imei) { warnings.push("A device record has no IMEI."); continue; }
    if (imei.length < 14 || imei.length > 16 || !/^\d+$/.test(imei)) warnings.push("A device record contains an unusual IMEI format.");
    if (imeis.has(imei)) duplicateImeis++;
    imeis.add(imei);
  }
  if (duplicateImeis) errors.push(`${duplicateImeis} duplicate IMEI value(s) found.`);
  const productIds = new Set(products.map(p => String(p?.id || "")).filter(Boolean));
  const orphanDevices = devices.filter(d => d?.productId && !productIds.has(String(d.productId))).length;
  if (orphanDevices) errors.push(`${orphanDevices} device record(s) refer to missing products.`);
  const locations = Array.isArray(data.locations) ? data.locations : [];
  const counts = Object.fromEntries(arrays.map(key => [key,Array.isArray(data[key])?data[key].length:0]));
  counts.locations = locations.length;
  counts.duplicateImeis = duplicateImeis;
  counts.orphanDevices = orphanDevices;
  return { valid:errors.length===0, errors, warnings, counts, sourceVersion:payload.version ?? null, createdAt:payload.createdAt ?? null };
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
