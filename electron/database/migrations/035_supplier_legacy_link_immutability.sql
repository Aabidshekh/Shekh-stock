-- Preserve financial history while allowing one-time association of imported
-- name-only rows to their stable supplier master record.
DROP TRIGGER IF EXISTS immutable_supplier_payments_update;
CREATE TRIGGER immutable_supplier_payments_update
BEFORE UPDATE ON supplier_payments
WHEN NOT (
  OLD.supplier_id IS NULL AND NEW.supplier_id IS NOT NULL
  AND OLD.id IS NEW.id
  AND OLD.supplier_name_snapshot IS NEW.supplier_name_snapshot
  AND OLD.amount_minor IS NEW.amount_minor
  AND OLD.payment_mode IS NEW.payment_mode
  AND OLD.reference IS NEW.reference
  AND OLD.note IS NEW.note
  AND OLD.created_by IS NEW.created_by
  AND OLD.legacy_source_id IS NEW.legacy_source_id
  AND OLD.created_at IS NEW.created_at
)
BEGIN
  SELECT RAISE(ABORT, 'Supplier payment history is immutable');
END;

DROP TRIGGER IF EXISTS immutable_purchase_returns_update;
CREATE TRIGGER immutable_purchase_returns_update
BEFORE UPDATE ON purchase_returns
WHEN NOT (
  OLD.supplier_id IS NULL AND NEW.supplier_id IS NOT NULL
  AND OLD.id IS NEW.id
  AND OLD.return_number IS NEW.return_number
  AND OLD.purchase_id IS NEW.purchase_id
  AND OLD.supplier_name_snapshot IS NEW.supplier_name_snapshot
  AND OLD.location_id IS NEW.location_id
  AND OLD.reason IS NEW.reason
  AND OLD.reference IS NEW.reference
  AND OLD.created_by IS NEW.created_by
  AND OLD.legacy_source_id IS NEW.legacy_source_id
  AND OLD.created_at IS NEW.created_at
)
BEGIN
  SELECT RAISE(ABORT, 'Purchase return history is immutable');
END;
