# Shekh Stock — code and data-flow map

Last reviewed: 6 December 2026  
Branch: desktop-foundation  
Current database schema: 23; latest verified Windows build #613 (127/127 tests on commit a74b0bae40289a50895a758494074e97a81c0650). Branch tip additionally contains catalog-cache refresh and restored-batch-barcode print smoke-test commits.

## 1. Runtime architecture

index.html (renderer / UI)
  -> window.shekhDesktop API
  -> electron/preload.cjs (contextBridge; explicit API allow-list)
  -> electron/main.cjs (trusted-frame IPC handlers / application lifecycle)
  -> security, commerce, inventory, import and backup services
  -> electron/database/database.cjs
  -> better-sqlite3
  -> userData/shekh-stock.sqlite

The renderer does not receive direct Node.js or SQLite access. Privileged IPC calls pass through the trusted local application-frame check in electron/main.cjs.

## 2. File ownership map

| Path | Responsibility |
|---|---|
| index.html | Existing UI, CSS, renderer state, legacy compatibility workflows, normalized SQLite forms, barcode UI, Dashboard and reports |
| electron/main.cjs | Electron lifecycle, SQLite startup/shutdown, IPC authorization boundary, service wiring, automatic backup schedule |
| electron/preload.cjs | Explicit renderer API exposed as window.shekhDesktop |
| electron/database/database.cjs | SQLite file location, WAL/foreign-key settings, sequential migrations, schema version |
| electron/database/schema.sql | Initial relational schema |
| electron/database/migrations/*.sql | Incremental schema upgrades (currently through v23) |
| electron/security/auth.cjs | Owner/staff accounts, scrypt password hashes, login lockout, sessions, shop assignment and deactivation |
| electron/commerce/service.cjs | Locations, products, purchase receipt, sales, invoice snapshots, customer returns, damage, sales history, inventory overview, Dashboard/profit summaries |
| electron/inventory/service.cjs | Stock movement primitives, stock-out, stock adjustment, transfer request/dispatch/partial receipt, FIFO batch layers, IMEI transfer |
| electron/commerce/supplier-ledger.cjs | Supplier payments and purchase returns |
| electron/import/external-import.cjs | Delimited-text parser and generic mapping helpers |
| electron/import/import-profiles.cjs | Product, supplier, customer, location and opening-stock import field definitions and validation |
| electron/import/external-import-service.cjs | Owner-only preview, duplicate detection, transactional imports, replay protection |
| electron/import/preview-legacy-migration.cjs | Read-only preflight for optional legacy JSON migration |
| electron/import/migrate-legacy-*.cjs | Catalog, stock and transaction staging/conversion helpers |
| electron/backup/automatic.cjs | Daily SQLite snapshots, configurable destination/retention, latest verified backup status, integrity verification and atomic promotion |
| electron/backup/restore.cjs | Backup validation and safe restore flow |
| tests/*.test.cjs, electron/**/*.test.cjs | Node test suite for security, inventory, imports, migrations, supplier ledger and backups |
| .github/workflows/windows-build.yml | Dependency review, tests and Windows x64 installer build |

## 3. Important renderer-to-backend API groups

The preload bridge exposes these API families; matching IPC handlers are registered in electron/main.cjs.

- Authentication: getStatus, setupOwner, login, logout, changePassword, staff management.
- Catalog: getLocations, createLocation, updateLocationGstin, getProducts, createProduct, createProductWithOpeningStock.
- Purchasing: createPurchase, purchase history/details.
- Sales: createSale, sales history/details.
- Inventory: getInventoryOverview, getAvailableBatches, createStockOut, createStockAdjustment, transfer create/dispatch/receive/details.
- Returns and losses: createReturn, createPurchaseReturn, createDamage.
- Supplier ledger: recordSupplierPayment, getSupplierAccountSummary.
- Reporting: getDashboardSummary, getOperationalHistory.
- Import/migration: JSON validation/import, external import preview/mapping/commit, legacy migration preview and staged commits.
- Resilience: manual backup and restore.

