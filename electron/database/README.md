# Shekh Stock SQLite foundation

The desktop app keeps its database under Electron's per-user application data directory as `shekh-stock.sqlite`. It is stored separately from the installation folder so normal application updates do not overwrite business data.

## Current schema

The current schema is version **32**. The initial schema creates locations, users, products, inventory balances, stock movements, IMEI devices, sales, sale items, transfers, transfer items, audit logs, and app settings.

Numbered migrations add:
- FIFO cost batches and immutable stock movement, audit, and completed-sale protections.
- SQLite persistence for the legacy app-state compatibility key.
- Customer return and damage audit tables.
- Transfer batch-cost tracking.
- Purchase idempotency keys and request fingerprints.
- Per-batch selling prices, preserved independently from the current product master price.
- Transfer batch-layer snapshots, preserving cost and selling price through partial dispatch/receipt.
- Normalized supplier master, supplier payments, purchase-return ledgers, stock-adjustment ledgers, and stock-out ledgers with legacy source IDs for idempotent import and immutable historical records.
- Customer directory with optional unique phone numbers (schema v14).
- External import run ledger with unique source/profile/mapping hashes to prevent duplicate imports (schema v15).
- IMEI transfer/stock-out history, replacement receipts, sale cost-confidence and immutable invoice snapshots (schemas v16–v20).
- Persistent owner notifications (schema v21).
- Good/damaged customer return condition and links from damaged return items to damage-register entries, preventing damaged goods from re-entering usable stock (schema v22).
- Unique Code 39 barcode on every stock batch, with lookup, owner relabeling, duplicate prevention across product/batch barcodes, and batch inventory overview (schema v23).
- GST-exclusive taxable revenue snapshots for sales and immutable invoice history (schema v24).
- Location-scoped normalized category catalog and product-location category scopes (schema v25).
- Stable supplier IDs linked to normalized purchases (schema v26).
- GST snapshots and cumulative paise allocation on supplier purchase returns, so returned tax credits reconcile to the original purchase line even across partial returns (schema v27).
- Normalized product icon, HSN code and GST-inclusive/exclusive selling-price type, plus an immutable per-sale-line flag recording whether the entered price included GST (schema v28).
- Persistent login throttling state, including failed-attempt counts and temporary lock expiry (schema v29).
- Sale request fingerprints used to detect duplicate or altered retries independently of the sale idempotency key (schema v30).
- One-time shop-device pairing codes and paired-device records with hashed credentials, last-seen timestamps and revocation metadata (schema v31).
- Persistent per-device LAN request IDs and SHA-256 request fingerprints, rejecting duplicate request IDs across host restarts (schema v32).

Quantities are stored as numeric values with application-level whole-unit validation for the current phone/accessory inventory workflows. Currency values are stored as integer minor units (paise) to avoid floating-point currency errors.

## Current data-path status

The installed desktop application uses the normalized SQLite database for owner/staff authentication, locations, products, location-scoped categories, purchases, sales, customer returns, supplier records/payments/purchase returns, stock out and adjustments, transfers, damage/replacement, inventory, dashboard summaries, reports, notifications, and backup/restore APIs.

The renderer still keeps a compatibility cache in the `app_kv` table for older screens and browser compatibility. Windows desktop mode has already moved the approved dashboard, invoice history, supplier directory/ledger, and several operational forms to normalized SQLite, and hides legacy transaction panels where the normalized workflow is active. This remains a staged source-of-truth cutover: each remaining compatibility screen must pass parity, permission, location-scope, and reconciliation tests before its legacy write path is removed.

External CSV/TSV/TXT/XLSX imports support products, suppliers, customers, locations and opening stock. The owner-only flow includes workbook sheet selection, in-app field mapping, sample templates, row-error CSV export, backup, preflight and transactional commit. Legacy transaction history has a separate read-only preview/staging/reconciliation path; it is not silently mixed into fresh-install data.

Do not use this development branch as the only source of live business records until the remaining source-of-truth cutover and real Windows acceptance checks are complete.

## Migration rules

- Never edit an already released migration. Add a new sequentially numbered migration.
- Apply each migration transactionally and update `schema_migrations` in the same transaction.
- Test both a clean database and an upgrade from every supported prior schema version.
- Preserve existing records; do not silently reset or overwrite app state.
- Make any legacy-data import repeatable and idempotent.
- Before switching the active data path, create a backup and reconcile counts, IMEIs, per-location quantities, batch costs, purchase totals, sales totals, and returns/damage/transfer history.
