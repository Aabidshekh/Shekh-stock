-- Store revenue excluding GST separately from the invoice grand total.
-- Legacy inclusive-GST snapshots carry taxableTotal in their preserved source payload.
-- Temporarily remove only the completed-record update guards while backfilling new derived columns.
DROP TRIGGER IF EXISTS completed_sales_readonly_update;
DROP TRIGGER IF EXISTS completed_sale_items_readonly_update;
ALTER TABLE sales ADD COLUMN taxable_total_minor INTEGER NOT NULL DEFAULT 0
  CHECK (taxable_total_minor >= 0);
ALTER TABLE sale_items ADD COLUMN taxable_line_minor INTEGER NOT NULL DEFAULT 0
  CHECK (taxable_line_minor >= 0);

UPDATE sale_items
SET taxable_line_minor = (
  SELECT CAST(ROUND(
    CASE
      WHEN CASE WHEN json_valid(sale_items.legacy_metadata_json)
        THEN lower(COALESCE(json_extract(sale_items.legacy_metadata_json,'$.source.taxType'),'exclusive'))='inclusive'
        ELSE 0 END
        AND CASE
          WHEN s.invoice_type='non_gst' THEN 0
          WHEN json_valid(s.legacy_metadata_json) THEN lower(COALESCE(
            json_extract(s.legacy_metadata_json,'$.source.invoiceType'),
            json_extract(s.legacy_metadata_json,'$.invoiceType'),s.invoice_type
          )) NOT IN ('non_gst','non-gst')
          ELSE s.invoice_type<>'non_gst'
        END
        AND sale_items.gst_percent > 0
      THEN MAX(0,
        sale_items.quantity*sale_items.unit_price_minor
        - CASE WHEN s.subtotal_minor>0
          THEN s.discount_minor*(sale_items.quantity*sale_items.unit_price_minor)/s.subtotal_minor
          ELSE 0 END
      )/(1+sale_items.gst_percent/100)
      ELSE MAX(0,
        sale_items.quantity*sale_items.unit_price_minor
        - CASE WHEN s.subtotal_minor>0
          THEN s.discount_minor*(sale_items.quantity*sale_items.unit_price_minor)/s.subtotal_minor
          ELSE 0 END
      )
    END
  ) AS INTEGER)
  FROM sales s WHERE s.id=sale_items.sale_id
);

UPDATE sales
SET taxable_total_minor = CASE
  WHEN CASE WHEN json_valid(legacy_metadata_json)
    THEN json_extract(legacy_metadata_json,'$.source.taxableTotal') IS NOT NULL
    ELSE 0 END
  THEN MAX(0,CAST(ROUND(CAST(json_extract(legacy_metadata_json,'$.source.taxableTotal') AS REAL)*100) AS INTEGER))
  WHEN EXISTS(
    SELECT 1 FROM sale_items si
    WHERE si.sale_id=sales.id
      AND CASE WHEN json_valid(si.legacy_metadata_json)
        THEN lower(COALESCE(json_extract(si.legacy_metadata_json,'$.source.taxType'),'exclusive'))='inclusive'
        ELSE 0 END
      AND CASE
        WHEN sales.invoice_type='non_gst' THEN 0
        WHEN json_valid(sales.legacy_metadata_json) THEN lower(COALESCE(
          json_extract(sales.legacy_metadata_json,'$.source.invoiceType'),
          json_extract(sales.legacy_metadata_json,'$.invoiceType'),sales.invoice_type
        )) NOT IN ('non_gst','non-gst')
        ELSE sales.invoice_type<>'non_gst'
      END
  )
  THEN COALESCE((SELECT SUM(si.taxable_line_minor) FROM sale_items si WHERE si.sale_id=sales.id),0)
  ELSE MAX(0,subtotal_minor-discount_minor)
END;


CREATE TRIGGER IF NOT EXISTS completed_sales_readonly_update
BEFORE UPDATE ON sales WHEN OLD.status = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sales are read-only'); END;

CREATE TRIGGER IF NOT EXISTS completed_sale_items_readonly_update
BEFORE UPDATE ON sale_items
WHEN (SELECT status FROM sales WHERE id = OLD.sale_id) = 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed sale items are read-only'); END;
