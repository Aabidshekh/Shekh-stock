CREATE TABLE IF NOT EXISTS owner_notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('low_stock','transfer_request')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  location_id TEXT REFERENCES locations(id),
  product_id TEXT REFERENCES products(id),
  entity_type TEXT,
  entity_id TEXT,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_notifications_inbox ON owner_notifications(is_active,is_read,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_notifications_transfer ON owner_notifications(type,entity_type,entity_id)
  WHERE type='transfer_request' AND entity_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_notifications_low_stock_active ON owner_notifications(type,location_id,product_id)
  WHERE type='low_stock' AND is_active=1;

CREATE TRIGGER IF NOT EXISTS owner_notification_low_stock_insert
AFTER INSERT ON inventory_balances
BEGIN
  INSERT OR IGNORE INTO owner_notifications(id,type,title,message,location_id,product_id,entity_type,entity_id)
  SELECT lower(hex(randomblob(16))),'low_stock','Low stock: '||p.name,
    'Only '||CAST(NEW.quantity AS TEXT)||' left at '||l.name||' (limit '||CAST(p.low_stock_limit AS TEXT)||').',
    NEW.location_id,NEW.product_id,'product',NEW.product_id
  FROM products p JOIN locations l ON l.id=NEW.location_id
  WHERE p.id=NEW.product_id AND p.low_stock_limit>0 AND NEW.quantity<=p.low_stock_limit
    AND NOT EXISTS (SELECT 1 FROM owner_notifications n WHERE n.type='low_stock' AND n.location_id=NEW.location_id AND n.product_id=NEW.product_id AND n.is_active=1);
END;

CREATE TRIGGER IF NOT EXISTS owner_notification_low_stock_update
AFTER UPDATE OF quantity ON inventory_balances
BEGIN
  UPDATE owner_notifications SET is_active=0,is_read=1,read_at=COALESCE(read_at,CURRENT_TIMESTAMP),resolved_at=CURRENT_TIMESTAMP
  WHERE type='low_stock' AND location_id=NEW.location_id AND product_id=NEW.product_id AND is_active=1
    AND NEW.quantity>(SELECT low_stock_limit FROM products WHERE id=NEW.product_id);
  INSERT OR IGNORE INTO owner_notifications(id,type,title,message,location_id,product_id,entity_type,entity_id)
  SELECT lower(hex(randomblob(16))),'low_stock','Low stock: '||p.name,
    'Only '||CAST(NEW.quantity AS TEXT)||' left at '||l.name||' (limit '||CAST(p.low_stock_limit AS TEXT)||').',
    NEW.location_id,NEW.product_id,'product',NEW.product_id
  FROM products p JOIN locations l ON l.id=NEW.location_id
  WHERE p.id=NEW.product_id AND p.low_stock_limit>0 AND NEW.quantity<=p.low_stock_limit
    AND NOT EXISTS (SELECT 1 FROM owner_notifications n WHERE n.type='low_stock' AND n.location_id=NEW.location_id AND n.product_id=NEW.product_id AND n.is_active=1);
END;

CREATE TRIGGER IF NOT EXISTS owner_notification_low_stock_limit_update
AFTER UPDATE OF low_stock_limit ON products
BEGIN
  UPDATE owner_notifications SET is_active=0,is_read=1,read_at=COALESCE(read_at,CURRENT_TIMESTAMP),resolved_at=CURRENT_TIMESTAMP
  WHERE type='low_stock' AND product_id=NEW.id AND is_active=1
    AND (NEW.low_stock_limit=0 OR NOT EXISTS (
      SELECT 1 FROM inventory_balances b WHERE b.product_id=NEW.id AND b.location_id=owner_notifications.location_id AND b.quantity<=NEW.low_stock_limit
    ));
  INSERT OR IGNORE INTO owner_notifications(id,type,title,message,location_id,product_id,entity_type,entity_id)
  SELECT lower(hex(randomblob(16))),'low_stock','Low stock: '||NEW.name,
    'Only '||CAST(b.quantity AS TEXT)||' left at '||l.name||' (limit '||CAST(NEW.low_stock_limit AS TEXT)||').',
    b.location_id,NEW.id,'product',NEW.id
  FROM inventory_balances b JOIN locations l ON l.id=b.location_id
  WHERE b.product_id=NEW.id AND NEW.low_stock_limit>0 AND b.quantity<=NEW.low_stock_limit
    AND NOT EXISTS (SELECT 1 FROM owner_notifications n WHERE n.type='low_stock' AND n.location_id=b.location_id AND n.product_id=NEW.id AND n.is_active=1);
END;

CREATE TRIGGER IF NOT EXISTS owner_notification_transfer_request_insert
AFTER INSERT ON transfers
WHEN NEW.status='requested'
BEGIN
  INSERT OR IGNORE INTO owner_notifications(id,type,title,message,location_id,entity_type,entity_id)
  SELECT lower(hex(randomblob(16))),'transfer_request','Stock transfer request',
    'Transfer '||NEW.transfer_number||' requested by '||COALESCE(u.display_name,'staff')||' from '||fl.name||' to '||tl.name||'.',
    NEW.to_location_id,'transfer',NEW.id
  FROM locations fl JOIN locations tl ON tl.id=NEW.to_location_id LEFT JOIN users u ON u.id=NEW.requested_by
  WHERE fl.id=NEW.from_location_id;
END;

CREATE TRIGGER IF NOT EXISTS owner_notification_transfer_resolved
AFTER UPDATE OF status ON transfers
WHEN NEW.status IN ('approved','rejected','cancelled','received')
BEGIN
  UPDATE owner_notifications SET is_active=0,is_read=1,read_at=COALESCE(read_at,CURRENT_TIMESTAMP),resolved_at=CURRENT_TIMESTAMP
  WHERE type='transfer_request' AND entity_type='transfer' AND entity_id=NEW.id AND is_active=1;
END;
