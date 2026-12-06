# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory application. The current development branch is `desktop-foundation`; keep `main` untouched until the desktop release is complete and explicitly approved.

## Desktop foundation

- Electron desktop shell with context isolation, sandboxing, navigation restrictions, and a restrictive content security policy.
- SQLite database stored in the current Windows user's application-data directory, using WAL mode and foreign-key enforcement.
- Database schema and migrations through version 22, including a customer directory, idempotent external-import run ledger, IMEI transfers and stock-out, replacement receipts, good/damaged customer-return tracking, persistent owner notifications, sale cost-confidence tracking, and immutable invoice snapshots.
- Batch-specific selling prices, explicit current-product-price override, barcode-to-batch price selection, and cost/selling-price layer preservation through partial transfers (SQLite schema version 8).
- First-run owner account setup and owner-only sign-in. Passwords are hashed with scrypt, repeated failed sign-ins are temporarily locked, and sessions expire.
- Verified manual SQLite backup and restore plus automatic daily SQLite snapshots, 30-day default retention, owner-configurable destination/retention, and visible latest-backup status. An optional compatibility import accepts genuine Shekh Stock JSON backups; the developer's old browser testing data is not required for a fresh installation.
- Owner-controlled shop/godown and product master-data APIs; product creation with opening stock is committed atomically.
- Normalized transactional backend services for purchases, sales, IMEI-tracked mobiles, FIFO accessory costing, customer returns, damage write-offs, stock transfers, inventory overview, read-only sales history, and a permission-scoped SQLite dashboard summary API.
- Audit records and immutable completed-sale / stock-movement history.
- Existing inventory interface and approved dashboard theme are retained.

## Current integration status

The desktop shell, owner sign-in, SQLite persistence bridge, location creation, and product/opening-stock creation are connected.

The existing business screens and visible dashboard still primarily use the legacy application-state JSON record stored in SQLite's compatibility key. A normalized dashboard summary API is now available to the trusted desktop renderer, including daily sales, top products, recent invoices and location-scoped inventory; it deliberately is not activated in the visible dashboard until operational screen cutover is reconciled. The normalized purchase, sale, return, damage, transfer, inventory, and sales-history services exist, but must not be treated as the live source of truth until the corresponding screens are connected and tested. A fresh desktop installation does not need the old browser testing dataset.

Staff sign-in now opens a dedicated shop workspace. Backend services enforce assigned-shop sales, inventory/device scope, read-only sales history, and no purchase-cost disclosure. Continue expanding end-to-end permission regression coverage before broad live deployment.

The normalized transfer service supports accessory quantity and IMEI-level mobile dispatch/partial receipt. Staff mobile requests are quantity-only; owners assign exact IMEIs before approval and dispatch. Owners can approve or reject requests, and owner-created transfers are approved immediately. Decisions are audited. Persistent SQLite owner notifications cover low stock and staff transfer requests. Physical Windows workflow verification remains pending.

## External software data import

The owner toolbar now has an initial guided import flow for CSV/TSV/TXT exports (20 MB limit). It supports automatic field suggestions and validation profiles for products, suppliers, customers, shops/godowns, and opening stock. Before committing, the owner sees row counts, mapped fields, and validation errors, then chooses whether to stop on existing records or explicitly skip them.

The transactional importer currently writes product, supplier, customer, and location master records. Opening-stock import creates per-location purchase records, FIFO cost/selling-price batches, inventory balances, stock movements, product-location visibility, and mobile IMEI device records. Every commit creates and verifies a SQLite safety backup first. Import content and mapping hashes prevent the same import from adding records or stock twice. Customer directory and import-run history were added in schema migrations 14 and 15.

Excel workbook support, polished in-app mapping controls, downloadable error reports/templates, and reconciled historical purchase/sales import remain pending. The current guided flow uses native prompts for profile/required-column choices; it is functional groundwork, not the final import-center design.

## Verified build baseline

The latest verified Windows CI run is **#585**, commit `3e7631c8ec14c5b2de08953b2b4039255eef1694` (6 December 2026):
- Automated tests: **123/123 passed**, with 0 failures and 0 skips.
- Dependency security review: **passed**.
- Windows x64 NSIS installer: built successfully and uploaded as artifact `15975689430` (14-day retention).
- Browser smoke test for the staff workspace and recent UI changes also passed in the preceding UI workflow.
- The installer is **unsigned** because no code-signing certificate is configured.

