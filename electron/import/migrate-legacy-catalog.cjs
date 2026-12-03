const { createHash } = require("node:crypto");
const { moneyToMinor } = require("./preview-legacy-migration.cjs");

function rows(value) { return Array.isArray(value) ? value : []; }
function normalizedName(value) { return String(value || "").trim().toLocaleLowerCase("en"); }
function stableId(prefix, value) {
  return prefix + "-" + createHash("sha256").update(String(value)).digest("hex").slice(0, 24);
}
function productType(value) {
  const type = String(value || "").trim().toLowerCase();
  if (["mobile","accessory","service"].includes(type)) return type;
  if (type) return "other";
  return null;
}

function planLegacyCatalog(db, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Legacy catalog must be an object.");
  const blockers = [];
  const importId = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const completed = db.prepare("SELECT details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='catalog'").get(importId);
  if (completed) return { ready:true, replayed:true, blockers:[], counts:JSON.parse(completed.details_json || "{}"), locations:[], products:[], suppliers:[] };
  const locationRows = rows(data.locations);
  const names = locationRows.map(value => typeof value === "string" ? value.trim() : String(value?.name || "").trim());
  if (!names.length) blockers.push("No legacy locations are available.");
  const seenNames = new Set();
  const locationPlan = [];
  for (const [index, raw] of locationRows.entries()) {
    const name = names[index];
    if (!name) { blockers.push("Location at row " + (index + 1) + " has no name."); continue; }
    const key = normalizedName(name);
    if (seenNames.has(key)) { blockers.push("Duplicate legacy location name: " + name); continue; }
    seenNames.add(key);
    const existing = db.prepare("SELECT id FROM locations WHERE lower(name)=lower(?)").get(name);
    if (existing) blockers.push("Location already exists in SQLite: " + name);
    const explicitType = typeof raw === "object" && raw ? raw.type : null;
    const type = String(explicitType || data.locationTypes?.[name] || (/godown/i.test(name) ? "godown" : "shop")).toLowerCase();
    if (!["shop","godown"].includes(type)) blockers.push("Invalid location type for " + name + ".");
    const gstin = String(data.locationGstins?.[name] || (typeof raw === "object" ? raw.gstin || "" : "")).trim();
    locationPlan.push({ id: stableId("legacy-location", name), name, type, gstin });
  }
  const locationSet = new Set(locationPlan.map(item => normalizedName(item.name)));

  const products = rows(data.products);
  const productIds = new Set();
  const productPlan = [];
  const barcodeSet = new Set();
  for (const [index, p] of products.entries()) {
    const id = String(p?.id || "").trim();
    const name = String(p?.name || "").trim();
    if (!id) { blockers.push("Product at row " + (index + 1) + " has no ID."); continue; }
    if (productIds.has(id)) { blockers.push("Duplicate legacy product ID: " + id); continue; }
    productIds.add(id);
    if (!name) blockers.push("Product " + id + " has no name.");
    if (db.prepare("SELECT id FROM products WHERE id=?").get(id)) blockers.push("Product ID already exists in SQLite: " + id);
    const type = productType(p?.type);
    if (!type) blockers.push("Product " + id + " has no recognized type.");
    const purchase = moneyToMinor(p?.purchasePrice);
    const selling = moneyToMinor(p?.salePrice);
    if (purchase === null || selling === null) blockers.push("Product " + id + " has invalid price data.");
    const gst = Number(p?.gstRate ?? 0);
    const low = Number(p?.minStock ?? 0);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) blockers.push("Product " + id + " has invalid GST.");
    if (!Number.isFinite(low) || low < 0) blockers.push("Product " + id + " has invalid low-stock limit.");
    const barcode = String(p?.barcode || "").trim() || null;
    if (barcode) {
      if (barcodeSet.has(barcode)) blockers.push("Duplicate barcode in legacy products: " + barcode);
      barcodeSet.add(barcode);
      const existingBarcode = db.prepare("SELECT id FROM products WHERE barcode=?").get(barcode);
      if (existingBarcode) blockers.push("Barcode already exists in SQLite: " + barcode);
    }
    const rawLocations = Array.isArray(p?.catalogLocations) ? p.catalogLocations : [p?.createdLocation].filter(Boolean);
    const catalogLocations = [...new Set(rawLocations.map(x => String(x || "").trim()).filter(Boolean))];
    if (!catalogLocations.length) blockers.push("Product " + id + " has no catalog location scope.");
    for (const locationName of catalogLocations) {
      if (!locationSet.has(normalizedName(locationName))) blockers.push("Product " + id + " refers to unknown catalog location: " + locationName);
    }
    productPlan.push({
      id,name,brand:String(p?.brand || ""),model:String(p?.model || ""),
      category:String(p?.category || "Uncategorized"),type,purchase,selling,gst,low,barcode,
      catalogLocations
    });
  }

  const suppliers = rows(data.suppliers);
  const supplierIds = new Set();
  const supplierPlan = [];
  for (const [index, supplier] of suppliers.entries()) {
    const id = String(supplier?.id || "").trim();
    const name = String(supplier?.name || "").trim();
    if (!id || !name) { blockers.push("Supplier at row " + (index + 1) + " is missing its ID or name."); continue; }
    if (supplierIds.has(id)) { blockers.push("Duplicate legacy supplier ID: " + id); continue; }
    supplierIds.add(id);
    if (db.prepare("SELECT id FROM suppliers WHERE id=? OR legacy_source_id=?").get(id,id)) blockers.push("Supplier ID already exists in SQLite: " + id);
    supplierPlan.push({id,name,phone:String(supplier.phone||""),gstin:String(supplier.gstin||""),address:String(supplier.address||""),note:String(supplier.note||""),createdAt:supplier.createdAt||null});
  }

  return {
    ready: blockers.length === 0,
    blockers,
    counts: { locations: locationPlan.length, products: productPlan.length, suppliers: supplierPlan.length },
    locations: locationPlan,
    products: productPlan,
    suppliers: supplierPlan
  };
}

