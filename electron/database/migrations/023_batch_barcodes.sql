ALTER TABLE batches ADD COLUMN barcode TEXT;
UPDATE batches SET barcode='SHB'||upper(substr(hex(randomblob(16)),1,12))
WHERE barcode IS NULL OR trim(barcode)='';
CREATE UNIQUE INDEX IF NOT EXISTS idx_batches_barcode_unique ON batches(barcode) WHERE barcode IS NOT NULL;
