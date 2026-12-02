# Shekh Stock — implementation roadmap

## Guiding rules
- Preserve the approved dashboard theme, layout, and existing inventory workflows.
- Current browser LocalStorage records are test data, not production data.
- Keep validated import/restore with preview and backup before import.
- Enforce permissions and stock ownership in the backend, not only by hiding UI.
- Never allow two shops to silently overwrite each other's stock changes.

## Phase 1 — Windows desktop foundation
- [x] Electron desktop shell.
- [x] Windows NSIS installer configuration and GitHub Actions build workflow.
- [x] Per-user app data directory and initial SQLite database bootstrap.
- [x] Versioned schema migrations (currently schema version 5).
- [x] SQLite-backed persistence for the existing app's LocalStorage-compatible state.
- [x] Owner-authenticated manual database backup and automatic pre-import safety backup.
- [ ] Run a real Windows build and smoke test; not yet verified.

## Phase 2 — Data and security foundation
- [x] First-owner setup, owner sign-in, scrypt password hashing, expiring in-memory sessions, and temporary lockout after repeated failed sign-ins.
- [x] Owner-only sign-in gate in the desktop interface. Staff sign-in is deliberately blocked until every screen and operation is permission-aware.
- [x] Legacy JSON backup selection, validation preview, duplicate-IMEI check, and import into the existing app-state key after a database safety backup.
- [x] Initial normalized SQLite schema for locations, users, products, stock balances/movements, IMEI devices, sales, transfers, batches, purchases, and audit logs.
- [ ] Convert every existing business workflow from the single JSON app-state record to normalized transactional tables.
- [ ] Finish staff administration and enforce shop-specific permissions across all existing screens and operations.
- [ ] Keep purchase cost and profit information owner-only in all staff-facing views.

## Phase 3 — Inventory correctness
- [x] Transactional stock movement and transfer services, with strict receipt-item validation and FIFO batch-cost preservation for accessory transfers.
- [x] Manual opening/adjustment quantities for accessories create or consume matching cost batches; mobile stock requires IMEI-based purchase intake.
- [x] Owner-only purchase receipt with batches and per-batch purchase cost.
- [x] Transactional sale service with FIFO costing, GST calculations, and completed-invoice immutability.
- [x] Mandatory unique IMEI capture for mobile purchases and IMEI-matched mobile sales.
- [x] IMEI-verified customer return records without editing the original completed sale.
- [x] Separate damage write-offs and cost records, not mixed into sale profit.
- [x] Expose inventory overview and read-only sales-history query APIs.
- [x] Add owner-only shop/godown and product master-data APIs; staff product views omit purchase cost.
- [x] Unique IMEI database constraint, duplicate-sale idempotency field, and append-only stock/audit history rules.
- [x] Database-level read-only protection for completed normalized sales.
- [ ] Connect existing sale, purchase, return, damage, replacement, batch/FIFO, and manual adjustment screens to these services.
- [ ] Add end-to-end tests for complete transfer lifecycle, concurrent sales, returns, damage, and profit calculations.

## Phase 4 — Multi-shop server
- [ ] Add a central API and database for all shops and the godown.
- [ ] Add secure private connectivity for remote shops.
- [ ] Keep each shop's stock separate until a transfer is received.
- [ ] Add owner notifications, transfer tracking, and audit logs.

## Phase 5 — Android interface
- [ ] Provide a simplified mobile interface for quick sale, barcode scan, stock lookup, and transfer requests.
- [ ] Connect it to the same central API and permissions model.

## Phase 6 — Testing and release
- [x] Add automated unit tests for owner authentication, sign-in lockout, owner-only stock adjustments and master-data controls, shop-scoped staff visibility, transfer lifecycle/partial receipt, purchase/FIFO sale costing, IMEI purchase/sale/return, separate damage accounting, IMEI uniqueness, immutable audit/sale records, database migrations/persistence, and legacy backup validation.
- [ ] Confirm the GitHub Actions test and Windows installer build results.
- [ ] Test install, first-owner setup, offline launch, backup/restore, and Windows printing on a real Windows machine.
- [ ] Release only after all tests pass.

## Current implementation status
The `desktop-foundation` branch now contains a Windows Electron shell, SQLite persistence for the existing app-state key, first-owner sign-in, backup/import helpers, normalized inventory/commerce service APIs (purchase, sale, FIFO costing, IMEI returns, damage), and automated tests. The existing business screens still use the compatibility app-state record; the normalized service APIs are not yet wired into the screens. Staff sign-in is intentionally disabled. A Windows installer build and runtime smoke test have not yet been confirmed.
