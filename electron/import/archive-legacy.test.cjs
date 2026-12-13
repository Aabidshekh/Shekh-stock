const test = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3-multiple-ciphers");
const { archiveLegacyData, createLegacyImportId } = require("./archive-legacy.cjs");

function makeDb() {
  const db = new Database(":memory:");
  db.exec(`CREATE TABLE legacy_import_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT, import_id TEXT NOT NULL,
    record_type TEXT NOT NULL, record_key TEXT NOT NULL, source_index INTEGER,
    payload_json TEXT NOT NULL, archived_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(import_id,record_type,record_key)
  ); CREATE INDEX idx_legacy_import_records_type ON legacy_import_records(import_id,record_type);`);
  return db;
}

test("archives every legacy array and non-array field without changing source data", () => {
  const db = makeDb();
  const data = { products:[{id:"p1",name:"Phone"},{id:"p2",name:"Case"}], locations:["Shop 1"],
    settings:{gst:true}, version:3 };
  const result = archiveLegacyData(db,data);
  assert.equal(result.totalRecords,5);
  assert.equal(result.archivedRecords,5);
  assert.deepEqual(db.prepare("SELECT record_type FROM legacy_import_records ORDER BY record_type,source_index").all().map(x=>x.record_type),
    ["locations","products","products","settings","version"]);
  assert.equal(JSON.parse(db.prepare("SELECT payload_json FROM legacy_import_records WHERE record_type='products' AND source_index=0").get().payload_json).id,"p1");
  db.close();
});

test("same backup is idempotent and changed backup receives a distinct import ID", () => {
  const db=makeDb(), data={products:[{id:"p1"}]};
  const first=archiveLegacyData(db,data), again=archiveLegacyData(db,data);
  assert.equal(first.importId,createLegacyImportId(data));
  assert.equal(again.importId,first.importId);
  assert.equal(again.archivedRecords,0);
  assert.equal(again.totalRecords,1);
  assert.notEqual(archiveLegacyData(db,{products:[{id:"p1"},{id:"p2"}]}).importId,first.importId);
  db.close();
});

test("rejects invalid archive input", () => {
  const db=makeDb();
  assert.throws(()=>archiveLegacyData(db,[]),/JSON object/);
  db.close();
});
