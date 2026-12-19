CREATE TABLE IF NOT EXISTS external_import_runs (
  id TEXT PRIMARY KEY,
  profile TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  mapping_hash TEXT NOT NULL,
  source_file_name TEXT,
  imported_count INTEGER NOT NULL DEFAULT 0 CHECK (imported_count >= 0),
  skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  result_json TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(profile,source_hash,mapping_hash)
);
