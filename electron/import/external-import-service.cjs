const { randomUUID, createHash } = require("node:crypto");
const { PROFILES, mapProfileRows, previewProfileImport, parseNumericCell } = require("./import-profiles.cjs");

const toMinor = value => {
  const number = parseNumericCell(value) ?? 0;
  const minor = Math.round(number * 100);
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error("Imported price exceeds the safe currency limit.");
  return minor;
};

function createExternalImportService(db) {
  function preview(user, input) {
    if (!user || user.role !== "owner") throw new Error("Only the owner can preview external business data.");
    const { parsed, profile, mapping = {}, defaults = {} } = input;
    const report = previewProfileImport(parsed, profile, mapping, defaults);
    const rows = mapProfileRows(parsed, profile, mapping, defaults);
    const existingConflicts = [];
    const referenceErrors = [];
    if (report.ready && profile === "products") {
      for (const record of rows) {
        const row = record.values;
        const bySku = row.sku ? db.prepare("SELECT id FROM products WHERE sku=?").get(row.sku) : null;
        const byBarcode = row.barcode ? db.prepare("SELECT id FROM products WHERE barcode=?").get(row.barcode) : null;
        const byDescription = !row.sku && !row.barcode
          ? db.prepare("SELECT id FROM products WHERE lower(trim(name))=lower(trim(?)) AND lower(trim(COALESCE(brand,'')))=lower(trim(?)) AND lower(trim(COALESCE(model,'')))=lower(trim(?)) LIMIT 1").get(row.name,row.brand||"",row.model||"")
          : null;
        if (bySku && byBarcode && bySku.id !== byBarcode.id) {
          referenceErrors.push({line:record.line,message:"SKU and barcode point to two different existing products."});
        } else if (bySku || byBarcode || byDescription) {
          existingConflicts.push({line:record.line,message:"Product SKU, barcode or matching name/brand/model already exists."});
        }
      }
    } else if (report.ready && profile === "suppliers") {
      for (const record of rows) {
        if (db.prepare("SELECT id FROM suppliers WHERE lower(trim(name))=lower(trim(?)) LIMIT 1").get(record.values.name)) {
          existingConflicts.push({line:record.line,message:"Supplier already exists."});
        }
      }
    } else if (report.ready && profile === "customers") {
      for (const record of rows) {
        const row=record.values;
        const found=row.phone
          ? db.prepare("SELECT id FROM customers WHERE phone=? LIMIT 1").get(row.phone)
          : db.prepare("SELECT id FROM customers WHERE lower(trim(name))=lower(trim(?)) AND COALESCE(address,'')=COALESCE(?,'') LIMIT 1").get(row.name,row.address||null);
        if(found) existingConflicts.push({line:record.line,message:"Customer already exists."});
      }
    } else if (report.ready && profile === "locations") {
      for (const record of rows) {
        const found=db.prepare("SELECT id,type FROM locations WHERE lower(trim(name))=lower(trim(?)) LIMIT 1").get(record.values.name);
        if(found) {
          if(found.type!==String(record.values.type).toLowerCase()) referenceErrors.push({line:record.line,message:"Location name already exists with a different type."});
          else existingConflicts.push({line:record.line,message:"Location already exists."});
        }
      }
    } else if (report.ready && profile === "opening_stock") {
      const seenImeis=new Set();
      for (const record of rows) {
        const row=record.values, matches=[], referenceErrorStart=referenceErrors.length;
        for (const [column,value] of [["barcode",row.productBarcode],["sku",row.productSku],["name",row.productName]]) {
          if(!value)continue;
          const found=column==="name"
            ? db.prepare("SELECT id,product_type FROM products WHERE is_active=1 AND lower(trim(name))=lower(trim(?)) ORDER BY name LIMIT 2").all(value)
            : [db.prepare("SELECT id,product_type FROM products WHERE is_active=1 AND "+column+"=?").get(value)].filter(Boolean);
          if(found.length>1){
            referenceErrors.push({line:record.line,message:column==="name"?"Product name is ambiguous; use a barcode or SKU.":"Product "+column+" matches more than one active product."});
            continue;
          }
          if(found.length===0){
            referenceErrors.push({line:record.line,message:"Provided product "+column+" does not match an active product."});
            continue;
          }
          matches.push(found[0]);
        }
        const ids=[...new Set(matches.map(item=>item.id))];
        if(ids.length!==1){
          if(ids.length>1||matches.length===0&&referenceErrors.length===referenceErrorStart)referenceErrors.push({line:record.line,message:"Provided product identifiers do not all match the same active product."});
          continue;
        }
        const product=matches.find(item=>item.id===ids[0]);
        const locationMatches=db.prepare("SELECT id FROM locations WHERE is_active=1 AND lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 2").all(row.locationName);
        if(locationMatches.length!==1) {
          referenceErrors.push({line:record.line,message:locationMatches.length?"Location name is ambiguous; use a unique active shop/godown name.":"Active shop/godown was not found."});
        }
        const quantity=parseNumericCell(row.quantity);
        if(product.product_type==="mobile"&&(!row.imei||quantity!==1)) referenceErrors.push({line:record.line,message:"Mobile opening stock requires one 15-digit IMEI per phone."});
        if(product.product_type!=="mobile"&&row.imei) referenceErrors.push({line:record.line,message:"IMEI is only valid for mobile products."});
        if(row.imei){
          const imei=row.imei.replace(/\s/g,"");
          if(db.prepare("SELECT id FROM devices WHERE imei=?").get(imei)) referenceErrors.push({line:record.line,message:"IMEI already exists in this database."});
          if(seenImeis.has(imei)) referenceErrors.push({line:record.line,message:"IMEI is duplicated in this file."});
          seenImeis.add(imei);
        }
      }
    }
    report.existingConflicts=existingConflicts;
    report.referenceErrors=referenceErrors;
    report.ready=report.blockers.length===0&&report.rowErrors.length===0&&referenceErrors.length===0;
    report.counts.existingConflicts=existingConflicts.length;
    report.counts.referenceErrors=referenceErrors.length;
    return report;
  }

  const runImport = db.transaction((user, input) => {
    if (!user || user.role !== "owner") throw new Error("Only the owner can import external business data.");
    const { parsed, profile, mapping = {}, defaults = {}, duplicateMode = "error", fileName = "" } = input;
    if (!parsed || !Array.isArray(parsed.headers) || !Array.isArray(parsed.rows)) throw new Error("External import preview is missing or expired.");
    if (!["error","skip"].includes(duplicateMode)) throw new Error("Choose a valid duplicate handling option.");
    const structuralReport = previewProfileImport(parsed, profile, mapping, defaults);
    if (!structuralReport.ready) {
      throw new Error("Import is blocked. Correct the preview errors before importing: " + structuralReport.blockers.concat(structuralReport.rowErrors.slice(0,5).map(row => "Line "+row.line+": "+row.errors.join(" "))).join(" "));
    }
    const rows = mapProfileRows(parsed, profile, mapping, defaults);
    const canonicalRows = rows.map(record=>record.values).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const sourceHash = createHash("sha256").update(JSON.stringify({profile,rows:canonicalRows})).digest("hex");
    const mappingHash = createHash("sha256").update(JSON.stringify({profile,fields:Object.keys(PROFILES[profile].fields)})).digest("hex");
    const existingRun = db.prepare("SELECT id,result_json FROM external_import_runs WHERE profile=? AND source_hash=? AND mapping_hash=?").get(profile,sourceHash,mappingHash);
    // An exact replay must be recognized before checking current database conflicts:
    // the imported IMEIs/products now exist because this very import created them.
    if (existingRun) return { ...JSON.parse(existingRun.result_json), replayed:true, importId:existingRun.id };
    const report = preview(user, input);
    if (!report.ready || (duplicateMode === "error" && report.existingConflicts.length)) {
      const messages = report.blockers.concat(report.rowErrors.slice(0,5).map(row => "Line "+row.line+": "+row.errors.join(" ")), report.referenceErrors.map(row => "Line "+row.line+": "+row.message));
      if (duplicateMode === "error" && report.existingConflicts.length) messages.push(report.existingConflicts.length + " existing record(s) conflict with this import. Select skip existing records to continue without overwriting.");
      throw new Error("Import is blocked. Correct the preview errors before importing: " + messages.join(" "));
    }

    const result = { profile, imported:0, skipped:0 };
    const skipOrThrow = message => {
      if (duplicateMode === "skip") { result.skipped++; return true; }
      throw new Error(message + " Select 'skip existing records' to continue without overwriting them.");
    };

    if (profile === "products") {
      for (const record of rows) {
        const row = record.values;
        const bySku = row.sku ? db.prepare("SELECT id FROM products WHERE sku=?").get(row.sku) : null;
        const byBarcode = row.barcode ? db.prepare("SELECT id FROM products WHERE barcode=?").get(row.barcode) : null;
        const byDescription = !row.sku && !row.barcode
          ? db.prepare("SELECT id FROM products WHERE lower(trim(name))=lower(trim(?)) AND lower(trim(COALESCE(brand,'')))=lower(trim(?)) AND lower(trim(COALESCE(model,'')))=lower(trim(?)) LIMIT 1").get(row.name,row.brand||"",row.model||"")
          : null;
        if (bySku && byBarcode && bySku.id !== byBarcode.id) throw new Error("Line "+record.line+": SKU and barcode belong to different existing products.");
        if (bySku || byBarcode || byDescription) { skipOrThrow("Line "+record.line+": product identifier or matching name/brand/model already exists."); continue; }
        const productId=randomUUID(),category=String(row.category||"").trim()||"Uncategorized";
        db.prepare("INSERT INTO products(id,sku,barcode,name,brand,model,category,product_type,purchase_price_minor,selling_price_minor,gst_percent,low_stock_limit,icon,hsn_code,sale_tax_type) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
          productId,row.sku||null,row.barcode||null,row.name,String(row.brand||""),String(row.model||""),category,
          String(row.productType||"").toLowerCase(),toMinor(row.purchasePrice),toMinor(row.sellingPrice),
          (parseNumericCell(row.gstPercent)||0),(parseNumericCell(row.lowStockLimit)||0),String(row.icon||"box"),String(row.hsnCode||""),String(row.saleTaxType||"exclusive").toLowerCase()
        );
        const scopes=db.prepare("SELECT id FROM locations WHERE is_active=1").all();
        for(const scope of scopes){
          db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(productId,scope.id);
          db.prepare("INSERT OR IGNORE INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)").run(randomUUID(),scope.id,category,user.id);
        }
        result.imported++;
      }
    } else if (profile === "suppliers") {
      for (const record of rows) {
        const row = record.values;
        const existing = db.prepare("SELECT id FROM suppliers WHERE lower(trim(name))=lower(trim(?)) LIMIT 1").get(row.name);
        if (existing) { skipOrThrow("Line "+record.line+": supplier already exists."); continue; }
        db.prepare("INSERT INTO suppliers(id,name,phone,gstin,address,note) VALUES (?,?,?,?,?,?)")
          .run(randomUUID(),row.name,row.phone||null,row.gstin?row.gstin.replace(/\s/g,"").toUpperCase():null,row.address||null,row.note||null);
        result.imported++;
      }
    } else if (profile === "customers") {
      for (const record of rows) {
        const row = record.values;
        const existing = row.phone
          ? db.prepare("SELECT id FROM customers WHERE phone=? LIMIT 1").get(row.phone)
          : db.prepare("SELECT id FROM customers WHERE lower(trim(name))=lower(trim(?)) AND COALESCE(address,'')=COALESCE(?,'') LIMIT 1").get(row.name,row.address||null);
        if (existing) { skipOrThrow("Line "+record.line+": customer already exists."); continue; }
        db.prepare("INSERT INTO customers(id,name,phone,address,note) VALUES (?,?,?,?,?)")
          .run(randomUUID(),row.name,row.phone||null,row.address||null,row.note||null);
        result.imported++;
      }
    } else if (profile === "locations") {
      for (const record of rows) {
        const row = record.values;
        const existing = db.prepare("SELECT id,type FROM locations WHERE lower(trim(name))=lower(trim(?)) LIMIT 1").get(row.name);
        if (existing) {
          if (existing.type !== row.type.toLowerCase()) throw new Error("Line "+record.line+": location name already exists with a different type.");
          skipOrThrow("Line "+record.line+": location already exists.");
          continue;
        }
        db.prepare("INSERT INTO locations(id,name,type,gstin) VALUES (?,?,?,?)").run(randomUUID(),row.name,row.type.toLowerCase(),row.gstin?row.gstin.replace(/\s/g,"").toUpperCase():null);
        result.imported++;
      }
    } else if (profile === "opening_stock") {
      const prepared = rows.map(record => {
        const row = record.values;
        const matches = [];
        for (const [column,value] of [["barcode",row.productBarcode],["sku",row.productSku],["name",row.productName]]) {
          if (!value) continue;
          const found = column === "name"
            ? db.prepare("SELECT id,product_type,purchase_price_minor,selling_price_minor,gst_percent FROM products WHERE is_active=1 AND lower(trim(name))=lower(trim(?)) ORDER BY name LIMIT 2").all(value)
            : [db.prepare("SELECT id,product_type,purchase_price_minor,selling_price_minor,gst_percent FROM products WHERE is_active=1 AND "+column+"=?").get(value)].filter(Boolean);
          if (found.length > 1) throw new Error("Line "+record.line+": product name is ambiguous; use barcode or SKU.");
          if (found[0]) matches.push(found[0]);
        }
        const ids = [...new Set(matches.map(match=>match.id))];
        if (ids.length !== 1) throw new Error("Line "+record.line+": product could not be matched to exactly one existing product.");
        const product = matches.find(match=>match.id===ids[0]);
        const location = db.prepare("SELECT id FROM locations WHERE is_active=1 AND lower(trim(name))=lower(trim(?))").get(row.locationName);
        if (!location) throw new Error("Line "+record.line+": active shop/godown was not found.");
        const quantity = parseNumericCell(row.quantity);
        const cost = row.purchasePrice === undefined || row.purchasePrice === "" ? product.purchase_price_minor : toMinor(row.purchasePrice);
        const selling = row.sellingPrice === undefined || row.sellingPrice === "" ? product.selling_price_minor : toMinor(row.sellingPrice);
        if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("Line "+record.line+": quantity must be a positive whole number.");
        if (!Number.isSafeInteger(cost) || cost < 0 || !Number.isSafeInteger(selling) || selling < 0 || !Number.isSafeInteger(quantity * cost)) {
          throw new Error("Line "+record.line+": stock quantity or price exceeds the safe database limit.");
        }
        if (product.product_type === "mobile" && (!row.imei || quantity !== 1)) throw new Error("Line "+record.line+": mobile opening stock requires one 15-digit IMEI per row.");
        if (product.product_type !== "mobile" && row.imei) throw new Error("Line "+record.line+": IMEI can only be imported for mobile products.");
        if (row.imei && db.prepare("SELECT id FROM devices WHERE imei=?").get(row.imei.replace(/\s/g,""))) throw new Error("Line "+record.line+": IMEI already exists in this database.");
        return { line:record.line,row,product,location,quantity,cost,selling,imei:row.imei?row.imei.replace(/\s/g,""):null };
      });
      const imeis = prepared.filter(item=>item.imei).map(item=>item.imei);
      if (new Set(imeis).size !== imeis.length) throw new Error("The file contains duplicate IMEI numbers.");
      const byLocation = new Map();
      for (const item of prepared) {
        if (!byLocation.has(item.location.id)) byLocation.set(item.location.id, []);
        byLocation.get(item.location.id).push(item);
      }
      result.purchases = [];
      for (const [locationId, locationItems] of byLocation) {
        const purchaseId = randomUUID();
        const purchaseNumber = "EXT-OPEN-" + purchaseId.slice(0,12).toUpperCase();
        const subtotal = locationItems.reduce((sum,item)=>sum+item.quantity*item.cost,0);
        if (!Number.isSafeInteger(subtotal)) throw new Error("Opening stock total exceeds the safe currency limit for this location.");
        const purchaseKey = "external-import-" + sourceHash + "-" + mappingHash.slice(0,16) + "-" + locationId.slice(0,12);
        const supplierName="External opening stock import";
        let supplier=db.prepare("SELECT id FROM suppliers WHERE is_active=1 AND lower(trim(name))=lower(trim(?))").get(supplierName);
        if(!supplier){supplier={id:randomUUID()};db.prepare("INSERT INTO suppliers(id,name) VALUES (?,?)").run(supplier.id,supplierName);}
        db.prepare("INSERT INTO purchases(id,purchase_number,location_id,supplier_id,supplier_name,subtotal_minor,tax_minor,total_minor,status,created_by,idempotency_key,request_fingerprint) VALUES (?,?,?,?,?,?,0,?,'received',?,?,?)")
          .run(purchaseId,purchaseNumber,locationId,supplier.id,supplierName,subtotal,subtotal,user.id,purchaseKey,sourceHash+mappingHash);
        for (const item of locationItems) {
          const batchId = randomUUID();
          db.prepare("INSERT INTO batches(id,product_id,location_id,batch_number,quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor,supplier_name,reference_id) VALUES (?,?,?, ?,?,?,?,?,?,?)")
            .run(batchId,item.product.id,item.location.id,"EXT-OPEN",item.quantity,item.quantity,item.cost,item.selling,"External opening stock import",purchaseId);
          db.prepare("INSERT INTO purchase_items(id,purchase_id,product_id,batch_id,quantity,unit_cost_minor,gst_percent,line_total_minor) VALUES (?,?,?,?,?,?,0,?)")
            .run(randomUUID(),purchaseId,item.product.id,batchId,item.quantity,item.cost,item.quantity*item.cost);
          const current = db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id=?").get(item.product.id,item.location.id)?.quantity || 0;
          db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=excluded.quantity,updated_at=CURRENT_TIMESTAMP")
            .run(item.product.id,item.location.id,current+item.quantity);
          db.prepare("INSERT OR IGNORE INTO product_location_catalog(product_id,location_id) VALUES (?,?)").run(item.product.id,item.location.id);
          db.prepare("INSERT OR IGNORE INTO catalog_categories(id,location_id,name,created_by) VALUES (?,?,?,?)")
            .run(randomUUID(),item.location.id,String(item.product.category||"Uncategorized").trim()||"Uncategorized",user.id);
          db.prepare("INSERT INTO stock_movements(id,product_id,from_location_id,to_location_id,quantity,movement_type,reference_type,reference_id,created_by,note) VALUES (?,?,NULL,?,?,'purchase','purchase',?,?,?)")
            .run(randomUUID(),item.product.id,item.location.id,item.quantity,purchaseId,user.id,"External opening stock import");
          if (item.imei) db.prepare("INSERT INTO devices(id,imei,product_id,location_id,batch_id,status,purchase_price_minor,selling_price_minor) VALUES (?,?,?,?,?,'in_stock',?,?)")
            .run(randomUUID(),item.imei,item.product.id,item.location.id,batchId,item.cost,item.selling);
          result.imported++;
        }
        result.purchases.push({purchaseId,purchaseNumber,locationId,units:locationItems.reduce((sum,item)=>sum+item.quantity,0),subtotalMinor:subtotal});
      }
    } else {
      throw new Error("This import profile is not enabled for database import.");
    }

    result.sourceRows = parsed.rows.length;
    result.fileName = String(fileName).slice(0,180);
    const importId = randomUUID();
    db.prepare("INSERT INTO external_import_runs(id,profile,source_hash,mapping_hash,source_file_name,imported_count,skipped_count,result_json,created_by) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(importId,profile,sourceHash,mappingHash,result.fileName,result.imported,result.skipped,JSON.stringify(result),user.id);
    db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(randomUUID(),user.id,"external_data_imported","external_import",importId,JSON.stringify({profile,imported:result.imported,skipped:result.skipped,sourceRows:result.sourceRows,fileName:result.fileName}));
    return { ...result, importId, replayed:false };
  });
  return { preview, import: (user,input) => runImport(user,input) };
}

module.exports = { createExternalImportService };
