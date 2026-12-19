-- Preserve the GST portion of supplier purchase returns so supplier credits
-- reconcile against the GST-inclusive purchase payable.
ALTER TABLE purchase_return_items
  ADD COLUMN tax_minor INTEGER NOT NULL DEFAULT 0 CHECK (tax_minor >= 0);

WITH ranked_returns AS (
  SELECT
    pri.id,
    pi.quantity AS purchased_quantity,
    CAST(ROUND(pi.line_total_minor * pi.gst_percent / 100.0) AS INTEGER) AS total_tax_minor,
    SUM(pri.quantity) OVER (
      PARTITION BY pri.purchase_item_id
      ORDER BY pr.created_at, pr.id, pri.id
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS cumulative_quantity,
    COALESCE(SUM(pri.quantity) OVER (
      PARTITION BY pri.purchase_item_id
      ORDER BY pr.created_at, pr.id, pri.id
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ), 0) AS previous_quantity
  FROM purchase_return_items pri
  JOIN purchase_returns pr ON pr.id = pri.purchase_return_id
  JOIN purchase_items pi ON pi.id = pri.purchase_item_id
  WHERE pri.purchase_item_id IS NOT NULL
),
allocated_tax AS (
  SELECT id,
    CAST(ROUND(total_tax_minor * cumulative_quantity / purchased_quantity) AS INTEGER)
      - CAST(ROUND(total_tax_minor * previous_quantity / purchased_quantity) AS INTEGER) AS tax_minor
  FROM ranked_returns
)
UPDATE purchase_return_items
SET tax_minor = COALESCE((
  SELECT allocated_tax.tax_minor
  FROM allocated_tax
  WHERE allocated_tax.id = purchase_return_items.id
), 0)
WHERE purchase_item_id IS NOT NULL;
