ALTER TABLE locations ADD COLUMN gstin TEXT;

CREATE TABLE IF NOT EXISTS product_location_catalog (
  product_id TEXT NOT NULL REFERENCES products(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(product_id,location_id)
);
CREATE INDEX IF NOT EXISTS idx_product_location_catalog_location ON product_location_catalog(location_id,product_id);

CREATE TABLE IF NOT EXISTS legacy_normalization_phases (
  import_id TEXT NOT NULL,
  phase TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0 CHECK(record_count>=0),
  completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  details_json TEXT,
  PRIMARY KEY(import_id,phase)
);
