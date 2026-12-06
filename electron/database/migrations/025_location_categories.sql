CREATE TABLE IF NOT EXISTS catalog_categories (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_catalog_categories_location_name
  ON catalog_categories(location_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_catalog_categories_location
  ON catalog_categories(location_id, name);

-- Preserve the previous desktop catalog behavior for existing products that
-- have no explicit scope yet: make them visible at every active location.
INSERT OR IGNORE INTO product_location_catalog(product_id, location_id)
SELECT p.id, l.id
FROM products p
CROSS JOIN locations l
WHERE p.is_active = 1
  AND l.is_active = 1
  AND NOT EXISTS (
    SELECT 1 FROM product_location_catalog existing
    WHERE existing.product_id = p.id
  );

-- Preserve categories already attached to products in each location.
INSERT OR IGNORE INTO catalog_categories(id, location_id, name)
SELECT lower(hex(randomblob(16))), plc.location_id, trim(p.category)
FROM product_location_catalog plc
JOIN products p ON p.id = plc.product_id
JOIN locations l ON l.id = plc.location_id
WHERE p.is_active = 1 AND trim(COALESCE(p.category,'')) <> '' AND l.is_active = 1;
