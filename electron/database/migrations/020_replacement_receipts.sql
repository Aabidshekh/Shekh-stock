CREATE TABLE IF NOT EXISTS replacement_receipts (
  id TEXT PRIMARY KEY,
  replacement_number TEXT NOT NULL UNIQUE,
  damage_record_id TEXT NOT NULL REFERENCES damage_records(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  device_id TEXT REFERENCES devices(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit_cost_minor INTEGER NOT NULL CHECK (unit_cost_minor >= 0),
  company_name TEXT,
  note TEXT,
  idempotency_key TEXT UNIQUE,
  request_fingerprint TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_replacement_damage ON replacement_receipts(damage_record_id,created_at);
CREATE INDEX IF NOT EXISTS idx_replacement_location_date ON replacement_receipts(location_id,created_at);
CREATE TRIGGER IF NOT EXISTS immutable_replacement_receipts_update
BEFORE UPDATE ON replacement_receipts BEGIN SELECT RAISE(ABORT, 'Replacement receipt history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_replacement_receipts_delete
BEFORE DELETE ON replacement_receipts BEGIN SELECT RAISE(ABORT, 'Replacement receipt history is immutable'); END;
