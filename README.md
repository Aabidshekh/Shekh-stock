# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory application. The current development branch is `desktop-foundation`; keep `main` untouched until the desktop release is complete and explicitly approved.

## Desktop foundation

- Electron desktop shell with context isolation, sandboxing, navigation restrictions, and a restrictive content security policy.
- SQLite database stored in the current Windows user's application-data directory, using WAL mode and foreign-key enforcement.
- Database schema and migrations through version 23, including all prior ledgers plus unique batch barcodes, barcode lookup/assignment, and normalized batch inventory overview.
- Batch-specific selling prices, explicit current-product-price override, barcode-to-batch price selection, and cost/selling-price layer preservation through partial transfers (SQLite schema version 8).
- First-run owner account setup and owner-only sign-in. Passwords are hashed with scrypt, repeated failed sign-ins are temporarily locked, and sessions expire.
- Verified manual SQLite backup and restore plus automatic daily SQLite snapshots, 30-day default retention, owner-configurable destination/retention, and visible latest-backup status. An optional compatibility import accepts genuine Shekh Stock JSON backups; the developer's old browser testing data is not required for a fresh installation.
- Owner-controlled shop/godown and product master-data APIs; product creation with opening stock is committed atomically.
- Normalized transactional backend services for purchases, sales, IMEI-tracked mobiles, FIFO accessory costing, customer returns, damage write-offs, stock transfers, inventory overview, read-only sales history, and a permission-scoped SQLite dashboard summary API.
- Audit records and immutable completed-sale / stock-movement history.
- Existing inventory interface and approved dashboard theme are retained.

## Current integration status

The Electron/SQLite desktop foundation is in place. Owner sign-in, shop-scoped staff workspace, normalized inventory and transaction services, transfer approvals, notifications, backup controls, and read-only invoice history/printing are implemented.

The visible dashboard now refreshes from normalized SQLite summary and inventory APIs while preserving the approved layout and theme. Owner sign-in also hydrates the renderer's catalog, stock batches, batch barcodes, and IMEIs from SQLite so barcode and stock views can recover from a database restore. It displays location-scoped stock, sales/profit summaries, damage loss separately, top products, recent invoices, and date-range trends. The compatibility renderer still has legacy calculations and several legacy operational write paths; those must be retired only after each normalized workflow has passed data and permission reconciliation.

Normalized SQLite forms/services exist for purchases (including product-barcode and mobile-IMEI scanning), multi-item sales, returns, supplier payments/returns, damage, replacements, stock-out, adjustments, transfers, inventory overview, sales history, and dashboard summaries. Each new stock batch receives a unique Code 39 barcode. Some still coexist with legacy screens. Do not use this development build as the sole live-business record system until the remaining source-of-truth cutover and real Windows acceptance checks are complete.

Completed invoice history remains read-only. Owner/staff invoice details support printing saved invoice snapshots; the print window waits for document load before opening the print dialog.

Staff sign-in opens a dedicated shop workspace. Backend services enforce assigned-shop access, hide purchase cost/profit, and prevent unauthorized stock operations. Continue end-to-end UI/IPC role and location-scope auditing for all remaining workflows.

## External software data import

The owner toolbar now has an initial guided import flow for CSV/TSV/TXT exports (20 MB limit). It supports automatic field suggestions and validation profiles for products, suppliers, customers, shops/godowns, and opening stock. Before committing, the owner sees row counts, mapped fields, and validation errors, then chooses whether to stop on existing records or explicitly skip them.

The transactional importer currently writes product, supplier, customer, and location master records. Opening-stock import creates per-location purchase records, FIFO cost/selling-price batches, inventory balances, stock movements, product-location visibility, and mobile IMEI device records. Every commit creates and verifies a SQLite safety backup first. Import content and mapping hashes prevent the same import from adding records or stock twice. Customer directory and import-run history were added in schema migrations 14 and 15.

Excel workbook support, polished in-app mapping controls, downloadable error reports/templates, and reconciled historical purchase/sales import remain pending. The current guided flow uses native prompts for profile/required-column choices; it is functional groundwork, not the final import-center design.

## Verified build baseline

Latest verified Windows CI run: **#612**, commit `907a933156ad8a2fb59b38d8778cce234fd5f874` (6 December 2026):
- Automated tests: **127/127 passed**, 0 failures and 0 skips.
- Dependency advisory review: passed with **0 vulnerabilities**.
- Windows x64 NSIS installer: built and uploaded as artifact `15978792597` (14-day retention).
- Browser smoke test #234 passed, including normalized Stock In scanning and SQLite catalog hydration after restore.
- Installer is **unsigned** because no code-signing certificate is configured.

This verifies automated tests and CI packaging, not installation/runtime on the owner's Windows PC. Offline operation, first-run setup, persistence, backup/restore, second-drive recovery, and physical barcode scanner/printer behavior still require Windows acceptance testing.

## Work remaining before release

1. Finish normalized SQLite source-of-truth cutover for the remaining visible catalog, purchase/stock-in, sale, return, supplier, transfer, stock-out, adjustment, damage, and replacement workflows. Retire legacy writes only after each workflow has parity and reconciliation tests.
2. Reconcile imported catalog, location balances, batches/cost layers, IMEI identities, purchase/sales totals, and operational transaction counts before activating any migrated data. The old browser testing dataset is not required for a fresh installation.
3. Complete the external import center: Excel workbook support, polished field mapping, downloadable row-error reports/templates, and optional historical purchase/sales import with safe reconciliation.
4. Complete role/location authorization and end-to-end regression coverage for every visible owner/staff workflow.
5. Final Windows acceptance: first-run setup, offline launch, restart persistence, automatic backup destination/retention, restore from external/second drive, and physical barcode scanner/label-printer tests. These checks require a Windows PC and are the final installation-stage gate.
6. Update release documentation and create the final installer only after code-level gates pass.

## Approved future product expansion

These features are approved for planning but must not delay completion of the current Mobile Shop release:
- **Repairing Workspace:** separate dashboard/navigation with one-click switching from Stock Management; repair jobs, parts inventory, customers, technicians, payments, bills, and reports, sharing the core inventory/customer system.
- **Multi-Business Profiles:** activation-time selection for Mobile, Medical, Grocery, Clothing, Electronics, or Other. Use a business-neutral core plus optional industry modules and configurable settings. Examples include IMEI/repairing for mobile, batch/expiry for medical, weight/expiry for grocery, and size/colour for clothing.
- Plan the architecture now; implement these modules after the current Mobile Shop version is stable and tested.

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
