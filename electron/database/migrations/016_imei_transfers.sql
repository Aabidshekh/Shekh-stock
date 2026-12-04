CREATE TABLE IF NOT EXISTS transfer_device_items (
 id TEXT PRIMARY KEY,
 transfer_item_id TEXT NOT NULL REFERENCES transfer_items(id),
 device_id TEXT NOT NULL REFERENCES devices(id),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','dispatched','received')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(device_id),UNIQUE(transfer_item_id,device_id)
);
CREATE INDEX IF NOT EXISTS idx_transfer_device_items_item_status ON transfer_device_items(transfer_item_id,status);
CREATE INDEX IF NOT EXISTS idx_transfer_device_items_device_status ON transfer_device_items(device_id,status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transfer_device_items_one_active_transfer ON transfer_device_items(device_id) WHERE status IN ('requested','dispatched');
