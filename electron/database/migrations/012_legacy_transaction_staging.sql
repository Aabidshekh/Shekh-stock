-- Legacy transaction staging metadata. These columns preserve source identity
-- without changing the live stock ledger during historical import.
ALTER TABLE purchases ADD COLUMN legacy_source_id TEXT;
ALTER TABLE purchases ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE purchase_items ADD COLUMN legacy_source_id TEXT;
ALTER TABLE purchase_items ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE sales ADD COLUMN legacy_source_id TEXT;
ALTER TABLE sales ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE sale_items ADD COLUMN legacy_source_id TEXT;
ALTER TABLE sale_items ADD COLUMN legacy_metadata_json TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_purchases_legacy_source ON purchases(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_purchase_items_legacy_source ON purchase_items(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_legacy_source ON sales(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sale_items_legacy_source ON sale_items(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS legacy_transaction_records (
  import_id TEXT NOT NULL,
  record_type TEXT NOT NULL,
  source_id TEXT,
  source_index INTEGER NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(import_id,record_type,source_index)
);
CREATE INDEX IF NOT EXISTS idx_legacy_transaction_records_source ON legacy_transaction_records(import_id,record_type,source_id);
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transaction_records_update
BEFORE UPDATE ON legacy_transaction_records BEGIN SELECT RAISE(ABORT,'Legacy transaction archive is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transaction_records_delete
BEFORE DELETE ON legacy_transaction_records BEGIN SELECT RAISE(ABORT,'Legacy transaction archive is immutable'); END;

CREATE TRIGGER IF NOT EXISTS immutable_legacy_purchases_update
BEFORE UPDATE ON purchases WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported legacy purchase history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_purchases_delete
BEFORE DELETE ON purchases WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported legacy purchase history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_purchase_items_update
BEFORE UPDATE ON purchase_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported legacy purchase items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_purchase_items_delete
BEFORE DELETE ON purchase_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported legacy purchase items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_sale_items_insert_guard
BEFORE INSERT ON sale_items WHEN EXISTS(SELECT 1 FROM sales WHERE id=NEW.sale_id AND status='completed')
BEGIN SELECT RAISE(ABORT,'Completed sale items cannot be inserted'); END;