function migrateLegacyCatalog(db, data) {
  const sourceHash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const importId = sourceHash;
  const existingPhase = db.prepare("SELECT source_hash,record_count,details_json FROM legacy_normalization_phases WHERE import_id=? AND phase='catalog'").get(importId);
  if (existingPhase) {
    if (existingPhase.source_hash !== sourceHash) throw new Error("A different legacy source is already recorded for this import.");
    return { success:true, replayed:true, importId, counts:JSON.parse(existingPhase.details_json || "{}") };
  }
  const plan = planLegacyCatalog(db, data);
  if (!plan.ready) throw new Error("Legacy catalog migration is blocked: " + plan.blockers.join(" "));
  const run = db.transaction(() => {
    const insertLocation = db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES (?,?,?,?)");
    const insertProduct = db.prepare(`INSERT INTO products
      (id,barcode,name,brand,model,category,product_type,purchase_price_minor,selling_price_minor,gst_percent,low_stock_limit)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    const insertScope = db.prepare("INSERT INTO product_location_catalog(product_id,location_id) VALUES (?,?)");
    const locationIds = new Map();
    for (const item of plan.locations) {
      insertLocation.run(item.id,item.name,item.type,item.gstin || null);
      locationIds.set(normalizedName(item.name),item.id);
    }
    for (const item of plan.products) {
      insertProduct.run(item.id,item.barcode,item.name,item.brand,item.model,item.category,item.type,item.purchase,item.selling,item.gst,item.low);
      for (const name of item.catalogLocations) insertScope.run(item.id,locationIds.get(normalizedName(name)));
    }
    const insertSupplier = db.prepare(`INSERT INTO suppliers(id,name,phone,gstin,address,note,legacy_source_id,created_at)
      VALUES (?,?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))`);
    for (const supplier of plan.suppliers) {
      insertSupplier.run(supplier.id,supplier.name,supplier.phone,supplier.gstin,supplier.address,supplier.note,supplier.id,supplier.createdAt);
    }
    const counts = { ...plan.counts };
    db.prepare(`INSERT INTO legacy_normalization_phases(import_id,phase,source_hash,record_count,details_json)
      VALUES (?,'catalog',?,?,?)`).run(importId,sourceHash,counts.locations+counts.products+counts.suppliers,JSON.stringify(counts));
    return counts;
  });
  const counts = run();
  return { success:true, replayed:false, importId, counts };
}

module.exports = { planLegacyCatalog, migrateLegacyCatalog };
