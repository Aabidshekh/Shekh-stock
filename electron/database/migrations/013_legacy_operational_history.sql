ALTER TABLE sale_returns ADD COLUMN legacy_source_id TEXT;
ALTER TABLE sale_returns ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE sale_return_items ADD COLUMN legacy_source_id TEXT;
ALTER TABLE sale_return_items ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE damage_records ADD COLUMN legacy_source_id TEXT;
ALTER TABLE damage_records ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE transfers ADD COLUMN legacy_source_id TEXT;
ALTER TABLE transfers ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE transfer_items ADD COLUMN legacy_source_id TEXT;
ALTER TABLE transfer_items ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE purchase_returns ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE purchase_return_items ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE stock_adjustments ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE stock_adjustment_items ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE stock_outs ADD COLUMN legacy_metadata_json TEXT;
ALTER TABLE stock_out_items ADD COLUMN legacy_metadata_json TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sale_returns_legacy_source ON sale_returns(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sale_return_items_legacy_source ON sale_return_items(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_damage_records_legacy_source ON damage_records(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_transfers_legacy_source ON transfers(legacy_source_id) WHERE legacy_source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_transfer_items_legacy_source ON transfer_items(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS immutable_legacy_sale_returns_update
BEFORE UPDATE ON sale_returns WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported customer return history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_sale_returns_delete
BEFORE DELETE ON sale_returns WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported customer return history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_sale_return_items_update
BEFORE UPDATE ON sale_return_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported customer return items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_sale_return_items_delete
BEFORE DELETE ON sale_return_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported customer return items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_damage_update
BEFORE UPDATE ON damage_records WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported damage history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_damage_delete
BEFORE DELETE ON damage_records WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported damage history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transfers_update
BEFORE UPDATE ON transfers WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported transfer history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transfers_delete
BEFORE DELETE ON transfers WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported transfer history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transfer_items_update
BEFORE UPDATE ON transfer_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported transfer items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS immutable_legacy_transfer_items_delete
BEFORE DELETE ON transfer_items WHEN OLD.legacy_source_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Imported transfer items are immutable'); END;
