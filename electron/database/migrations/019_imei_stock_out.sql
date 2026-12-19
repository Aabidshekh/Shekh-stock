CREATE TABLE IF NOT EXISTS stock_out_device_items (
  id TEXT PRIMARY KEY,
  stock_out_item_id TEXT NOT NULL REFERENCES stock_out_items(id),
  device_id TEXT NOT NULL UNIQUE REFERENCES devices(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  imei_snapshot TEXT NOT NULL,
  purchase_cost_minor INTEGER NOT NULL CHECK (purchase_cost_minor >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_stock_out_device_items_location ON stock_out_device_items(location_id,created_at);
CREATE TRIGGER IF NOT EXISTS immutable_stock_out_device_items_update
BEFORE UPDATE ON stock_out_device_items BEGIN SELECT RAISE(ABORT, 'Stock-out IMEI history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_out_device_items_delete
BEFORE DELETE ON stock_out_device_items BEGIN SELECT RAISE(ABORT, 'Stock-out IMEI history is immutable'); END;
