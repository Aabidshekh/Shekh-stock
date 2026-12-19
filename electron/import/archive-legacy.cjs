const { createHash } = require("node:crypto");

function createLegacyImportId(data) {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}

// Preserve every top-level legacy field as immutable JSON rows before any
// normalized conversion. This is a staging/archive layer, not an activation
// of the legacy data as live inventory.
function archiveLegacyData(db, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Legacy import data must be a JSON object.");
  }
  const importId = createLegacyImportId(data);
  const insert = db.prepare(`INSERT OR IGNORE INTO legacy_import_records
    (import_id,record_type,record_key,source_index,payload_json)
    VALUES (?,?,?,?,?)`);
  const run = db.transaction(() => {
    let archived = 0;
    for (const [type, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        value.forEach((record, index) => {
          const rawId = record && typeof record === "object"
            ? (record.id ?? record.imei ?? record.IMEI ?? "")
            : "";
          const recordKey = String(rawId).trim().slice(0, 180) + "#" + index;
          archived += insert.run(importId, type, recordKey, index, JSON.stringify(record)).changes;
        });
      } else {
        archived += insert.run(importId, type, "field", null, JSON.stringify(value)).changes;
      }
    }
    return { importId, archivedRecords: archived,
      totalRecords: db.prepare("SELECT COUNT(*) AS n FROM legacy_import_records WHERE import_id=?").get(importId).n };
  });
  return run();
}

module.exports = { archiveLegacyData, createLegacyImportId };
