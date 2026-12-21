-- Preserve the product name printed on each newly created invoice line.
-- Historical rows remain blank because the original name cannot be reconstructed reliably.
ALTER TABLE sale_items ADD COLUMN product_name_snapshot TEXT NOT NULL DEFAULT '';
