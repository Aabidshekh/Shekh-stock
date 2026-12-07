# Shekh Stock

Shekh Stock is an offline-first Windows desktop inventory application for mobile shops and retail inventory. Current development stays on `desktop-foundation`; keep `main` untouched until the desktop release is complete and explicitly approved.

## Release target and project rules

- Current release target: Windows desktop + local SQLite. No public server or cloud hosting is required for the single-PC workflow.
- Preserve the approved Dashboard layout, colours and navigation. Do not redesign working screens without explicit approval.
- Keep owner and staff permissions enforced in backend services, not only by hiding controls.
- Staff see only their assigned shop and never see purchase cost, inventory valuation or owner profit.
- Keep the normalized inventory core business-neutral. Mobile IMEI tracking is an optional product capability.
- Do not store product/customer photos in the business database.
- Keep all changes on `desktop-foundation`; do not merge into `main` without owner approval.

## Desktop architecture

- Electron shell with isolated preload bridge, `contextIsolation`, renderer sandboxing and navigation restrictions.
- SQLite database in the current Windows user's application-data folder, with WAL mode, foreign keys and sequential migrations through schema version **28**.
- Passwords use scrypt hashing; owner/staff sessions expire and repeated failed logins are temporarily locked.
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
- Manual and automatic SQLite backups, configurable destination/retention, integrity verification and safe restore.

The approved Dashboard design is retained. Windows desktop mode reads Dashboard KPIs, sales/profit trends, inventory and invoice history from normalized SQLite. Damage loss is reported separately from profit, and profit is not guessed when purchase-cost data is unverified.

## Latest verified build baseline

Last fully verified Windows product build before the 7 December code-hardening updates:

- GitHub Actions run **#870**, commit `03c493ec7c3c564ac8e6c55d4fe919521df610e8` (6 December 2026).
- **175/175 automated tests passed**, with 0 failures and 0 skips.
- Dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15990090264` (14-day retention).
- Browser smoke run #290 passed on the associated UI commit.
- Installer is unsigned because no code-signing certificate is configured.

On 7 December, a follow-up code review tightened trusted IPC to the exact local main frame and escaped dynamic identifiers inserted into legacy HTML templates. Regression tests were added. GitHub Actions run #882 on commit `8a902235a568d8d9c0c6ab9d62e1b12fc81475e0` has passed automated tests and dependency review; the Windows installer build is still running. Treat the complete hardening update as verified only after installer packaging succeeds. Check the [GitHub Actions history](https://github.com/Aabidshekh/Shekh-stock/actions) for the final result.

Automated CI and browser smoke tests do not replace real Windows PC acceptance.

## Remaining release gates

1. Finish and pass the current post-audit Windows CI run, including the new IPC and HTML-escaping regression tests.
2. Complete the remaining code review of transaction reconciliation, database migrations, import edge cases, backup/restore failure paths and security boundaries.
3. Install the current Windows installer on the owner's PC; verify first-run owner setup, offline launch, restart persistence and normal daily use.
4. Verify automatic backup to a second HDD/external drive, restore from that drive and recovery after primary-disk failure.
5. Test two-shop staff isolation with real separate logins.
6. Test the physical barcode scanner, direct label printing and both agreed label sizes.
7. Decide whether to configure a Windows code-signing certificate before public distribution.

Optional purchase/sales-history import from third-party software remains deferred until a real source export can be safely reconciled. A fresh desktop install does not need the old browser testing dataset. Do not use this development build as the only live-business record system until the Windows acceptance gates pass.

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
