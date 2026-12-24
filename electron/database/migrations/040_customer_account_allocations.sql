-- Auditable links between customer-account credits and the debits they settle.
CREATE TABLE IF NOT EXISTS customer_account_allocations (
  id TEXT PRIMARY KEY,
  credit_entry_id TEXT NOT NULL REFERENCES customer_account_entries(id),
  debit_entry_id TEXT NOT NULL REFERENCES customer_account_entries(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  allocation_type TEXT NOT NULL CHECK (allocation_type IN ('receipt','sale_return')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (credit_entry_id <> debit_entry_id),
  UNIQUE (credit_entry_id, debit_entry_id)
);
CREATE INDEX IF NOT EXISTS idx_customer_allocations_credit ON customer_account_allocations(credit_entry_id);
CREATE INDEX IF NOT EXISTS idx_customer_allocations_debit ON customer_account_allocations(debit_entry_id);
