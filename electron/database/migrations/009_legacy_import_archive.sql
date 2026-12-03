CREATE TABLE IF NOT EXISTS legacy_import_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  import_id TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_key TEXT NOT NULL,
  source_index INTEGER,
  payload_json TEXT NOT NULL,
  archived_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(import_id, record_type, record_key)
);
CREATE INDEX IF NOT EXISTS idx_legacy_import_records_type ON legacy_import_records(import_id,record_type);

CREATE TRIGGER IF NOT EXISTS immutable_legacy_import_records_update
BEFORE UPDATE ON legacy_import_records BEGIN SELECT RAISE(ABORT, 'Legacy import archive is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_import_records_delete
BEFORE DELETE ON legacy_import_records BEGIN SELECT RAISE(ABORT, 'Legacy import archive is immutable'); END;
