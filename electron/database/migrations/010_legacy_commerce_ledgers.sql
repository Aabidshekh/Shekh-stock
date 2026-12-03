-- Normalized ledgers required before importing legacy supplier, purchase-return,
-- adjustment and stock-out history. Legacy source IDs make retries idempotent.
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  gstin TEXT,
  address TEXT,
  note TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  legacy_source_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_suppliers_name ON suppliers(name);

CREATE TABLE IF NOT EXISTS supplier_payments (
  id TEXT PRIMARY KEY,
  supplier_id TEXT REFERENCES suppliers(id),
  supplier_name_snapshot TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  payment_mode TEXT,
  reference TEXT,
  note TEXT,
  created_by TEXT REFERENCES users(id),
  legacy_source_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_supplier_date ON supplier_payments(supplier_id,created_at);

CREATE TABLE IF NOT EXISTS purchase_returns (
  id TEXT PRIMARY KEY,
  return_number TEXT NOT NULL UNIQUE,
  purchase_id TEXT REFERENCES purchases(id),
  supplier_id TEXT REFERENCES suppliers(id),
  supplier_name_snapshot TEXT,
  location_id TEXT NOT NULL REFERENCES locations(id),
  reason TEXT,
  reference TEXT,
  created_by TEXT REFERENCES users(id),
  legacy_source_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS purchase_return_items (
  id TEXT PRIMARY KEY,
  purchase_return_id TEXT NOT NULL REFERENCES purchase_returns(id),
  purchase_item_id TEXT REFERENCES purchase_items(id),
  batch_id TEXT REFERENCES batches(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  device_id TEXT REFERENCES devices(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit_cost_minor INTEGER NOT NULL CHECK (unit_cost_minor >= 0),
  legacy_source_id TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_purchase_returns_date ON purchase_returns(created_at);

CREATE TABLE IF NOT EXISTS stock_adjustments (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id),
  reason TEXT,
  note TEXT,
  created_by TEXT REFERENCES users(id),
  legacy_source_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS stock_adjustment_items (
  id TEXT PRIMARY KEY,
  adjustment_id TEXT NOT NULL REFERENCES stock_adjustments(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity_before REAL NOT NULL CHECK (quantity_before >= 0),
  quantity_after REAL NOT NULL CHECK (quantity_after >= 0),
  quantity_delta REAL NOT NULL,
  batch_id TEXT REFERENCES batches(id),
  cost_layers_json TEXT,
  legacy_source_id TEXT UNIQUE,
  CHECK (quantity_after - quantity_before = quantity_delta)
);
CREATE INDEX IF NOT EXISTS idx_stock_adjustments_date ON stock_adjustments(created_at);

CREATE TABLE IF NOT EXISTS stock_outs (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id),
  reason TEXT,
  note TEXT,
  removal_method TEXT,
  created_by TEXT REFERENCES users(id),
  legacy_source_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS stock_out_items (
  id TEXT PRIMARY KEY,
  stock_out_id TEXT NOT NULL REFERENCES stock_outs(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  device_id TEXT REFERENCES devices(id),
  cost_layers_json TEXT,
  legacy_source_id TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_stock_outs_date ON stock_outs(created_at);

-- These are historical ledgers. Corrections are represented by compensating
-- records rather than silently rewriting imported financial/stock history.
CREATE TRIGGER IF NOT EXISTS immutable_supplier_payments_update
BEFORE UPDATE ON supplier_payments BEGIN SELECT RAISE(ABORT, 'Supplier payment history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_supplier_payments_delete
BEFORE DELETE ON supplier_payments BEGIN SELECT RAISE(ABORT, 'Supplier payment history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_purchase_returns_update
BEFORE UPDATE ON purchase_returns BEGIN SELECT RAISE(ABORT, 'Purchase return history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_purchase_returns_delete
BEFORE DELETE ON purchase_returns BEGIN SELECT RAISE(ABORT, 'Purchase return history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_purchase_return_items_update
BEFORE UPDATE ON purchase_return_items BEGIN SELECT RAISE(ABORT, 'Purchase return items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_purchase_return_items_delete
BEFORE DELETE ON purchase_return_items BEGIN SELECT RAISE(ABORT, 'Purchase return items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_adjustments_update
BEFORE UPDATE ON stock_adjustments BEGIN SELECT RAISE(ABORT, 'Stock adjustment history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_adjustments_delete
BEFORE DELETE ON stock_adjustments BEGIN SELECT RAISE(ABORT, 'Stock adjustment history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_adjustment_items_update
BEFORE UPDATE ON stock_adjustment_items BEGIN SELECT RAISE(ABORT, 'Stock adjustment items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_adjustment_items_delete
BEFORE DELETE ON stock_adjustment_items BEGIN SELECT RAISE(ABORT, 'Stock adjustment items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_outs_update
BEFORE UPDATE ON stock_outs BEGIN SELECT RAISE(ABORT, 'Stock-out history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_outs_delete
BEFORE DELETE ON stock_outs BEGIN SELECT RAISE(ABORT, 'Stock-out history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_out_items_update
BEFORE UPDATE ON stock_out_items BEGIN SELECT RAISE(ABORT, 'Stock-out items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_stock_out_items_delete
BEFORE DELETE ON stock_out_items BEGIN SELECT RAISE(ABORT, 'Stock-out items are immutable'); END;
