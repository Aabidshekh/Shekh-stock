# Shekh Stock — implementation roadmap

## Non-negotiable project rules
- All development, fixes, tests, and documentation changes stay on `desktop-foundation`.
- Do not change or merge into `main` until the desktop release is complete and the owner explicitly approves.
- Preserve the approved dashboard theme and layout. Do not redesign working screens without an explicit request.
- Windows desktop and offline SQLite are the current release target. Central server and Android are later phases.
- Preserve customer business data. Imports must preview counts/totals, validate mappings and references, create a safety backup, be repeatable, and never silently overwrite data. The old browser app's sample/testing records are not production data and do not need to be restored into this desktop app. Keep any one-off compatibility migration separate from the general-purpose importer.
- Enforce permissions and stock ownership in backend services, not only by hiding UI.
- Staff must see only their assigned shop and must not see purchase cost or owner profit data.
- No product/customer photos are required in the database.

## Phase 1 — Windows desktop foundation
- [x] Electron desktop shell with context isolation, sandboxing, navigation restrictions, and CSP.
- [x] Windows NSIS installer configuration and GitHub Actions build workflow.
- [x] Per-user app data directory, SQLite WAL mode, foreign keys, and versioned schema migrations through version 23, including unique Code 39 barcodes for stock batches.
- [x] SQLite-backed persistence for the existing app-state key.
- [x] First-owner setup, owner sign-in, scrypt password hashing, expiring in-memory sessions, and temporary lockout after repeated failed sign-ins.
- [x] Owner-authenticated manual database backup and automatic pre-import safety backup.
- [x] Validated legacy JSON backup selection, preview, duplicate-IMEI checks, and import into the compatibility app-state key.
- [x] Owner-controlled shop/godown and product master-data APIs; product plus opening-stock creation is atomic.
- [x] Windows x64 installer built successfully in GitHub Actions on 6 December 2026 (run #609); 127/127 automated tests passed and installer artifact `15979205130` was uploaded, including schema v23 unique batch barcodes, normalized Stock In barcode/IMEI scanning, owner-configurable backups, read-only invoice printing, and damaged-return handling.
- [ ] Install and launch the built installer on a real Windows PC; verify first-run setup, offline launch, persistence, automatic backup, and restore.

## Phase 2 — Data migration and source-of-truth transition (internal compatibility work, not a fresh-install requirement)
- [ ] Keep legacy `shekh-stock-v3` JSON conversion optional and isolated; do not require it for a fresh desktop installation or migrate the developer's browser testing dataset.
- [x] Add owner-only, backup-protected, repeatable physical stock staging into normalized SQLite: preserve IMEI records, accessory quantities, legacy batch cost/price layers, generate opening layers where missing, assign IMEIs to batches, and create location-scoped opening balances/movements without switching the active data source.
- [x] Add a transactional, repeatable catalog migration phase for locations, products, supplier masters, product-to-location visibility, and shop GSTINs; it refuses conflicting IDs/barcodes/names and does not move stock or activate the new data path.
- [x] Expose an owner-only catalog staging action that re-runs catalog/stock/transaction preflight, takes and verifies a pre-migration SQLite backup, and writes catalog rows transactionally without switching active business screens; replay is idempotent.
- [x] Add owner-only, read-only legacy migration preview with product/location conflicts, product types/prices, independent stock-source counts, IMEI validation, orphan references and blockers; preview does not mutate SQLite.
- [x] Expose the read-only migration preview in the owner toolbar; show counts and blockers without changing records.
- [x] Add an immutable, idempotent JSON-row archive for every legacy top-level field during validated import; take a pre-import SQLite backup and audit the archive ID/count before any normalized conversion. This is a preservation/staging layer, not completion of normalized migration.
- [x] Stage legacy product/category catalog, shops/godowns, per-location stock, mobile IMEIs, accessory batches/cost layers, purchases, sales, customer returns, damage, transfers, suppliers, supplier payments, purchase returns, stock-outs, adjustments and audit/source history into normalized or immutable SQLite staging tables.
- [x] Add schema v12 and owner-only, backup-protected transaction staging: normalize historical purchase headers/items, completed sales/invoice items and supplier payments; archive source event payloads immutably; add source IDs and replay protection; reconcile imported counts and line values without changing current stock balances or activating the screens.
- [x] Add schema v13 and normalize historical customer returns, damage records, transfers, stock-outs, stock adjustments and purchase returns. Preserve source metadata and IMEI/cost-layer details, protect imported rows from edits/deletes, and reconcile both header and item counts without applying stock movements twice.
- [x] Add read-only transaction preflight for purchase/sale rows, item quantities and prices, customer-return invoice links, batch allocations, supplier payments, purchase returns, damage, transfers, stock-outs, and adjustments; expose blockers and source line totals in the owner preview. This is validation only, not a normalized import.
- [x] Add normalized supplier, supplier-payment, purchase-return, stock-adjustment, and stock-out ledger tables with legacy-source idempotency keys and immutable historical rows (schema v11); importer and reconciliation remain pending.
- [x] Add post-stage count and purchase/sales line-value reconciliation for the imported transaction phase; stock balance/batch/IMEI reconciliation remains a separate gate.
- [ ] Validate migrated record counts, IMEI uniqueness, per-location quantities, batch totals, purchase totals, sales totals, and stock valuation before activation.
- [ ] Keep the legacy snapshot read-only and available for rollback until the normalized data passes reconciliation.
- [x] Add source-hash replay protection to catalog, stock and transaction migration phases; stock retries now require a fresh balance/batch/IMEI reconciliation before reporting success.
- [x] Make migration phases idempotent so restarting or retrying cannot duplicate records or stock; source-hash replay protection and balance/batch/IMEI reconciliation gates are enforced.

## Phase 2A — Import from other shop-management software
- [x] Add a bounded-size (20 MB) CSV/TSV/TXT parser with quoted-cell and multiline support, delimiter detection, duplicate-header detection, row-width diagnostics, and empty-row protection.
- [x] Add read-only column-mapping preflight with required-field checks, duplicate-key detection, row-level errors, and a 10-row sample; no database writes occur during preview.
- [x] Add owner-authenticated native file selection, a 30-minute in-memory preview token, and a pre-import file-size check; source files are not silently copied into the business database.
- [x] Add initial mapping/validation profiles for products, suppliers, customers, locations and opening stock; automatically suggest common Indian inventory export column names.
- [ ] Add Excel (.xlsx) workbook reading, sheet selection, and safe formula/value handling.
- [x] Import product, supplier, customer and location masters transactionally; never overwrite existing rows and require an explicit stop-or-skip duplicate policy.
- [x] Import opening stock by location into purchase headers/items, FIFO cost/selling-price batches, inventory balances, stock movements, product-location visibility and exact 15-digit IMEI device records.
- [ ] Add optional purchase/sales history import only when source fields can be reconciled; preserve invoice totals, discounts, GST, dates and source references.
- [x] Add import summary counts, pre-import verified SQLite backup, transactional rollback and source/mapping-hash replay protection. Downloadable row-error reports remain pending.
- [ ] Replace the initial native-prompt mapping flow with a polished in-app field-mapping editor; add sample templates and downloadable row-error reports. Import must never overwrite existing products, IMEIs or balances silently.

## Phase 3 — Connect every business screen to SQLite
- [x] Add a separate owner-only normalized SQLite purchase-entry form: supplier master auto-create/reuse, location, product, purchase/selling price, GST, quantity/IMEIs, batch and stock movement in one transaction. Legacy purchase form remains separate until source-of-truth transition.
- [x] Add normalized multi-item SQLite invoice entry with product barcode / IMEI scan-to-cart, manual product selection, batch selection, FIFO default, per-item GST, discount and duplicate-submit protection. Legacy sales form remains separate until source-of-truth cutover.
- [x] Finish normalized invoice requirements: optional GST/non-GST mode, shop GSTIN snapshot, payment mode, customer-state tax split, immutable details and printed normalized invoice. Batch price, manual batch selection, FIFO, discounts and per-product GST are implemented.
- [x] Sales: legacy and normalized invoice history View/Print are read-only; completed invoices never reopen in an editable sale form. Normalized SQLite owner and staff invoice details include a read-only print action.
- [x] Add normalized SQLite stock-out form with FIFO/manual accessory batch selection and exact IMEI-based mobile removal, cost layers, idempotency, immutable IMEI history, and audit records.
- [x] Add normalized SQLite customer-return form tied to the original completed invoice, remaining-quantity checks and exact IMEI matching; original sales remain immutable. Good-vs-damaged condition workflow and active-screen cutover remain pending.
- [x] Add normalized SQLite purchase-return form tied to original purchase/batch/IMEI, supplier payment form, supplier master auto-create/reuse, and transactional accessory stock adjustments with FIFO/manual batch removal. Replacement receipt workflow is now normalized and IMEI-aware; legacy active-screen cutover remains pending.
- [x] Add normalized SQLite damage-record form with accessory quantity or exact mobile IMEI, location, purchase-cost ledger and separate damage history. Damage-loss dashboard cutover remains pending.
- [x] Add schema v20 company replacement receipts linked to damage records, with partial accessory receipt, fresh mobile IMEI, replacement batch/stock movement, unit cost, idempotency, immutable history and shop-scoped permissions; add normalized receive form and replacement history.
- [x] Add schema v21 persistent owner notification inbox: SQLite triggers create per-product/per-location low-stock alerts and staff transfer-request alerts, resolve them when stock recovers or the owner decides, and expose owner-only list/read actions plus an unread badge.
- [x] Add owner approval/rejection for staff transfer requests; dispatch is blocked until approved. Owner-created transfers are immediately approved, and approval/rejection/dispatch are audited. The normalized UI exposes owner approve/reject controls; owner transfer-request notifications are delivered through the owner inbox.
- [x] Implement normalized IMEI-level mobile transfer requests, dispatch, partial receipt, and batch/device identity preservation; covered by a focused automated regression test.
- [x] Normalized SQLite sale/purchase services store per-batch selling prices; selected batch/device price is the default unless the seller explicitly overrides it.
- [x] Normalized SQLite transfer service preserves individual cost and selling-price layers across partial dispatch/receipt.
- [ ] Finish active-screen source-of-truth cutover only after migration reconciliation. Separate normalized UI/write paths now cover purchase, multi-item sales, customer returns, supplier payments/returns, damage, accessory and IMEI-based mobile stock-out, accessory stock adjustment and accessory/IMEI transfers. Electron now enables a desktop-only SQLite workspace mode: legacy transaction forms are hidden and old Stock/History navigation redirects to normalized Purchase/Reports; browser compatibility mode remains unchanged. Browser smoke test passed on commit `34e1b3e66e9974ce1c043ff335b4e2d4e724a59d`. Remaining migration reconciliation and workflow parity still block declaring full source-of-truth cutover complete.

## Phase 4 — Owner/staff permissions and location isolation
- [x] Backend foundation restricts owner-only product/location setup and manual adjustments.
- [x] Backend foundation scopes staff product/location/stock views to the assigned shop and omits purchase cost.
- [x] Backend owner-only staff account listing, shop-only assignment, password reset (forces change at next sign-in), and deactivation APIs; assignment/deactivation revoke active sessions and disabled accounts are rejected.
- [x] Owner staff-management UI in Settings for account creation, shop assignment, password reset, and deactivation. Staff sign-in routes only to a dedicated shop-scoped workspace; owner legacy screens are not exposed to staff.
- [x] Enable restricted staff sign-in only to the dedicated shop workspace after backend scope checks and regression tests; continue auditing each new staff workflow before exposing it.
- [x] Hide godown and other shops' stock from staff; staff cannot change their assigned shop or write stock to another location.
- [x] Keep purchase cost, inventory purchase valuation, and profit owner-only.

## Phase 5 — Reports, dashboard, inventory and barcode quality
- [x] Compatibility UI dashboard uses calendar-week, calendar-month, and year-to-date ranges; manual DD-MM-YY date lookup is regression-tested. Normalized SQLite source-of-truth binding remains pending.
- [x] Compatibility UI inventory purchase valuation uses verified remaining batch costs, with missing cost layers reported separately.
- [x] Batch price selection supports stored batch price, current product price override, and barcode-to-batch price.
- [x] Sales barcode scanning automatically adds the scanned product to the invoice cart.
- [x] Add a permission-scoped SQLite dashboard summary API for period totals, daily sales, top products, recent invoices and inventory quantities/owner valuations; staff requests are forced to their assigned shop and receive no cost values. The visible dashboard remains on the compatibility source until all operational screens complete the reconciled cutover.
- [x] Bind the approved dashboard UI to normalized SQLite summary/inventory APIs while preserving the approved layout; remove the legacy first-paint fallback after full operational cutover.
- [x] Verify compatibility dashboard Today / Week / Month / Year calculations and date boundaries; Today is the default. Normalized SQLite dashboard binding remains pending.
- [x] Keep a compact manual DD-MM-YY date selector for any selected day without cluttering the approved dashboard layout.
- [x] Add normalized SQLite regression checks that dashboard invoice counts and sales totals reconcile with read-only invoice history for all locations and a selected shop.
- [x] Compatibility dashboard profit uses verified purchase cost and sale amount after discount, and flags unavailable legacy cost; normalized dashboard binding remains pending.
- [x] Show normalized dashboard damage loss separately from gross sales profit; missing purchase-cost data is flagged rather than guessed.
- [x] Compatibility inventory valuation shows purchase and selling totals separately by active shop/godown; normalized dashboard binding remains pending.
- [x] Show category boxes and product icons clearly; categories remain visible even when stock is zero.
- [x] Keep per-product low-stock thresholds and show owner alerts plus godown availability through the location-scoped inventory overview and owner notification inbox.
- [x] Complete barcode generation for missing codes, reject duplicate/conflicting product and batch barcodes, and keep barcode scan-to-cart behavior consistent.
- [x] Normalized Stock In supports scanning a product barcode to select the product and scanning 15-digit mobile IMEIs into the purchase entry; manual quantity/IMEI entry remains available.
- [x] Support both agreed label sizes, copy counts, and direct printing from the software without requiring a PDF download; physical scanner/printer testing remains pending.
- [ ] Test barcode scanner and printer hardware on Windows.

## Phase 6 — Backup, resilience, testing and release
- [x] Automated Node tests cover authentication, lockout, staff transfer lifecycle/partial receipt, owner-only adjustments, staff scoping, purchase/FIFO sale, IMEI purchase/sale/return, damage accounting, immutable history, trusted-frame IPC enforcement, schema-v5-to-v21 upgrade, SQLite backup/restore integrity, full legacy backup preview validation, duplicate IMEI, whole-unit quantity validation, and normalized dashboard summary scope/aggregates.
- [x] Owner-only staff listing/deactivation, password reset, session revocation, and audit coverage is included in the auth test suite and passed in Windows CI run #562.
- [x] Verify transfer approval, IMEI stock-out, replacement receipts, owner notifications, staff mobile IMEI assignment, backup controls, normalized invoice printing, and IPC/preload contract coverage in Windows CI run #562: 117 automated tests passed and the Windows x64 installer was built and uploaded.
- [x] Dependency audit now reports 0 vulnerabilities; CI blocks builds if any npm vulnerability is reported.
- [x] Make Windows build concurrency per commit so delayed push events cannot cancel the current commit's build; rebase the dependency lockfile commit onto the latest branch tip before pushing, avoiding stale-checkout push failures.
- [x] Browser regression covers protected-page navigation, accessory opening stock and Stock In, mobile IMEI opening stock, barcode generation, sales barcode auto-add to invoice cart, Stock Out barcode scanning, both label sizes, dashboard calendar-week/month/year totals, manual DD-MM-YY date lookup, and purchase valuation from actual remaining batch costs.
- [x] Add focused tests for automatic backup concurrency, daily cadence, retention pruning, same-day restart behavior, retry after backup failure, destination changes, and status reporting; passed in Windows CI run #560/#562.
- [x] Latest branch CI verified on commit `66816017909a342a2fb3dc777e914bb717de75c1` (run #564): 118/118 automated tests pass, dependency review succeeds, and the Windows x64 NSIS installer builds and uploads successfully (artifact `15975354250`, 14-day retention). IPC contract tests verify all 58 preload invoke channels have exactly one trusted main-process handler. Continue adding coverage for full migration cutover, dashboard reconciliation, external imports, barcode hardware and Android.
- [x] Latest branch CI run #612 on commit `907a933156ad8a2fb59b38d8778cce234fd5f874`: 127/127 tests passed, dependency audit reported 0 vulnerabilities, Windows x64 installer built and uploaded (artifact `15978792597`), and browser smoke run #234 passed with normalized Stock In barcode/IMEI scanning plus SQLite catalog hydration after restore.
- [x] Add automatic daily local SQLite backup on app startup and while running (six-hour checks), atomic temporary-file promotion, same-day restart protection, and configurable retention.
- [x] Add owner-only automatic backup destination selection, configurable 7/14/30/60/90/180/365-day retention, persisted settings, and a status view showing the latest integrity-verified snapshot; Windows/second-drive acceptance testing remains pending.
- [x] Wait for an in-progress automatic backup to finish before closing SQLite during app shutdown; add a focused regression test (awaiting full CI).
- [ ] Verify configurable backup destination, retention, automatic backup/restore on Windows and second HDD / external drive.
- [ ] Verify restore from a second HDD / external backup and recovery after primary disk failure.
- [ ] Verify offline operation with no public server or cloud hosting.
- [ ] Real Windows smoke tests: install, update, first-run owner setup, restart persistence, backup/restore, barcode scanner, printer, and multi-location data isolation.
- [ ] Release only after all business screens use the normalized SQLite source of truth and reconciliation/tests pass.

## Customer onboarding and data portability\n- Treat data portability as a permanent commercial product feature, not a one-time developer migration script.\n- A customer switching from another software must be able to export their data there, map it in Shekh Stock, inspect a preview, correct errors, and import safely.\n- Keep the import engine modular: generic CSV/XLSX/JSON readers plus separate source-software adapters, with a visible import history and downloadable error report.\n- Never merge unknown fields or conflicting records silently; ask the customer to resolve duplicates or choose an explicit merge/skip policy.\n\n## Commercial product architecture rules
- Keep the normalized inventory and transaction engine business-type neutral: product types, units, categories, locations, batches, prices, taxes, suppliers, customers, and stock movements must not assume mobile-phone-only workflows.
- Keep mobile-only features such as IMEI/device identity as optional product capabilities, not requirements for every product.
- Keep business vertical presets (mobile shop, wholesale, general retail, medical/general store) and their screen/design changes out of this desktop completion phase; do not redesign the approved UI until the owner requests it.
- Plan licensing as a separate entitlement layer: licensed user seats, concurrent sessions, devices, shops/locations, and optional modules must be independently enforceable. Installer scope (current Windows account vs all Windows accounts) is not a license entitlement.
- Commercial release security requires tested authorization at every backend entry point, durable audit history, safe backup/restore, data migration reconciliation, and license tamper resistance. Do not market the current testing build as production-ready.

## Later phases — deliberately out of current scope
- [ ] Central server and secure private connectivity for remote shops.
- [ ] Android interface using the same permissions and central API.
- [ ] iPhone support after the Windows and Android workflows are stable.

## Approved future product expansion (planning accepted; not current release scope)
- [ ] **Separate Repairing Workspace:** distinct dashboard/navigation, one-click switching from Stock Management, repair jobs, repair-parts stock, customer/device intake, IMEI/model/problem details, technicians, parts usage, labour charges, payments, repair status, invoices and reports. Share core customers and inventory where appropriate; keep repair profit separate from normal sales.
- [ ] **Multi-Business Profiles:** activation-time business selection for Mobile, Medical, Grocery, Clothing, Electronics, or Other. Keep a business-neutral core (users, locations, products, inventory, purchases, sales, invoices, reports, backups) and enable industry-specific modules/settings (e.g. mobile IMEI/repairing, medical batch/expiry, grocery weight/expiry, clothing size/colour).
- [ ] Allow changing business profile later only through a compatibility-checked migration.
- [ ] Architecture planning may happen during current work, but implementation starts after the Mobile Shop release is stable. Do not delay current release work with these future modules.

## Verified current status

Latest verified Windows product build: run #612 on commit `907a933156ad8a2fb59b38d8778cce234fd5f874` (6 December 2026):
- 127/127 automated tests passed, with 0 failures and 0 skips.
- Dependency advisory review passed.
- Windows x64 NSIS installer built and uploaded as artifact `15978792597` (14-day retention).
- Browser smoke run #234 on commit `90b7465318626fc24f79c9c9a6efa6a68fa42536` passed after correcting the restore-hydration test fixture to include product categories.
- Restore hydration coverage verifies locations, products, batches, accessory balances, IMEI devices and category-location visibility are restored into the renderer cache.
- Installer is unsigned because no code-signing certificate is configured.

The approved Dashboard layout remains unchanged and its summary/inventory reads normalized SQLite data; compatibility calculation/fallback code remains and must not be removed until every operational workflow has been cut over and reconciled. Normalized forms/services cover purchases, sales, returns, supplier ledger, stock-out, adjustments, transfers, damage/replacements, inventory, notifications and backup controls. Legacy compatibility paths still coexist with normalized paths, so full source-of-truth cutover and module parity remain release gates.

The old browser testing dataset is not required for a fresh installation. Legacy migration is optional and must remain owner-controlled, backup-protected and reconciliation-gated. Do not use this development build as the only live-business record system until remaining cutover and real Windows acceptance checks are complete.

## Code audit findings — 6 December 2026
- [x] Confirmed current desktop branch and schema version 23.
- [x] Confirmed normalized SQLite dashboard summary and inventory APIs are exposed through the preload bridge and trusted IPC handlers.
- [x] Confirmed the visible approved dashboard refreshes its KPIs, stock overview, sales/profit chart, low-stock rows, top products and recent invoices from normalized SQLite data; a compatibility calculation still runs first and should be removed after final cutover.
- [x] Owner sign-in hydrates the renderer catalog, shop/location list, stock batches, batch barcodes, accessories and mobile IMEIs from normalized SQLite; browser smoke test #234 verifies hydration after a restore.
- [x] Added normalized dashboard-versus-invoice-history reconciliation tests for overall and shop-scoped date ranges.
- [x] Confirmed damage loss is shown separately from gross profit and incomplete purchase-cost data is not treated as verified profit.
- [x] Confirmed read-only normalized invoice history has a print action; printing waits for the new document to load.
- [ ] Audit every remaining visible screen and mutation path against normalized services, including authorization and location scope.
- [ ] Complete optional legacy-data reconciliation for catalog, physical stock, batches, IMEIs and transaction history before activating any migrated records.
- [ ] Complete source-of-truth cutover so legacy compatibility and normalized forms no longer offer competing writes for the same operation.
- [ ] Complete Excel import, polished field mapping and downloadable row-error reports.
- [ ] Verify installer behavior, backup/restore, offline operation and barcode hardware on a real Windows PC.


## IMEI stock-out completion — 5 December 2026
- [x] Schema v19 stores each removed mobile IMEI as an immutable stock-out detail snapshot with source location and purchase cost.
- [x] Mobile stock-out validates one unique available IMEI per unit, reduces the location balance and the corresponding batch layers, and writes stock movement plus audit history transactionally.
- [x] Removed IMEIs are excluded from available-device lists, sales, damage, transfers, and purchase batch device availability.
- [x] Normalized stock-out UI now supports accessory FIFO/manual batches and multi-select exact IMEIs for mobiles; operational history displays removed IMEIs.
- [ ] Verify full mobile stock-out workflow in the Windows installer on a real PC.


## IPC integration contract — 6 December 2026
- [x] Static contract audit confirms all 58 `ipcRenderer.invoke` channels exposed by `electron/preload.cjs` have exactly one matching trusted `handleTrusted` handler in `electron/main.cjs`; no duplicates, missing handlers, or unexpected handlers were found.
- [x] Regression tests cover preload/handler parity, owner-gated notification and backup APIs, and the restricted staff workspace.
- [x] CI run #519 on commit `b319b5d5c47819c0c5f7cbe43ab16a718bfa6264` passed 108/108 automated tests, dependency review, Windows x64 installer build, and artifact upload.
- [ ] Continue UI-to-IPC integration and role/scope auditing for every visible workflow; static channel parity alone does not prove each screen sends correct data or enforces intended business permissions.


## CI verification update — 5 December 2026 (run #526)
- [x] All 109 automated tests passed (0 failed, 0 skipped).
- [x] Dependency advisory review passed with 0 reported vulnerabilities.
- [x] Windows x64 NSIS installer built successfully and uploaded as `Shekh-Stock-Windows-Installer` (artifact ID `15933356748`, 14-day retention).
- [x] IPC channel parity and renderer-to-preload bridge contract tests passed.
- [ ] Install and exercise this build on the owner's Windows PC; CI packaging alone does not prove first-run or runtime behavior.


## Verification update — 5 December 2026 (run #549)
- Commit `5545da7bc0a403265cfbf0b701b663e9bf636431` passed all 112 automated tests (0 failures, 0 skips).
- Dependency advisory review and Windows x64 NSIS installer packaging passed; installer artifact `15936703790` uploaded with 14-day retention.
- Installer is unsigned because no code-signing certificate is configured.
- The build does not replace real-PC acceptance: install/launch, offline persistence, backup/restore, second-disk recovery and barcode/printer hardware still need owner-side Windows verification.


## CI verification update — 6 December 2026 (run #634)
- Latest verified commit: `f97599a2c45b46f9eea400984a55b8dbb00ddbfe` on `desktop-foundation`.
- **136/136 automated tests passed** (0 failures); dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15983181635` (14-day retention).
- Added migration preflight checks for duplicate sale IMEIs, IMEI sale lines with quantity other than one, and purchase/sale GST percentages outside 0–100.
- Installer log still reports the default Electron icon is used because no Windows application icon is configured; branded icon setup is a remaining polish item.
- Real Windows acceptance remains outstanding: install/first-run, offline persistence, second-drive backup/restore, multi-location staff isolation, and physical barcode scanner/printer checks. CI packaging is not a substitute for these tests.
