ALTER TABLE damage_records
  ADD COLUMN total_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK (total_cost_minor >= 0);

UPDATE damage_records
SET total_cost_minor = CAST(ROUND(quantity * unit_cost_minor) AS INTEGER)
WHERE total_cost_minor = 0 AND unit_cost_minor > 0;
