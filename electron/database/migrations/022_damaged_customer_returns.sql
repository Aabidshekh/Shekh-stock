ALTER TABLE sale_return_items
  ADD COLUMN item_condition TEXT NOT NULL DEFAULT 'good'
  CHECK (item_condition IN ('good','damaged'));

ALTER TABLE damage_records
  ADD COLUMN sale_return_id TEXT REFERENCES sale_returns(id);

ALTER TABLE damage_records
  ADD COLUMN sale_return_item_id TEXT REFERENCES sale_return_items(id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_damage_return_item
  ON damage_records(sale_return_item_id)
  WHERE sale_return_item_id IS NOT NULL;
