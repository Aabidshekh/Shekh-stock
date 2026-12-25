-- Preserve original purchase/batch identity when stock is transferred between locations.
ALTER TABLE batches ADD COLUMN source_batch_id TEXT REFERENCES batches(id);
ALTER TABLE batches ADD COLUMN source_purchase_id TEXT REFERENCES purchases(id);
ALTER TABLE batches ADD COLUMN source_supplier_name TEXT;
ALTER TABLE batches ADD COLUMN source_batch_number TEXT;
ALTER TABLE batches ADD COLUMN source_received_at TEXT;
CREATE INDEX IF NOT EXISTS idx_batches_source_purchase ON batches(source_purchase_id);
CREATE INDEX IF NOT EXISTS idx_batches_source_batch ON batches(source_batch_id);
