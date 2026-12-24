-- Dedicated customer receivables ledger. Customer accounts never share supplier ledger tables.
ALTER TABLE sales ADD COLUMN customer_id TEXT REFERENCES customers(id);

CREATE TABLE IF NOT EXISTS customer_account_entries (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  location_id TEXT REFERENCES locations(id),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('udhaar','receipt','opening_balance','sale','sale_return','refund','adjustment')),
  direction TEXT NOT NULL CHECK (direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  entry_date TEXT NOT NULL,
  due_date TEXT,
  payment_mode TEXT,
  reference TEXT,
  note TEXT,
  source_type TEXT,
  source_id TEXT,
  idempotency_key TEXT UNIQUE,
  request_fingerprint TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (due_date IS NULL OR due_date >= entry_date),
  CHECK (payment_mode IS NULL OR payment_mode IN ('Cash','UPI','Card','Bank Transfer','Cheque','Other'))
);
CREATE INDEX IF NOT EXISTS idx_customer_account_customer_date ON customer_account_entries(customer_id,entry_date,created_at,id);
CREATE INDEX IF NOT EXISTS idx_customer_account_location_date ON customer_account_entries(location_id,entry_date);
CREATE INDEX IF NOT EXISTS idx_customer_account_due ON customer_account_entries(due_date) WHERE direction='debit' AND due_date IS NOT NULL;
