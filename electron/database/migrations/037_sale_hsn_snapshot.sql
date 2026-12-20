-- Preserve the product HSN classification used when each invoice line is created.
-- Historical rows remain blank because their original HSN value cannot be reconstructed safely.
ALTER TABLE sale_items ADD COLUMN hsn_snapshot TEXT NOT NULL DEFAULT '';