## 4. Current data-source boundary — do not bypass this

The application is in a deliberate transition state:

1. The legacy renderer model in index.html still uses localStorage compatibility key shekh-stock-v3 for many original screens and workflows.
2. In Electron, that compatibility key is stored in SQLite table app_kv; this is not the same thing as the normalized business tables.
3. Normalized business services write relational tables such as products, locations, batches, inventory_balances, devices, purchases, sales, sale_items, stock_movements, transfers, sale_returns, and damage_records.
4. New normalized forms are present in the renderer. Owner login hydrates the renderer catalog, location list, batches, batch barcodes, accessory balances and mobile IMEIs from SQLite; product creation/edit and location creation bridge into normalized SQLite while the compatibility renderer cache remains available.
5. The approved visible Dashboard refreshes its KPIs, stock overview, sales/profit chart, low-stock rows, top products and recent invoices from normalized SQLite summary/inventory APIs. A compatibility calculation still runs during initial renderer setup; remove that fallback only after all operational workflows have been reconciled and cut over.
6. Normalized purchase, sales, returns, supplier, damage/replacement, stock-out, adjustment and transfer forms coexist with legacy compatibility forms in source for browser compatibility. Electron mode adds `ss-desktop-mode`, hides the legacy transaction panels, and redirects old stock/history navigation to normalized Purchase and Reports screens. Keep this desktop-only isolation scoped to Electron; browser compatibility screens remain unchanged. Normalized sales history and inventory overview are separate read-only panels; do not merge legacy and normalized totals or permit competing writes to become authoritative.

**Do not switch the visible Dashboard or hide legacy workflows until migration reconciliation and business-workflow parity are complete.** A blind cutover would risk showing incomplete totals or leaving some operations outside the normalized ledger.

## 5. Transaction rules already present in normalized services

- Purchases, sales, returns, damage and transfer operations use SQLite transactions.
- Purchase and sale APIs support idempotency keys to prevent duplicate submissions.
- Accessory stock consumption uses FIFO by default and can honor a selected batch.
- Mobile purchase/sale/return and transfers are IMEI-aware.
- Batch purchase cost and selling price are preserved separately.
- Completed sales and audit/stock history have immutability protections.
- Staff sign-in routes to a dedicated shop-scoped workspace. Backend services enforce assigned-shop scope; owner-only screens and financial data are not exposed there. Continue permission regression testing before expanding staff capabilities.
- Owner profit reporting uses verified cost data and reports damage loss separately.

## 6. Remaining integration gates

1. Trace every visible renderer form and mutation path to exactly one authoritative backend write, including role checks and location scope. Identify legacy compatibility writes that still run beside normalized SQLite forms.
2. Reconcile catalog, location stock, batch quantities/costs, IMEI counts and transaction history before normalized activation; do not restore the old browser testing dataset into a fresh install.
3. Complete feature/permission parity for each normalized workflow, then retire its duplicate legacy write path one module at a time.
4. Remove compatibility first-paint Dashboard calculations only after every contributing operational workflow is reconciled and normalized-only.
5. Finish Excel import, polished mapping UI and downloadable row-error reports.
6. Continue end-to-end regression testing of every staff workspace action and backend IPC permission boundary; staff sign-in is already restricted to the dedicated shop workspace.
7. Run automated tests and install/runtime/backup/restore/hardware checks on a real Windows PC.

## 7. Release boundary

The current target is an offline-first Windows desktop application. Central-server synchronization, remote multi-shop connectivity, Android and iPhone are later phases. The current CI installer is a development artifact and is not yet approved for live business records.


### IMEI stock-out (schema v19)
Mobile stock-out writes exact device IDs, IMEI snapshots, source location and verified purchase cost into immutable `stock_out_device_items` rows linked to stock-out items. The transaction reduces the location balance and corresponding batch layer quantities. Availability queries exclude any device present in this ledger, so a removed phone cannot be sold, damaged, or transferred again. The renderer's normalized Stock Out form selects exact IMEIs for mobile products and retains FIFO/manual batch selection for accessories.
