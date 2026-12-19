-- Distinguish known FIFO/device purchase cost from imported history whose cost cannot be verified.
ALTER TABLE sale_items ADD COLUMN cost_status TEXT NOT NULL DEFAULT 'verified'
  CHECK (cost_status IN ('verified','unverified'));

UPDATE sale_items
SET cost_status = CASE
  WHEN legacy_source_id IS NULL THEN 'verified'
  WHEN json_valid(legacy_metadata_json) THEN
    CASE WHEN json_extract(legacy_metadata_json,'$.costVerified')=1 THEN 'verified' ELSE 'unverified' END
  ELSE 'unverified'
END;
