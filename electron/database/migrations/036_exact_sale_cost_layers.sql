-- Preserve exact FIFO extended costs and original batch layers for sale lines and returns.
-- NULL remains the compatibility marker for historical rows; reporting falls back to
-- quantity * unit_cost_minor for those records.
ALTER TABLE sale_items ADD COLUMN cost_total_minor INTEGER
  CHECK (cost_total_minor IS NULL OR cost_total_minor >= 0);
ALTER TABLE sale_items ADD COLUMN cost_layers_json TEXT;
ALTER TABLE sale_return_items ADD COLUMN cost_total_minor INTEGER
  CHECK (cost_total_minor IS NULL OR cost_total_minor >= 0);
