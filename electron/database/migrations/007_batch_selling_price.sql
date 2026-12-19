ALTER TABLE batches ADD COLUMN unit_selling_price_minor INTEGER CHECK (unit_selling_price_minor IS NULL OR unit_selling_price_minor >= 0);
