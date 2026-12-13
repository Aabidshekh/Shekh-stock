CREATE TABLE IF NOT EXISTS lan_request_receipts (
  device_id TEXT NOT NULL REFERENCES paired_devices(id),
  request_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL,
  PRIMARY KEY(device_id, request_id)
);

CREATE INDEX IF NOT EXISTS idx_lan_request_receipts_expiry
  ON lan_request_receipts(created_at_ms);
