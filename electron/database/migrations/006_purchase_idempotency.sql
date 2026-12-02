ALTER TABLE purchases ADD COLUMN idempotency_key TEXT UNIQUE;
ALTER TABLE purchases ADD COLUMN request_fingerprint TEXT;
