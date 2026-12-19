ALTER TABLE damage_records ADD COLUMN idempotency_key TEXT;
ALTER TABLE damage_records ADD COLUMN request_fingerprint TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_damage_records_idempotency
  ON damage_records(idempotency_key) WHERE idempotency_key IS NOT NULL;
