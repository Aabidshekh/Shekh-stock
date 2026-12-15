# Shekh Stock

Shekh Stock is an offline-first Windows desktop inventory application for mobile shops and retail inventory. Current development stays on `desktop-foundation`; keep `main` untouched until the desktop release is complete and explicitly approved.

## Release target and project rules

- Current release target: Windows desktop + locally stored encrypted SQLite. No public server or cloud hosting is required for the single-PC workflow.
- Preserve the approved Dashboard layout, colours and navigation. Do not redesign working screens without explicit approval.
- Keep owner and staff permissions enforced in backend services, not only by hiding controls.
- Staff see only their assigned shop and never see purchase cost, inventory valuation or owner profit.
- Keep the normalized inventory core business-neutral. Mobile IMEI tracking is an optional product capability.
- Do not store product/customer photos in the business database.
- Keep all changes on `desktop-foundation`; do not merge into `main` without owner approval.

## Desktop architecture

- Electron shell with isolated preload bridge, `contextIsolation`, renderer sandboxing and navigation restrictions.
- Encrypted SQLite database in the current Windows user's application-data folder, using SQLCipher-compatible `chacha20` encryption, WAL mode, foreign keys and sequential migrations through schema version **32**.
- Database keys are protected with Windows `safeStorage`/DPAPI, with a separately stored recovery-code mechanism. Passwords use scrypt hashing; owner/staff sessions expire and repeated failed logins are temporarily locked.
- The renderer calls a narrow `window.shekhDesktop` API. The current preload bridge exposes **74 invoke methods**, each mapped to one trusted main-process IPC handler.
- Windows desktop mode uses normalized SQLite services as the source of truth for active business operations. The old `shekh-stock-v3` value is retained only as a compatibility/UI cache; never add legacy and normalized stock or financial totals together.
- Browser compatibility mode remains separate. Do not treat browser-mode legacy data as the installed Windows database.

## Integrated business modules

The Windows UI and backend currently include:

- Owner setup/login, staff accounts, assigned-shop access and temporary-password rotation.
- Shops and godowns, product/category/supplier masters, per-shop GSTIN and product tax metadata.
- Purchases and Stock In, batch-level purchase/selling prices, unique Code 39 batch barcodes and mobile IMEI capture.
- Multi-item sales, barcode-to-cart, FIFO or selected-batch pricing, GST/non-GST invoices, discount allocation and immutable invoice history/printing.
- Accessory FIFO/manual stock-out, exact-IMEI mobile stock-out, stock adjustments and movement history.
- Customer returns tied to original invoices, including good/damaged conditions and exact mobile IMEI matching.
- Damage records, owner-controlled replacement receipts and separate damage-loss reporting.
- Owner-approved shop/godown transfers, partial receipt, batch cost layers and IMEI-level mobile assignment.
- Supplier ledger, supplier payments and purchase returns with GST allocation.
- Location-scoped inventory overview, dashboard/report summaries, low-stock alerts and owner notifications.
- Guided CSV/TSV/TXT and XLSX import with worksheet selection, in-app field mapping, preview, duplicate handling, sample templates, row-error export and pre-import safety backup.
- Optional, owner-controlled legacy JSON migration with preview, staging, source preservation and reconciliation gates.
- Manual and automatic encrypted SQLite backups, configurable destination/retention, integrity verification, recovery checks and safe restore.

The approved Dashboard design is retained. Windows desktop mode reads Dashboard KPIs, sales/profit trends, inventory and invoice history from normalized SQLite. Damage loss is reported separately from profit, and profit is not guessed when purchase-cost data is unverified.

## Latest verified build baseline

Historical verified baseline (10 December 2026; not a verification of the newer commits currently on `desktop-foundation`):

- GitHub Actions run **#1038**, run ID `48618912810`, code commit `02209f3cda57ac15d467a08dbddf166725695b07` on `desktop-foundation` (10 December 2026); documentation-only commits follow.
- **207/207 automated tests passed**, with 0 failures.
- At that historical point, the encryption prototype suite passed **25/25 tests**. Since then, encrypted SQLite startup, Windows-protected key storage, recovery-code handling and encrypted backup/restore have been integrated into the desktop startup path. The newer production integration requires its own current-commit verification before release.
- Dependency advisory review completed successfully: **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact **Shekh-Stock-Windows-Installer** (artifact ID `16439728083`, 130,385,081 bytes; 14-day retention).
- Installer is unsigned because no code-signing certificate is configured. Electron Builder also reports that package author metadata is not set; this is a packaging warning, not a failed build.
- These CI results verify the automated suite and build on a GitHub Windows runner; they do not replace real-PC acceptance testing.

Automated CI and browser smoke tests do not replace real Windows PC acceptance. The remaining release gates are real-PC installation/first-run, offline restart persistence, second-drive backup and restore, two-shop staff isolation, and physical barcode scanner/label-printer verification. Keep development on `desktop-foundation`; do not merge into `main` without explicit owner approval.

## Browser demo — sample data only

- Serve the repository root over HTTP (for example, `python -m http.server 4173`) and open `http://localhost:4173/demo.html`.
- The demo starts the browser compatibility UI with sample products, stock, IMEIs and sales. It uses a dedicated `shekh-stock-demo-v1:` storage namespace and cannot read, overwrite or clear the normal browser app's storage keys.
- Use the visible **Reset demo** control to clear only demo data and reload the sample dataset.
- The demo does not connect to the installed Windows SQLite database, a shop server, physical barcode scanners or label printers. Do not enter real customer or shop data.
- A public demo URL has not yet been verified from the `desktop-foundation` branch. Keep `main` unchanged until the owner explicitly approves a release/deployment change.

## Three-shop shared database — production gate

- The default host workflow stores the central encrypted SQLite database on the host PC. Separate unpaired installations on three shop PCs would create separate databases, not one shared stock ledger.
- The branch now contains a private-LAN HTTPS host, shop-client pairing, device authentication, request replay protection and a restricted remote command path. This code is not yet cleared for live multi-shop deployment: authentication, shop-scope, simultaneous transaction, network-loss, backup and restore acceptance tests must pass first.
- Keep shop clients paired to one host; do not treat independently installed host databases as synchronized.
- The offline-write policy for shop clients is still awaiting the owner's decision; the safe default is to pause client-side stock changes while the host is unreachable rather than create conflicting local ledgers.

## Build on Windows

1. Install Node.js 22.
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

Dependency installation intentionally skips lifecycle scripts first. The project applies a compatibility patch to node-gyp's streaming extraction before rebuilding native SQLite dependencies against the installed Electron ABI. Use the commands above rather than an unqualified `npm install`.

The installer is written to the `release` folder. On first launch, create the owner account and use a strong password of at least 12 characters.

## Later phases — not current release scope

- Central server and secure private connectivity for remote shops.
- Android application using the same business rules and permissions.
- iPhone support after Windows and Android workflows are stable.
- Separate Repairing Workspace.
- Multi-Business Profiles for Mobile, Medical, Grocery, Clothing, Electronics and Other.

These features must not delay the current Mobile Shop Windows release.
