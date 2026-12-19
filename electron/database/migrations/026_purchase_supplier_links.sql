ALTER TABLE purchases ADD COLUMN supplier_id TEXT REFERENCES suppliers(id);

UPDATE purchases
SET supplier_id = (
  SELECT s.id FROM suppliers s
  WHERE lower(trim(s.name)) = lower(trim(purchases.supplier_name))
  ORDER BY s.created_at, s.id
  LIMIT 1
)
WHERE supplier_id IS NULL AND trim(COALESCE(supplier_name,'')) <> '';

CREATE INDEX IF NOT EXISTS idx_purchases_supplier_id
  ON purchases(supplier_id, created_at);
