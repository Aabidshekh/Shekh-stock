-- Normalize product presentation/tax metadata and preserve whether each
-- sold price was entered GST-inclusive or GST-exclusive.
ALTER TABLE products
  ADD COLUMN icon TEXT NOT NULL DEFAULT 'box';

ALTER TABLE products
  ADD COLUMN hsn_code TEXT NOT NULL DEFAULT '';

ALTER TABLE products
  ADD COLUMN sale_tax_type TEXT NOT NULL DEFAULT 'exclusive'
  CHECK (sale_tax_type IN ('exclusive','inclusive'));

ALTER TABLE sale_items
  ADD COLUMN price_includes_gst INTEGER NOT NULL DEFAULT 0
  CHECK (price_includes_gst IN (0,1));
