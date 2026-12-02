ALTER TABLE transfer_items ADD COLUMN unit_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_minor >= 0);
