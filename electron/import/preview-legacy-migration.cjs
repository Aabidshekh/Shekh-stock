function moneyToMinor(value) {
  if (value === undefined || value === null || value === "") return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) return null;
  return Math.round(amount * 100);
}

function list(value) { return Array.isArray(value) ? value : []; }
function recordLocation(record) {
  return String(record?.location ?? record?.shop ?? record?.godown ?? "").trim();
}
function quantityOf(record) {
  const value = Number(record?.qty ?? record?.quantity ?? 0);
  return Number.isInteger(value) && value >= 0 ? value : null;
}

// Read-only migration analysis. This deliberately performs no INSERT/UPDATE/DELETE.
// It reports each legacy stock representation independently because batches,
// accessory summaries and device IMEIs can describe overlapping stock.
function previewLegacyMigration(db, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Legacy migration preview requires a data object.");
  const products = list(data.products);
  const locations = list(data.locations);
  const locationNames = locations.map(value => typeof value === "string" ? value.trim() : String(value?.name || "").trim()).filter(Boolean);
  const locationNameSet = new Set(locationNames.map(name => name.toLowerCase()));
  const productIdList = products.map(p => String(p?.id || "").trim());
  const productIds = new Set(productIdList.filter(Boolean));
  const duplicateProductIds = productIdList.filter(Boolean).length - productIds.size;
  const missingProductIds = productIdList.filter(id => !id).length;
  const existingProductIds = db.prepare("SELECT id FROM products").all().map(row => row.id);
  const existingLocationNames = db.prepare("SELECT name FROM locations").all().map(row => row.name.toLowerCase());
  const existingProductSet = new Set(existingProductIds);
  const existingLocationSet = new Set(existingLocationNames);

  const productTypeCounts = { mobile: 0, accessory: 0, service: 0, other: 0, unknown: 0 };
  let invalidPrices = 0;
  let productIdConflicts = 0;
  for (const p of products) {
    const rawType = String(p?.type || "").toLowerCase();
    const type = rawType === "mobile" ? "mobile" : rawType === "accessory" ? "accessory" : rawType === "service" ? "service" : rawType ? "other" : "unknown";
    productTypeCounts[type]++;
    if (moneyToMinor(p?.purchasePrice) === null || moneyToMinor(p?.salePrice) === null) invalidPrices++;
    if (existingProductSet.has(String(p?.id || ""))) productIdConflicts++;
  }

  const locationConflicts = locationNames.filter(name => existingLocationSet.has(name.toLowerCase())).length;
  const duplicateLocationNames = locationNames.length - new Set(locationNames.map(name => name.toLowerCase())).size;
  const stockSources = {};
  for (const field of ["devices", "accessories", "batches"]) {
    const rows = list(data[field]);
    let invalid = 0, unknownLocation = 0, missingLocation = 0, orphanProduct = 0, units = 0, stockCandidateUnits = 0;
    const byStatus = {};
    for (const row of rows) {
      if (row?.productId && !productIds.has(String(row.productId))) orphanProduct++;
      const location = recordLocation(row);
      if (location && locationNameSet.size && !locationNameSet.has(location.toLowerCase())) unknownLocation++;
      if (!location && (field !== "devices" || ["in_stock","returned",""].includes(String(row?.status || "").toLowerCase()))) missingLocation++;
      if (field === "devices") {
        units++;
        const status = String(row?.status || (location ? "in_stock" : "unknown")).toLowerCase();
        byStatus[status] = (byStatus[status] || 0) + 1;
        if (location && !["sold","damaged","transferred"].includes(status)) stockCandidateUnits++;
      } else {
        const quantity = quantityOf(row);
        if (quantity === null) invalid++;
        else { units += quantity; stockCandidateUnits += quantity; }
      }
    }
    stockSources[field] = { records: rows.length, units, stockCandidateUnits, byStatus, invalidQuantities: invalid, unknownLocations: unknownLocation, missingLocations: missingLocation, orphanProducts: orphanProduct };
  }

  const imeis = list(data.devices).map(row => String(row?.imei ?? row?.IMEI ?? "").replace(/\s+/g, "")).filter(Boolean);
  const validImeis = imeis.filter(value => /^\d{15}$/.test(value));
  const duplicateImeis = validImeis.length - new Set(validImeis).size;
  const tableCounts = {};
  for (const field of ["purchases","sales","returns","damages","transfers","stockOuts","adjustments","suppliers","supplierPayments","purchaseReturns","categories"]) {
    tableCounts[field] = list(data[field]).length;
  }

  const blockers = [];
  if (!products.length) blockers.push("No product catalog was found.");
  if (!locationNames.length) blockers.push("No locations were found in the legacy backup.");
  if (duplicateProductIds) blockers.push(duplicateProductIds + " duplicate product IDs exist in the backup.");
  if (missingProductIds) blockers.push(missingProductIds + " products are missing required IDs.");
  if (productTypeCounts.unknown) blockers.push(productTypeCounts.unknown + " products have no recognizable legacy type.");
  if (invalidPrices) blockers.push(invalidPrices + " products have invalid purchase or selling prices.");
  if (productIdConflicts) blockers.push(productIdConflicts + " product IDs already exist in SQLite.");
  if (locationConflicts) blockers.push(locationConflicts + " location names already exist in SQLite; merge policy is required.");
  if (duplicateLocationNames) blockers.push(duplicateLocationNames + " duplicate location names exist in the backup.");
  if (duplicateImeis) blockers.push(duplicateImeis + " duplicate valid IMEIs exist.");
  for (const [field, summary] of Object.entries(stockSources)) {
    if (summary.invalidQuantities) blockers.push(field + " has " + summary.invalidQuantities + " invalid quantity records.");
    if (summary.unknownLocations) blockers.push(field + " has " + summary.unknownLocations + " unknown location references.");
    if (summary.missingLocations) blockers.push(field + " has " + summary.missingLocations + " records without a required location.");
    if (summary.orphanProducts) blockers.push(field + " has " + summary.orphanProducts + " product references that do not exist.");
  }

  return {
    mode: "read-only-preview",
    readyForActivation: false,
    products: { total: products.length, byType: productTypeCounts, invalidPrices, missingIds: missingProductIds, duplicateIds: duplicateProductIds, existingIdConflicts: productIdConflicts },
    locations: { total: locationNames.length, names: locationNames, existingNameConflicts: locationConflicts, duplicates: duplicateLocationNames },
    stockSources,
    imeis: { total: imeis.length, valid: validImeis.length, invalid: imeis.length - validImeis.length, duplicateValid: duplicateImeis },
    otherRecords: tableCounts,
    blockers,
    note: "No data was changed. Batch, accessory and device counts are reported separately and must not be added together until their overlap is reconciled."
  };
}

module.exports = { previewLegacyMigration, moneyToMinor };
