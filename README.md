# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory application. The current development branch is `desktop-foundation`; keep `main` untouched until the desktop release is complete and explicitly approved.

## Desktop foundation

- Electron desktop shell with context isolation, sandboxing, navigation restrictions, and a restrictive content security policy.
- SQLite database stored in the current Windows user's application-data directory, using WAL mode and foreign-key enforcement.
- Database schema and migrations through version 13.
- Batch-specific selling prices, explicit current-product-price override, barcode-to-batch price selection, and cost/selling-price layer preservation through partial transfers (SQLite schema version 8).
- First-run owner account setup and owner-only sign-in. Passwords are hashed with scrypt, repeated failed sign-ins are temporarily locked, and sessions expire.
- Manual SQLite backup and restore, plus an optional compatibility import for genuine Shekh Stock JSON backups. The developer's old browser testing data is not required for a fresh installation.
- Owner-controlled shop/godown and product master-data APIs; product creation with opening stock is committed atomically.
- Normalized transactional backend services for purchases, sales, IMEI-tracked mobiles, FIFO accessory costing, customer returns, damage write-offs, stock transfers, inventory overview, and read-only sales history.
- Audit records and immutable completed-sale / stock-movement history.
- Existing inventory interface and approved dashboard theme are retained.

## Current integration status

The desktop shell, owner sign-in, SQLite persistence bridge, location creation, and product/opening-stock creation are connected.

The existing business screens still primarily use the legacy application-state JSON record stored in SQLite's compatibility key. The normalized purchase, sale, return, damage, transfer, inventory, and sales-history services exist, but must not be treated as the live source of truth until the corresponding screens are connected and tested. A fresh desktop installation does not need the old browser testing dataset.

Staff sign-in remains disabled intentionally. It must stay disabled until shop-specific permissions are enforced in every screen and backend operation. Staff must only see their assigned shop and must never see purchase cost or other shops' stock.

Mobile transfers remain disabled in the normalized transfer service until an IMEI-level dispatch/receive workflow is implemented.

## External software data import\n\nA first import foundation is now present on `desktop-foundation`: owner-authenticated CSV/TSV/TXT file selection, quoted-cell parsing, delimiter detection, column-mapping preflight, duplicate-key checks, and row-level diagnostics. This stage is preview-only and does not write business data. Excel workbook support, mapping profiles, normalized writes, backup/rollback, import reports, and the guided UI remain pending. The goal is to let a shop switch from another inventory program without manually re-entering all exportable records.\n\n## Verified build baseline

The latest verified Windows CI baseline is commit `fa018e29d2d28c77be50cfb3c5c9e56058d71a2f`:
- Automated tests: **62 passed, 0 failed**.
- npm audit: **0 vulnerabilities**; CI blocks builds if any vulnerability is reported.
- Windows x64 NSIS installer: built successfully and uploaded as a workflow artifact.
- Browser regression checks cover accessory stock, mobile IMEI intake, barcode generation and sales barcode auto-add to the invoice cart, both label sizes, dashboard calendar-week/month/year totals, manual DD-MM-YY date lookup, and purchase valuation from actual remaining batch costs.

This confirms CI compilation and packaging, not a real user-machine installation or runtime smoke test. Subsequent legacy IMEI preflight fixes and regression tests have been committed after that verified baseline and still require a new CI run. Installing on the owner's Windows PC, first-run setup, offline operation, and restore testing are still required before live business use.

## Work remaining before release

1. Finish the guided external import center for other shop-management software: product/category/supplier/customer masters, shop/godown locations, opening stock, IMEIs, batches and cost layers. Map columns, preview counts/totals, validate references, make a verified backup, and provide safe duplicate handling and rollback. Historical purchases/sales should import only when source records can be reconciled. The old browser testing data is not a required migration source.
2. Connect purchase and stock-in screens to SQLite transactions, including supplier/reference details, per-product GST, IMEI validation, and idempotent submission.
3. Connect sales and barcode scan/cart flow to SQLite transactions. Preserve invoice immutability, discounts, GST, FIFO costing, manual batch selection, IMEI capture, and duplicate-submit protection.
4. Connect customer returns, supplier/purchase returns, damage, replacement, stock adjustment, and stock-out workflows. Keep damage loss separately reported and never rewrite completed invoices.
5. Connect accessory transfers with dispatch/receive status and dated audit history. Implement mobile transfers by IMEI before enabling them.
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