The run includes owner-only configurable automatic backup destination/retention, latest verified backup status, staff GST customer-state handling, owner/staff read-only invoice printing, accurate product type labels, schema v22 good/damaged customer returns, returned-condition visibility in invoice details, and correct profit cost-credit handling for damaged returns. Browser smoke test also passed. This confirms CI tests and packaging, not installation/runtime on the owner's Windows PC. First-run setup, offline operation, persistence, backup/restore, and hardware workflows still require real-PC verification before live business use.

## Work remaining before release

1. Finish the external import center: add Excel workbooks, a polished mapping editor, row-error downloads/templates, richer duplicate resolution, and optional historical purchases/sales only when source records can be reconciled. The CSV/TSV/TXT importer already supports product, supplier, customer, location and opening-stock writes with backup, transaction rollback and replay protection. The old browser testing data is not a required migration source.
2. Connect purchase and stock-in screens to SQLite transactions, including supplier/reference details, per-product GST, IMEI validation, and idempotent submission.
3. Connect sales and barcode scan/cart flow to SQLite transactions. Preserve invoice immutability, discounts, GST, FIFO costing, manual batch selection, IMEI capture, and duplicate-submit protection.
4. Connect customer returns, supplier/purchase returns, damage, replacement, stock adjustment, and stock-out workflows. Keep damage loss separately reported and never rewrite completed invoices.
5. Complete transfer workflow parity: staff requests now wait for owner approval, owners can approve/reject, dispatch requires approval, and partial receipts are recorded. Add owner notifications and verify the full workflow on Windows.
6. Complete owner/staff account management and enforce shop-level authorization in both UI and backend. Keep purchase costs owner-only.
7. Connect location-scoped inventory overview, low-stock alerts, stock valuation, profit, sales reports, and dashboard date filters to normalized SQLite data. Keep the approved dashboard design unchanged.
8. Complete barcode generation, scan-to-cart behavior, label-size options, and direct printer integration; verify with actual supported printers.
9. Complete database backup/restore, external import recovery, corruption handling, and an owner-visible backup status.
10. Add/expand automated integration tests, resolve dependency audit findings, install the Windows artifact on a real Windows PC, and run first-launch, backup/restore, offline, and data-persistence smoke tests.

## Build on Windows

1. Install Node.js 22 LTS.
2. Clone or download the `desktop-foundation` branch.
3. Open a terminal in the project folder.
4. Run:

```powershell
npm install --ignore-scripts
npm start
```

To create the installer:

```powershell
npm run dist:win
```

Dependency installation intentionally skips lifecycle scripts first. The project applies a compatibility patch to node-gyp's streaming extraction before rebuilding native SQLite dependencies against the installed Electron ABI. Use the commands above rather than running an unqualified `npm install`.

The committed `package-lock.json` pins the tested dependency tree. Windows CI uses `npm ci`, reports npm advisories, and blocks installer builds while any dependency vulnerability remains.

Legacy batches created before batch-level selling prices were recorded are initialized from the current product selling price; their historical old/new price cannot be reconstructed retroactively. New purchase batches preserve their selling price independently.

The installer is written to the `release` folder. On first launch, create the owner account and use a strong password of at least 12 characters.

## Automated build

GitHub Actions runs `npm test` and builds the Windows x64 NSIS installer on relevant pushes to `desktop-foundation`. The installer is uploaded as the `Shekh-Stock-Windows-Installer` workflow artifact.

## Data safety and rollout

The SQLite database is stored separately from the installation folder in Electron's per-user application-data directory. Keep additional backups outside the PC to protect against hardware loss. Do not use this unfinished software for live business records until all business screens, external data import, backup/restore, permissions, and real Windows smoke tests are complete.

Central-server connectivity, remote multi-shop synchronization, and the Android app are later phases; the current priority is a reliable offline Windows desktop application.


### Schema v19 — IMEI stock-out
Normalized stock-out now supports mobile phones by selecting the exact IMEI for each unit. It records an immutable device/IMEI snapshot and purchase-cost layer, reduces the location balance and batch quantity, and excludes removed devices from sale, damage, transfer, and available-device selection. Accessory stock-out retains FIFO or manually selected batch removal.
