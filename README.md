# Shekh Stock

## Current development checkpoint — 25 December 2026

- Active branch: `desktop-foundation`; current development schema: **v42**. Keep `main` untouched.
- Latest Windows CI: #1902 / run `51788000285` on `b82ad125dc88236acf5506f42da0827ad233c93d` — SUCCESS, 18/18 primary steps; 437/437 app tests, 1/1 signed licence fixture, 29/29 encrypted-storage checks, zero known dependency vulnerabilities and all installer/recovery/native SQLite/DPAPI gates passed.
- Browser smoke #452 / run `51788000229` passed. Dashboard and Sale layouts remain unchanged.
- Customer Accounts is separate from Supplier Accounts and now includes invoice-level FIFO receipt allocation, statement allocation references, return-credit handling, due ageing, customer edit/archive/restore and archived-customer statements.
- Product Details includes supplier/batch history with purchase references/dates, quantities and Owner-only purchase rate. Supplier lineage is retained across transfers, customer returns, damage and replacements where source data exists; legacy unknown data is never guessed.
- Software-side pending work is complete and CI-verified. Next is Owner PC acceptance W01–W12 on actual Windows PCs, LAN, backup drive, scanner and printer. Android, Repairing Workspace, iPhone and multi-business remain future phases after PC testing.
- The installer is an unsigned Owner test artifact, not a signed commercial release. Repository privacy, Authenticode signing and production licensing/pricing remain separate Owner decisions.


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
- Encrypted SQLite database in the current Windows user's application-data folder, using SQLCipher-compatible `chacha20` encryption, WAL mode, foreign keys and sequential migrations through schema version **40**.
- Database keys are protected with Windows `safeStorage`/DPAPI, with a separately stored recovery-code mechanism. Passwords use scrypt hashing; owner/staff sessions expire and repeated failed logins are temporarily locked.
- The renderer calls a narrow `window.shekhDesktop` API. The current preload/main IPC surface has been reviewed across **85 invoke channels**, with trusted-handler checks covered by automated regressions. This is a source-audit count, not a claim of a separate security certification.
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

## Historical Windows build and code-side test baseline (schema v38; superseded for current development by the checkpoint above)

Latest successful Windows GitHub Actions run **#1789**, run ID `50786160245`, verified commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` on `desktop-foundation` (21 December 2026). This includes the Windows installer resource fix from `aef23cc35e1c962605a95aca002e8a3adc7eaa62` and its regression test.

- Main application suite: **410/410 tests passed**.
- Signed offline licence fixture round-trip: **1/1 passed**.
- Isolated encrypted-storage suite: **29/29 passed**.
- Dependency advisory audit: **0 known vulnerabilities**.
- Windows workflow: **22/22 steps succeeded**.
- Schema **v38** migration and encrypted-migration fixture checks passed.
- Previous-version/current installer build, upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage checks passed.
- The explicit electron-builder allowlist now includes `renderer/**/*`; a regression test checks local scripts and links referenced by packaged HTML against the allowlist.
- Latest Windows build: CI #1791 / run `50877055163` SUCCESS (22/22 steps). The Windows installer artifact is ID `17471083888`, expires 4 January 2027. This is a test build for Owner PC acceptance, unsigned and not a commercial release. The tested application/package baseline is unchanged from CI #1789.

The documentation branch may contain later documentation-only commits; those do not change the tested application/package commit. Verify the live branch and latest relevant CI before relying on this baseline. These automated results do not replace physical acceptance on the intended Windows PC(s).

Release/owner records:
- [Windows 1.0.0 Test Release Notes](docs/RELEASE-NOTES-1.0.0.md)
- [Master Project Roadmap](docs/MASTER-PROJECT-ROADMAP.md)
- [Current Audit Register](docs/CURRENT-AUDIT-REGISTER.md)
- [Owner Windows Acceptance W01–W12](docs/OWNER-WINDOWS-ACCEPTANCE.md)
- [Owner Backup & Recovery Guide](docs/OWNER-BACKUP-RECOVERY.md)
- [Release Signing Gate](docs/RELEASE-SIGNING.md)
- [Owner Release Decisions](docs/OWNER-RELEASE-DECISIONS.md)
- [Offline Licence Integration Readiness](docs/LICENCE-INTEGRATION-READINESS.md)

## Browser demo — sample data only

- Serve the repository root over HTTP (for example, `python -m http.server 4173`) and open `http://localhost:4173/demo.html`.
- The demo starts the browser compatibility UI with sample products, stock, IMEIs and sales. It uses a dedicated `shekh-stock-demo-v1:` storage namespace and cannot read, overwrite or clear the normal browser app's storage keys.
- Use the visible **Reset demo** control to clear only demo data and reload the sample dataset.
- The demo does not connect to the installed Windows SQLite database, a shop server, physical barcode scanners or label printers. Do not enter real customer or shop data.
- A public demo URL has not yet been verified from the `desktop-foundation` branch. Keep `main` unchanged until the owner explicitly approves a release/deployment change.

## Three-shop shared database — physical acceptance gate

- The default host workflow stores the central encrypted SQLite database on the host PC. Separate unpaired installations on three shop PCs would create separate databases, not one shared stock ledger.
- The branch contains a private-LAN HTTPS host, shop-client pairing, device authentication, request replay protection and a restricted remote command path. Source-level shop-scope and LAN authorization regressions, including Shop A/Shop B isolation, spoof rejection, idempotent retry and no-write-on-rejection, passed the recorded Windows CI runs.
- This is not physical multi-shop acceptance. Real two-PC LAN, concurrent shop workflow, host/network interruption, backup/restore and recovery still require Owner W10 testing before live deployment.
- Keep shop clients paired to one host; do not treat independently installed host databases as synchronized.
- When the host is unreachable, the safe default is to pause client-side stock changes rather than create conflicting local ledgers.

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

- Optional future cloud/remote connectivity beyond the current private-LAN host/client design, only if separately approved.
- Android application using the same business rules and permissions.
- iPhone support after Windows and Android workflows are stable.
- Separate Repairing Workspace.
- Multi-Business Profiles for Mobile, Medical, Grocery, Clothing, Electronics and Other.

These features must not delay the current Mobile Shop Windows release.


## Statement allocation-reference polish — 25 December 2026 (IMPLEMENTED, VERIFICATION PENDING)
- After the v40 invoice-allocation milestone passed CI #1878, a focused follow-up adds invoice/account allocation references to each applicable customer credit row returned by the statement service.
- Customer statement UI and CSV export now display the linked invoice/reference, applied amount and location, so a receipt allocated FIFO across multiple invoices can be reconciled from the statement.
- Added service, UI-contract and CSV regression assertions. Code/test commits: `593c6197b57c317dafe529e11b16b1ccc6e7b70e`, `964e2f251b18f861bdf9aaed0c86e17eed7724f2`, `db0520689bd766ef4109fc4e344e05f737490f5a`, `7790b728bf4b289bdd60b7fc9b847c7f09f33124`, `0cecd98679241e1fe135872886605692563387e0`, `0e8fd3ded181de6693f5fa001267502230fb1e7c`.
- GitHub Actions has not reported a workflow run or commit status for these commits through the connected integration. These changes are NOT CI-VERIFIED and must not be called complete for release until the focused tests and full Windows CI pass.
- Next: obtain a workflow run for the current work commit and inspect test/build results; fix any failures. Then continue the final software-only core audit. Preserve Dashboard, Sale, `main`, customer/supplier ledger separation and physical W01–W12 pending status.
