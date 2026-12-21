> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative application baseline is schema v38, application SHA `de03ab9369067de2f4fa70c5220b932b7c230aae`, Windows CI #1785 / run `50756039274` SUCCESS (22/22 steps; 408/408 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

> **Current-status notice — 18 December 2026**
> This file contains historical snapshots below that have not all been rewritten. Some dates, schema numbers, test counts, driver names, and security conclusions in those older sections are superseded. For the authoritative current implementation and release gates, read `docs/DEEP-AUDIT-RESULTS.md`, `docs/RELEASE-STATUS-RECONCILIATION.md`, and `docs/OWNER-WINDOWS-ACCEPTANCE.md`.
>
> Current verified baseline recorded for this branch: schema version 32; production encrypted SQLite with ChaCha20 via `better-sqlite3-multiple-ciphers`; Windows DPAPI-backed async safeStorage key protection and owner recovery-code path; encrypted backup/restore integration; central LAN host/client transport implemented but disabled by default and awaiting physical multi-PC acceptance; 335/335 app tests and 29/29 isolated encryption tests passed in Windows CI run #1578 on app commit `af6cf42544a53bf9ba66a970d4a24437309f4271`. The latest verification updates are workflow-only commits `170c12e76e7528d6766726db1f01154a05cb0abb` and `10b0e190c4cd08fd38813ad8e31bcebe6ccc6114`; they upgrade GitHub Actions to Node 24-compatible major versions while keeping the application build runtime on Node 22. Browser smoke #392 passed every step on the Node 24-compatible action majors without action-runtime/deprecation warnings. Windows build #1579 passed the full application test step and is continuing through installer, upgrade, encrypted SQLite and DPAPI smoke checks.
>
> Important: Windows CI is not real-PC acceptance. Installer signing, actual second-disk backup/restore, replacement-profile recovery, physical LAN, scanner/printer and owner GST/accounting checks remain release gates. Dashboard design remains frozen.
>
> The remainder of this document is retained as a historical architecture snapshot; do not use its dated verification figures or superseded implementation statements as the current release status.

---

# Shekh Stock — code and data-flow map

Last reviewed: 7 December 2026  
Branch: `desktop-foundation`  
Latest application commit: `b54ff3936b6db0f9d020466760d6eeb241770e26` (guided step headers); documentation audit commits follow. Latest verified browser-tested app commit: `f2ce7b52`.
Database schema: **28**
Latest verified Windows product-code build: run #932, commit `b54ff393` (183/183 tests; 0 dependency vulnerabilities); installer artifact `16091992209` uploaded. Latest successful browser smoke: run #317, commit `f2ce7b52` (23 sections navigated, 12 page screenshots captured, no browser runtime errors). A further small step-header addition is undergoing its own browser visual check.

## 1. Runtime architecture

```text
index.html (renderer / UI)
  -> window.shekhDesktop (explicit API)
  -> electron/preload.cjs (contextBridge)
  -> electron/main.cjs (trusted IPC + lifecycle)
  -> security / commerce / inventory / import / backup services
  -> electron/database/database.cjs
  -> better-sqlite3
  -> userData/shekh-stock.sqlite
```

The renderer has no direct Node.js or SQLite access. Electron windows use `nodeIntegration: false`, `contextIsolation: true` and `sandbox: true`. Main-process IPC validates both the exact local `index.html` URL and that the sender is the WebContents main frame. Navigation outside the local application is blocked.

The HTML currently contains inline scripts/styles, so its CSP still permits `unsafe-inline` for scripts and styles. This is a known hardening limitation; a stricter nonce/hash or external-script refactor is a separate security task, not something to claim as already complete.

## 2. File ownership map

| Path | Responsibility |
|---|---|
| `index.html` | Existing UI, CSS, renderer state, browser compatibility workflows, normalized SQLite forms, barcode UI, Dashboard and reports |
| `electron/main.cjs` | Electron lifecycle, SQLite startup/shutdown, trusted IPC authorization boundary, service wiring and automatic backup schedule |
| `electron/preload.cjs` | Explicit frozen API exposed as `window.shekhDesktop` |
| `electron/database/database.cjs` | SQLite file location, WAL/foreign-key settings, sequential migrations, schema version |
| `electron/database/schema.sql` | Initial relational schema |
| `electron/database/migrations/*.sql` | Incremental schema upgrades through v28 |
| `electron/security/auth.cjs` | Owner/staff accounts, scrypt password hashes, login lockout, sessions, shop assignment and deactivation |
| `electron/commerce/service.cjs` | Locations, products, purchase receipt, sales, invoice snapshots, returns, damage/replacement, inventory, Dashboard/profit summaries |
| `electron/inventory/service.cjs` | Stock movement primitives, stock-out, adjustments, transfers, FIFO batch layers and IMEI transfer |
| `electron/commerce/supplier-ledger.cjs` | Supplier payments and purchase returns |
| `electron/import/*.cjs` | Delimited/XLSX parsing, mapping, preflight, import, legacy staging and reconciliation |
| `electron/backup/automatic.cjs` | Daily SQLite snapshots, configurable destination/retention, integrity verification and atomic promotion |
| `electron/backup/restore.cjs` | Backup validation, pre-restore safety backup and guarded restore |
| `tests/*.test.cjs`, `electron/**/*.test.cjs` | Automated security, inventory, import, migration, ledger and backup tests |
| `.github/workflows/windows-build.yml` | Dependency review, automated tests and Windows x64 installer build |

