ALTER TABLE purchases ADD COLUMN idempotency_key TEXT;
ALTER TABLE purchases ADD COLUMN request_fingerprint TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_purchases_idempotency_key ON purchases(idempotency_key) WHERE idempotency_key IS NOT NULL;
