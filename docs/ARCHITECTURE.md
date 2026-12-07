# Shekh Stock — code and data-flow map

Last reviewed: 7 December 2026  
Branch: `desktop-foundation`  
Database schema: **28**  
Last fully verified Windows CI baseline: run #870, commit `03c493ec7c3c564ac8e6c55d4fe919521df610e8` (175/175 tests). The 7 December IPC/renderer hardening changes are awaiting their final CI verification.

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

Last verified CI baseline: run #870, 6 December 2026:
- 175/175 automated tests passed.
- Dependency advisory review: 0 vulnerabilities.
- Windows x64 NSIS installer built successfully.
- Browser smoke run #290 passed for the documented normalized desktop flows.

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