## 3. Renderer-to-backend contract

The preload bridge currently exposes **74 invoke methods**. A static contract test checks that every exposed invoke channel maps to exactly one `handleTrusted` handler and that renderer calls exist on the preload bridge.

API families include:

- Authentication and staff management.
- Catalog, categories, shops/godowns and suppliers.
- Purchases, sales, invoices and customer returns.
- Stock-out, stock adjustments, batch lookup and transfers.
- Damage, replacement, supplier payments and purchase returns.
- Inventory overview, Dashboard summary, operational history and notifications.
- External imports, JSON backup validation and optional legacy migration.
- Manual/automatic database backup and restore.

Backend services re-check the session and role for business operations. Staff APIs are constrained to the assigned shop and omit purchase-cost/valuation/profit fields. Owner-only actions include purchases, supplier ledger writes, manual stock-out, adjustments, replacements, catalog/location administration, backup/restore and imports. Transfer requests require owner approval before dispatch.

## 4. Data-source boundary — do not bypass

Installed Windows mode uses normalized SQLite as the authoritative source for active business workflows. These include catalog/master data, purchases, sales/invoices, returns, supplier ledger, damage/replacement, stock-out/adjustments, transfers, Dashboard/reports, notifications, imports and backups.

The old `shekh-stock-v3` state remains stored through the compatibility storage bridge for legacy/browser compatibility and renderer cache behavior. In Windows mode it is not an independent transaction ledger. Catalog and inventory cache hydration follows normalized SQLite. Never add legacy and normalized quantities or financial totals together.

Browser compatibility mode remains separate and retains its historical workflow. Keep desktop-only visibility/redirect rules scoped to Electron.

Rules:

1. A normalized sale must be the sale shown in Windows invoice history and Dashboard summaries.
2. Never allow two independent screens to write the same business operation without one explicit source of truth and reconciliation rule.
3. Do not delete compatibility data until verified backup and reconciliation gates pass.
4. The old browser testing dataset is not required for a fresh Windows installation.
5. Legacy migration is optional, owner-controlled, backup-protected and reconciliation-gated.

## 5. Transaction and accounting rules

- Purchases, sales, returns, damage and transfer operations use SQLite transactions.
- Purchase/sale/return/transfer/stock-out operations use idempotency or replay protection where implemented.
- Accessory stock consumption defaults to FIFO and can honor a selected batch where supported.
- Mobile purchases, sales, returns, stock-out and transfers are IMEI-aware.
- Batch purchase cost and selling price are preserved independently, including partial transfer layers.
- GST/non-GST invoice snapshots preserve seller GSTIN, customer state, price-includes-GST setting, taxable totals and tax amounts.
- Discount allocation uses cumulative paise allocation to prevent negative line discounts and rounding drift.
- Completed invoices and stock/audit history have immutability protections.
- Profit uses verified purchase cost; missing cost data is not silently guessed.
- Damage loss is reported separately from gross sales profit.

## 6. Current verification and known release gates

Latest verified Windows product-code build: run #921, 7 December 2026:
- 183/183 automated tests passed.
- Dependency advisory review: 0 vulnerabilities.
- Windows x64 NSIS installer built successfully (artifact `16058241372`, expires 21 December 2026).
- Latest browser smoke run #301 passed on branch head `40b9e9f0df23089df0ea23184b7ce83920ac531f`.
- The browser test failure immediately before #301 was caused by the test trying to use a legacy barcode field hidden in Windows desktop mode; the workflow now explicitly switches to compatibility mode for that browser-only legacy barcode scenario. The Windows application code did not change in that fix.

7 December hardening changes:
- IPC sender validation now requires the exact local main-frame URL and main-frame identity.
- Dynamic product/device identifiers are HTML-escaped before insertion into compatibility templates.
- Invoice print action uses a data attribute and an event listener rather than interpolating an ID into inline JavaScript.
- Regression tests and dependency advisory review passed in Windows CI run #882 on commit `8a902235a568d8d9c0c6ab9d62e1b12fc81475e0`; the Windows installer packaging step is still in progress.

Remaining owner-PC acceptance:
1. Install/update, first-run setup, offline launch and restart persistence.
2. Automatic backup destination, retention and restore from a second HDD/external drive.
3. Recovery after primary-disk failure.
4. Two-shop staff isolation with separate real logins.
5. Physical barcode scanner, direct printer and both agreed label sizes.

Other known limitations:
- Installer is unsigned until a code-signing certificate is configured.
- CSP still allows inline scripts/styles because the renderer is currently a single HTML file with embedded code.
- Optional third-party historical purchase/sales import awaits a real export format and safe reconciliation.

## 7. Later phases

Central-server connectivity, remote multi-shop synchronization, Android, iPhone, the separate Repairing Workspace and multi-business profiles are deliberately outside the current Windows release gate.


## 7. UI design baseline

The operational-page design pass now applies a consistent Windows workspace system to forms, cards, tables, page headings and responsive layouts. Dashboard styling is explicitly excluded. The approved Sale workspace, Product List and Add Product retain their dedicated layouts. Browser smoke captures cover Sale, Add Product, Product List, Purchase, Transfer, Stock Out, Returns, Damage, Suppliers, Reports, Settings and Backup. Page-specific interaction refinements and real-PC visual acceptance remain separate from this shared styling pass.
