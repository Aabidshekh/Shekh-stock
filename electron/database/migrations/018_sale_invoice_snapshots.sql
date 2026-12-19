-- Preserve the tax regime, seller registration and settlement details on each completed invoice.
-- "legacy" keeps historical imports and pre-existing callers behavior-compatible.
ALTER TABLE sales ADD COLUMN invoice_type TEXT NOT NULL DEFAULT 'legacy'
  CHECK(invoice_type IN ('gst','non_gst','legacy'));
ALTER TABLE sales ADD COLUMN seller_gstin_snapshot TEXT;
ALTER TABLE sales ADD COLUMN seller_state_code TEXT;
ALTER TABLE sales ADD COLUMN customer_state_code TEXT;
ALTER TABLE sales ADD COLUMN payment_method TEXT;
ALTER TABLE sales ADD COLUMN payment_reference TEXT;
