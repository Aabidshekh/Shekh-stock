CREATE TABLE IF NOT EXISTS device_pairing_codes (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  location_id TEXT NOT NULL REFERENCES locations(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  expires_at_ms INTEGER NOT NULL,
  consumed_at_ms INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS paired_devices (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  credential_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TEXT,
  revoked_at TEXT,
  revoked_by TEXT REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_device_pairing_codes_expiry
  ON device_pairing_codes(expires_at_ms, consumed_at_ms);
CREATE INDEX IF NOT EXISTS idx_paired_devices_location
  ON paired_devices(location_id, created_at);
