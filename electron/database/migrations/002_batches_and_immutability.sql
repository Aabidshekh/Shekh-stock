CREATE TABLE IF NOT EXISTS batches (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  batch_number TEXT,
  quantity_received REAL NOT NULL CHECK (quantity_received > 0),
  quantity_remaining REAL NOT NULL CHECK (quantity_remaining >= 0 AND quantity_remaining <= quantity_received),
  unit_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_minor >= 0),
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  supplier_name TEXT,
  reference_id TEXT
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  purchase_number TEXT NOT NULL UNIQUE,
  location_id TEXT NOT NULL REFERENCES locations(id),
  supplier_name TEXT,
  subtotal_minor INTEGER NOT NULL DEFAULT 0,
  tax_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('draft','received','cancelled')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  batch_id TEXT REFERENCES batches(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit_cost_minor INTEGER NOT NULL CHECK (unit_cost_minor >= 0),
  gst_percent REAL NOT NULL DEFAULT 0,
  line_total_minor INTEGER NOT NULL CHECK (line_total_minor >= 0)
);

CREATE TRIGGER IF NOT EXISTS immutable_stock_movements_update
BEFORE UPDATE ON stock_movements BEGIN SELECT RAISE(ABORT, 'Stock movement history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_movements_delete
BEFORE DELETE ON stock_movements BEGIN SELECT RAISE(ABORT, 'Stock movement history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_audit_logs_update
BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT, 'Audit history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_audit_logs_delete
BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT, 'Audit history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS completed_sales_readonly_update
BEFORE UPDATE ON sales WHEN OLD.status = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sales are read-only'); END;
CREATE TRIGGER IF NOT EXISTS completed_sales_readonly_delete
BEFORE DELETE ON sales WHEN OLD.status = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sales cannot be deleted'); END;
CREATE TRIGGER IF NOT EXISTS completed_sale_items_readonly_update
BEFORE UPDATE ON sale_items
WHEN (SELECT status FROM sales WHERE id = OLD.sale_id) = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sale items are read-only'); END;
CREATE TRIGGER IF NOT EXISTS completed_sale_items_readonly_delete
BEFORE DELETE ON sale_items
WHEN (SELECT status FROM sales WHERE id = OLD.sale_id) = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sale items cannot be deleted'); END;

CREATE INDEX IF NOT EXISTS idx_batches_fifo ON batches(product_id,location_id,received_at,id);
CREATE INDEX IF NOT EXISTS idx_purchases_location_date ON purchases(location_id,created_at);
CREATE INDEX IF NOT EXISTS idx_purchase_items_batch ON purchase_items(batch_id);
