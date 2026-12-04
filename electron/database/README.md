# Shekh Stock SQLite foundation

The desktop app keeps its database under Electron's per-user application data directory as `shekh-stock.sqlite`. It is stored separately from the installation folder so normal application updates do not overwrite business data.

## Current schema

The current schema is version **15**. The initial schema creates locations, users, products, inventory balances, stock movements, IMEI devices, sales, sale items, transfers, transfer items, audit logs, and app settings.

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

Quantities are stored as numeric values with application-level whole-unit validation for the current phone/accessory inventory workflows. Currency values are stored as integer minor units (paise) to avoid floating-point currency errors.

## Current data-path status

The desktop shell, owner authentication, SQLite persistence bridge, and location/product/opening-stock creation are connected to SQLite.

The existing business screens still primarily use the legacy `shekh-stock-v3` JSON app-state record, persisted in the `app_kv` compatibility table. The normalized purchase, sale, return, damage, transfer, inventory overview, and sales-history services exist, but the current screens must not be treated as using those services until legacy data has been migrated/reconciled and each screen is connected.

External CSV/TSV/TXT imports currently support products, suppliers, customers, locations and opening stock. Each import is owner-only, preflighted, backed up and transactional; opening stock writes batches, balances, movements and IMEI device records. Excel and historical invoice imports are not yet supported.

Do not use this unfinished migration as the only source of live business records.

## Migration rules

- Never edit an already released migration. Add a new sequentially numbered migration.
- Apply each migration transactionally and update `schema_migrations` in the same transaction.
- Test both a clean database and an upgrade from every supported prior schema version.
- Preserve existing records; do not silently reset or overwrite app state.
- Make any legacy-data import repeatable and idempotent.
- Before switching the active data path, create a backup and reconcile counts, IMEIs, per-location quantities, batch costs, purchase totals, sales totals, and returns/damage/transfer history.
