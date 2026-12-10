# Shekh Stock — implementation roadmap

## Latest verified build — 10 December 2026

- [x] Windows CI run #1038 passed on code commit `02209f3cda57ac15d467a08dbddf166725695b07` on `desktop-foundation`; documentation-only commits follow.
- [x] **207/207 automated tests passed** (0 failures); dependency advisory review reported **0 vulnerabilities**.
- [x] Isolated encryption prototype suite passed **25/25 tests**, including encrypted SQLite/WAL, wrong-key rejection, backup/recovery and Windows DPAPI key-store round-trip. This is prototype verification only; production database encryption is not integrated.
- [x] Windows x64 NSIS installer built and uploaded as artifact `16439728083` (130,385,081 bytes; 14-day retention).
- [x] Browser smoke run #324 passed on commit `ce2a7d88f0b3795a0268e9738739f40fc4f08151`: isolated sample-data demo, demo-only reset, no desktop bridge, navigation across 23 sections and 12 page screenshots.
- [ ] Real Windows owner acceptance remains outstanding: install/first-run, offline persistence, second-drive backup/restore, separate shop logins, scanner and both physical label sizes.
- Installer is unsigned because no code-signing certificate is configured.
- Keep `main` untouched until the owner explicitly approves a release merge.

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
- [x] Per-user app data directory, SQLite WAL mode, foreign keys, and versioned schema migrations through version 30, including supplier-return GST allocation and normalized product icon/HSN/inclusive-price metadata.
- [x] SQLite-backed persistence for the existing app-state key.
- [x] First-owner setup, owner sign-in, scrypt password hashing, expiring in-memory sessions, and temporary lockout after repeated failed sign-ins.
- [x] Owner-authenticated manual database backup and automatic pre-import safety backup.
- [x] Validated legacy JSON backup selection, preview, duplicate-IMEI checks, and import into the compatibility app-state key.
- [x] Owner-controlled shop/godown and product master-data APIs; product plus opening-stock creation is atomic.
- [x] Latest verified Windows x64 installer build: GitHub Actions run #1034 on `desktop-foundation` commit `4e7b83af58292666d3d9619d5e61ab322195b637`; 203/203 automated tests passed, dependency audit reported 0 vulnerabilities, and installer artifact `16439161790` was uploaded. Installer is unsigned because no code-signing certificate is configured.
- [x] First shared modern design pass for operational pages: consistent headings, card panels, form rows, tables and responsive layouts. Dashboard is excluded; approved Sale, Product List and Add Product layouts are preserved.
- [x] Browser smoke run #324 passed: demo isolation/reset, navigation across 23 sections, 12 major page screenshots captured, renderer scripts parsed and no browser runtime errors.
- [x] Add guided numbered step headers and short instructions to purchase, transfer, stock-out, returns, damage, replacement, supplier payment, stock adjustment, barcode, location, category and staff workflows.
- [ ] Chromium screenshot capture across the operational pages passed in browser run #324; manual visual review and any page-specific refinements remain pending. Keep Dashboard unchanged.
- [ ] Complete any remaining page-specific interaction/layout refinements after the screenshot audit and owner review. Keep Dashboard unchanged.
- [ ] Install and visually accept the latest build on the real Windows PC; `main` remains unchanged.
- [ ] Install and launch the built installer on a real Windows PC; verify first-run setup, offline launch, persistence, automatic backup, and restore.

## Phase 2 — Data migration and source-of-truth transition (internal compatibility work, not a fresh-install requirement)
- [x] Keep legacy `shekh-stock-v3` JSON conversion optional and isolated; do not require it for a fresh desktop installation or migrate the developer's browser testing dataset.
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
- [x] Add post-stage reconciliation for source IDs, purchase/sale headers and items, exact IMEI identities, per-location balances, batch layers, cost confidence, line values and transaction totals. Reconciliation is read-only and never applies stock movements twice.
- [x] Keep the legacy snapshot immutable/read-only and available for rollback; do not activate migrated records until catalog, stock and transaction reconciliation all pass. Actual source-specific migration remains owner-controlled and optional.
- [x] Add source-hash replay protection to catalog, stock and transaction migration phases; stock retries now require a fresh balance/batch/IMEI reconciliation before reporting success.
- [x] Make migration phases idempotent so restarting or retrying cannot duplicate records or stock; source-hash replay protection and balance/batch/IMEI reconciliation gates are enforced.

## Phase 2A — Import from other shop-management software
- [x] Add a bounded-size (20 MB) CSV/TSV/TXT parser with quoted-cell and multiline support, delimiter detection, duplicate-header detection, row-width diagnostics, and empty-row protection.
- [x] Add read-only column-mapping preflight with required-field checks, duplicate-key detection, row-level errors, and a 10-row sample; no database writes occur during preview.
- [x] Add owner-authenticated native file selection, a 30-minute in-memory preview token, and a pre-import file-size check; source files are not silently copied into the business database.
- [x] Add initial mapping/validation profiles for products, suppliers, customers, locations and opening stock; automatically suggest common Indian inventory export column names.
- [x] Add bounded Excel (.xlsx) workbook reading, sheet selection, shared/inline string handling, and safe formula/value handling; formula-only cells are not imported as trusted values.
- [x] Import product, supplier, customer and location masters transactionally; never overwrite existing rows and require an explicit stop-or-skip duplicate policy.
- [x] Import opening stock by location into purchase headers/items, FIFO cost/selling-price batches, inventory balances, stock movements, product-location visibility and exact 15-digit IMEI device records.
- [ ] Optional purchase/sales history import from third-party exports remains deferred until a real source format can be reconciled. The separate legacy JSON migration already stages and reconciles historical purchases, invoices, returns and operational events.
- [x] Add import summary counts, pre-import verified SQLite backup, transactional rollback and source/mapping-hash replay protection.
- [x] Add an in-app field-mapping dialog with suggested columns, required-field indicators, product-type defaults and downloadable sample templates.
- [x] Add downloadable CSV row-error reports covering row errors, database reference errors, file issues and import blockers. Import never overwrites existing products, IMEIs or balances silently.

## Phase 3 — Connect every business screen to SQLite
- [x] Add a separate owner-only normalized SQLite purchase-entry form: supplier master auto-create/reuse, location, product, purchase/selling price, GST, quantity/IMEIs, batch and stock movement in one transaction. Legacy purchase form remains separate until source-of-truth transition.
- [x] Add normalized multi-item SQLite invoice entry with product barcode / IMEI scan-to-cart, manual product selection, batch selection, FIFO default, per-item GST, discount and duplicate-submit protection. Legacy sales form remains separate until source-of-truth cutover.
- [x] Finish normalized invoice requirements: optional GST/non-GST mode, shop GSTIN snapshot, payment mode, customer-state tax split, immutable details and printed normalized invoice. Batch price, manual batch selection, FIFO, discounts and per-product GST are implemented.
- [x] Sales: normalized SQLite invoice history is the authoritative Windows history; the legacy compatibility history panel is hidden in desktop mode. Completed invoices never reopen in an editable sale form; normalized owner/staff invoice details include read-only print.
- [x] Add normalized SQLite stock-out form with FIFO/manual accessory batch selection and exact IMEI-based mobile removal, cost layers, idempotency, immutable IMEI history, and audit records.
- [x] Add normalized SQLite customer-return form tied to the original completed invoice, remaining-quantity checks, exact IMEI matching and good-vs-damaged condition handling; original sales remain immutable and the Windows active form uses SQLite.
- [x] Add normalized SQLite purchase-return form tied to original purchase/batch/IMEI, supplier payment form, supplier master auto-create/reuse, and transactional accessory stock adjustments with FIFO/manual batch removal. Replacement receipts are normalized and IMEI-aware; Windows desktop mode uses the normalized workflows.
- [x] Add normalized SQLite damage-record form with accessory quantity or exact mobile IMEI, location, purchase-cost ledger and separate damage history. Windows dashboard reports damage loss separately from profit using normalized SQLite.
- [x] Add schema v20 company replacement receipts linked to damage records, with partial accessory receipt, fresh mobile IMEI, replacement batch/stock movement, unit cost, idempotency, immutable history and shop-scoped permissions; add normalized receive form and replacement history.
- [x] Add schema v21 persistent owner notification inbox: SQLite triggers create per-product/per-location low-stock alerts and staff transfer-request alerts, resolve them when stock recovers or the owner decides, and expose owner-only list/read actions plus an unread badge.
- [x] Add owner approval/rejection for staff transfer requests; dispatch is blocked until approved. Owner-created transfers are immediately approved, and approval/rejection/dispatch are audited. The normalized UI exposes owner approve/reject controls; owner transfer-request notifications are delivered through the owner inbox.
- [x] Implement normalized IMEI-level mobile transfer requests, dispatch, partial receipt, and batch/device identity preservation; covered by a focused automated regression test.
- [x] Normalized SQLite sale/purchase services store per-batch selling prices; selected batch/device price is the default unless the seller explicitly overrides it.
- [x] Product icon, HSN/SAC and GST-inclusive/exclusive price type are stored in normalized SQLite (schema v28); invoices snapshot whether each line price includes GST and calculate taxable value/tax correctly after discounts.
- [x] Normalized SQLite transfer service preserves individual cost and selling-price layers across partial dispatch/receipt.
- [x] Complete the Windows active-screen source-of-truth cutover. Product, location, category, supplier and staff master-data writes, purchases, multi-item sales, returns, supplier payments/returns, damage/replacement, stock-out/adjustments, transfers, dashboard, reports, invoice history, notifications, imports and backups use normalized SQLite services. Legacy transaction forms are hidden/redirected in desktop mode; the renderer compatibility state is hydrated as a UI cache after normalized operations. Browser compatibility mode remains unchanged.

## Phase 4 — Owner/staff permissions and location isolation
- [x] Backend foundation restricts owner-only product/location setup and manual adjustments.
- [x] Backend foundation scopes staff product/location/stock views to the assigned shop and omits purchase cost.
- [x] Backend owner-only staff account listing, shop-only assignment, password reset (forces change at next sign-in), and deactivation APIs; assignment/deactivation revoke active sessions and disabled accounts are rejected.
- [x] Staff temporary passwords are now enforced by the backend: no shop API is available until the staff member changes the temporary password; the desktop sign-in shows the required password-change screen.
- [x] Owner staff-management UI in Settings for account creation, shop assignment, password reset, and deactivation. Staff sign-in routes only to a dedicated shop-scoped workspace; owner legacy screens are not exposed to staff.
- [x] Enable restricted staff sign-in only to the dedicated shop workspace after backend scope checks and regression tests; continue auditing each new staff workflow before exposing it.
- [x] Hide godown and other shops' stock from staff; staff cannot change their assigned shop or write stock to another location.
- [x] Keep purchase cost, inventory purchase valuation, and profit owner-only.
- [x] Owner-only replacement receipts and manual stock-out: staff cannot add company replacement stock or enter purchase/selling cost, and cannot remove stock through the manual stock-out workflow.
- [x] Staff can sell, return customer items and report damage only at their assigned shop; transfer requests require owner approval, and staff can receive/dispatch only on their assigned side of an approved transfer. Staff read APIs omit purchase costs, valuation and profit.

## Phase 5 — Reports, dashboard, inventory and barcode quality
- [x] Browser compatibility dashboard retains calendar-week, calendar-month and year-to-date ranges; Windows desktop dashboard uses normalized SQLite and manual DD-MM-YY lookup is regression-tested.
- [x] Compatibility UI inventory purchase valuation uses verified remaining batch costs, with missing cost layers reported separately.
- [x] Batch price selection supports stored batch price, current product price override, and barcode-to-batch price.
- [x] Sales barcode scanning automatically adds the scanned product to the invoice cart.
- [x] Add a permission-scoped SQLite dashboard summary API for period totals, daily sales, top products, recent invoices and inventory quantities/owner valuations; staff requests are forced to their assigned shop and receive no cost values.
- [x] Bind the approved dashboard UI to normalized SQLite summary/inventory APIs while preserving the approved layout; installed Windows desktop mode no longer paints compatibility-cache figures before SQLite loads. Browser compatibility mode remains unchanged.
- [x] Verify Today / Week / Month / Year date boundaries; Today is the default. The Windows dashboard range summary is read from normalized SQLite.
- [x] Keep a compact manual DD-MM-YY date selector for any selected day without cluttering the approved dashboard layout.
- [x] Add normalized SQLite regression checks that dashboard invoice counts and sales totals reconcile with read-only invoice history for all locations and a selected shop.
- [x] Normalized Windows dashboard profit uses verified purchase cost and sale amount after discount, and flags unavailable cost rather than guessing.
- [x] Show normalized dashboard damage loss separately from gross sales profit; missing purchase-cost data is flagged rather than guessed.
- [x] Windows dashboard inventory valuation shows purchase and selling totals separately from normalized SQLite stock by active shop/godown.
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
- [x] Add regression coverage for GST-inclusive supplier returns with cumulative paise allocation, staff first-login password rotation, shop-scoped staff sales/damage, and product master tax metadata.
- [x] Latest branch CI verified on commit `66816017909a342a2fb3dc777e914bb717de75c1` (run #564): 118/118 automated tests pass, dependency review succeeds, and the Windows x64 NSIS installer builds and uploads successfully (artifact `15975354250`, 14-day retention). IPC contract tests verify all 58 preload invoke channels have exactly one trusted main-process handler. Continue adding coverage for full migration cutover, dashboard reconciliation, external imports, barcode hardware and Android.
- [x] Latest branch CI run #725 on commit `13b7685cf8c466d91fb06eafe67061b9950144ef`: 155/155 tests passed, dependency audit reported 0 vulnerabilities, and Windows x64 installer built and uploaded (artifact `15985288054`). Browser smoke run #265 passed on commit `295f39244e7dc286c42d12eb4e65a8c08c965381`.
- [x] Add automatic daily local SQLite backup on app startup and while running (six-hour checks), atomic temporary-file promotion, same-day restart protection, and configurable retention.
- [x] Add owner-only automatic backup destination selection, configurable 7/14/30/60/90/180/365-day retention, persisted settings, and a status view showing the latest integrity-verified snapshot; Windows/second-drive acceptance testing remains pending.
- [x] Wait for an in-progress automatic backup to finish before closing SQLite during app shutdown; add a focused regression test (awaiting full CI).
- [ ] Verify configurable backup destination, retention, automatic backup/restore on Windows and second HDD / external drive.
- [ ] Verify restore from a second HDD / external backup and recovery after primary disk failure.
- [ ] Verify offline operation with no public server or cloud hosting.
- [ ] Real Windows smoke tests: install, update, first-run owner setup, restart persistence, backup/restore, barcode scanner, printer, and multi-location data isolation.
- [x] All active Windows business screens use normalized SQLite source-of-truth services and reconciliation/regression tests pass. Final release remains gated by real Windows PC acceptance below.

## Browser Demo Mode — initial implementation

- [x] Add a separate `demo.html` entry page that opens the browser compatibility UI in explicit demo mode.
- [x] Use a dedicated `shekh-stock-demo-v1:` localStorage namespace. Demo reads/writes/clear operations cannot read, overwrite or clear the normal browser app's keys.
- [x] Seed sample-only records for a mobile, accessories, locations, batches, IMEIs and Today/Yesterday sales; dates are generated relative to the current date.
- [x] Add a visible DEMO MODE banner and a Reset demo action that clears only demo storage and restores the sample dataset.
- [x] Refuse to activate demo mode when the Electron preload bridge is present; package the bootstrap script with the Windows app without enabling demo mode there.
- [x] Add Node regression tests for namespace isolation, reset, banner and Electron guard; local check passed 4/4.
- [x] Chromium browser smoke run #324 passed the demo initialization and reset checks.
- [x] Windows build run #1038 passed: 207/207 application tests, 25/25 isolated encryption prototype tests, 0 dependency vulnerabilities, and Windows installer artifact `16439728083`.
- [ ] Verify the public demo deployment and its URL; repository Pages settings/deployment have not yet been confirmed.
- [ ] Review the demo on a real phone/browser. This mode uses browser compatibility workflows and sample data only; it does not simulate the installed SQLite backend, physical barcode scanner or label printer.

## Three-shop shared-ledger deployment — required before multi-shop production

- [x] Document the central-host security architecture: one owner-controlled host PC, one database, private LAN transport, device pairing, central authorization and recovery boundaries.
- [x] Define the safe default: shop clients must not create independent local business ledgers when disconnected.
- [ ] Owner decision: should shop clients pause new stock-changing operations while the host is unreachable, or must they queue sales locally and synchronize later?
- [ ] Extract a reusable business-command dispatcher so local IPC and remote host requests use the same domain services.
- [ ] Implement the host service, TLS/pinned certificate, device pairing/revocation and Windows Firewall restriction to the shop LAN.
- [ ] Implement the shop-client transport without exposing the SQLite file or database key to clients.
- [ ] Implement safe one-time migration to the host with backup and count/value/IMEI reconciliation.
- [ ] Test simultaneous three-shop operations, duplicate retries, host restart, network loss, power interruption, device revocation and restore to replacement hardware.
- Do not install separate independent databases at all three shops and assume they share stock. The current build is local SQLite on one PC; the central host service is design-only.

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

Latest verified Windows product build: run #870 on commit `03c493ec7c3c564ac8e6c55d4fe919521df610e8` (6 December 2026):
- 175/175 automated tests passed, with 0 failures and 0 skips.
- Dependency advisory review reported 0 vulnerabilities.
- Windows x64 NSIS installer built and uploaded as artifact `15990090264` (14-day retention).
- Browser smoke run #290 on commit `8031464d1a49c2eec43be55c3b5d62d7d0147733` passed, including normalized desktop forms, product/category/supplier flows, barcode scanning/printing, dashboard date ranges, SQLite restore hydration and desktop cutover checks.
- Restore hydration coverage verifies locations, products, batches, accessory balances, IMEI devices and category-location visibility are restored into the renderer cache.
- The branded Windows icon is configured; the installer remains unsigned because no code-signing certificate is configured.

The approved Dashboard layout remains unchanged. Installed Windows mode uses normalized SQLite for active business workflows; the renderer compatibility state is a cache hydrated from normalized catalog/inventory data, not a competing transaction source. Browser compatibility behavior remains separate. Active forms/services cover catalog and locations, purchases, sales, returns, supplier ledger, stock-out, adjustments, transfers, damage/replacements, inventory, reports, notifications, imports and backups. Software-side source-of-truth cutover is complete; real Windows acceptance remains the release gate.

The old browser testing dataset is not required for a fresh installation. Legacy migration is optional and must remain owner-controlled, backup-protected and reconciliation-gated. Do not use this development build as the only live-business record system until real Windows acceptance, backup/restore and hardware checks are complete.

## Code audit findings — 6 December 2026
- [x] Confirmed current desktop branch and schema version 30.
- [x] Confirmed normalized SQLite dashboard summary and inventory APIs are exposed through the preload bridge and trusted IPC handlers.
- [x] Confirmed the visible approved dashboard refreshes its KPIs, stock overview, sales/profit chart, low-stock rows, top products and recent invoices from normalized SQLite data; desktop mode does not paint compatibility figures first.
- [x] Owner sign-in hydrates the renderer catalog, shop/location list, stock batches, batch barcodes, accessories and mobile IMEIs from normalized SQLite; browser smoke test #265 verifies hydration after a restore.
- [x] Added normalized dashboard-versus-invoice-history reconciliation tests for overall and shop-scoped date ranges.
- [x] Confirmed damage loss is shown separately from gross profit and incomplete purchase-cost data is not treated as verified profit.
- [x] Confirmed read-only normalized invoice history has a print action; Windows mode hides the legacy history panel and filters normalized invoices by search/date.
- [x] Audit every visible Windows screen and mutation path against normalized services, backend authorization and location scope. Static renderer-to-preload parity, staff-workspace control visibility and backend role/location boundaries are regression-tested.
- [x] Add catalog, physical stock, batch, exact IMEI and transaction reconciliation gates; real legacy data is optional and is only activated after the owner-run checks pass.
- [x] Complete Windows desktop source-of-truth cutover: normalized SQLite services own active business writes; compatibility state is a hydrated renderer cache and browser mode remains unchanged.
- [x] Complete XLSX reading, sheet selection, in-app field mapping, sample templates and downloadable row-error reports.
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
- [x] Regression test confirms every `window.shekhDesktop.*` method called by the renderer exists on the exposed preload bridge.
- [x] Business-level permission matrix is covered: owner-only purchase/supplier/catalog/stock adjustment/manual stock-out/replacement/valuation/backup/import actions; staff-only assigned-shop sale/return/damage workflows; owner-approved transfers; no staff purchase-cost or profit exposure.
- [x] Staff workspace static regression test confirms owner-only mutation controls are not exposed in the staff UI.
- [x] Complete business-level UI-to-IPC and role/scope audit for current visible workflows. New regression coverage prevents staff workspace from exposing owner-only mutations and checks the owner-only replacement/manual stock-out boundaries.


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


## CI verification update — 6 December 2026 (run #725)
- Latest verified commit: `13b7685cf8c466d91fb06eafe67061b9950144ef` on `desktop-foundation`.
- **155/155 automated tests passed** (0 failures, 0 skips); dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15985288054` (14-day retention).
- Invoice discount allocation now uses cumulative paise allocation so no individual line receives a negative discount share; every saved line total reconciles to its taxable value plus rounded GST.
- Opening-stock import now requires all provided product identifiers to resolve consistently and blocks ambiguous location names.
- Desktop dashboard and sales history are now explicitly normalized-SQLite-first; legacy compatibility dashboard first paint and legacy sales-history panel are hidden only in Windows mode.
- Browser smoke run #265 passed on the UI parent commit and retained browser compatibility behavior.
- Remaining software work: finish catalog/master-data parity and complete authorization/location-scope audit for every visible owner/staff mutation path. Owner-side Windows acceptance remains a separate final gate.


## Final software-side audit — 6 December 2026 (run #870)
- Current verified commit: `03c493ec7c3c564ac8e6c55d4fe919521df610e8` on `desktop-foundation`.
- **175/175 automated tests passed** (0 failures); npm dependency audit reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15990090264` (14-day retention).
- Added backend authorization: company replacement receipts (including replacement unit cost/selling price) and manual stock-out are owner-only. Staff continue to use assigned-shop sales, customer returns and damage reporting; transfer movement requires owner approval and endpoint-scoped staff actions.
- Added a renderer regression test proving the dedicated staff workspace does not expose owner-only purchase, replacement, manual stock-out, stock adjustment, supplier payment/return, category, location or product-creation controls.
- Browser smoke run #290 on commit `8031464d1a49c2eec43be55c3b5d62d7d0147733` passed.
- Software-side active-screen SQLite cutover and current business-level role/location audit are complete. Owner-side Windows PC acceptance remains open: install/first-run, offline persistence, second-drive backup/restore, two-shop isolation, barcode scanner and printer.


## Verification update — 7 December 2026 (run #905)
- Latest verified commit: `5915834bf54ae80787ccef936f3fee671d8cb063` on `desktop-foundation`; `main` remains untouched.
- **181/181 automated tests passed** (0 failures, 0 skipped); dependency advisory review passed.
- Windows x64 NSIS installer built and uploaded as artifact `16041323773` (14-day retention; expires 21 December 2026).
- Financial audit fixes: daily dashboard revenue no longer multiplies invoice revenue by item count; partial customer returns allocate rounded paise cumulatively so a full return exactly reverses the source line revenue.
- Legacy migration fixes: damaged customer returns create linked damage records; shop/godown aliases are normalized; product mismatch, invalid IMEI return quantity, invalid condition and aggregate over-return are blocked; reconciliation checks the damaged-return link and quantity.
- Restore safety regression: if the pre-restore safety backup cannot be verified, restore aborts while the active database remains open and unchanged.
- Remaining release gates are real-PC acceptance only for this phase: Windows install/first-run, offline persistence, second-drive backup/restore, two-shop staff isolation, and physical scanner/printer checks. Do not claim production-ready until these pass.


## Verification update — 7 December 2026 (run #916)
- Latest verified commit: `4e13e0860d8294541b78dfb0e0efdf4382dc72e4` on `desktop-foundation`; `main` remains untouched.
- **183/183 automated tests passed** (0 failures, 0 skipped); dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `16048552233` (14-day retention; expires 21 December 2026).
- SQLite backup verification now runs both `quick_check` and `foreign_key_check`; a regression test confirms that a database with orphaned foreign-key rows is rejected as an invalid backup.
- Current release gates are owner-side Windows acceptance: install/first-run, offline persistence, second-drive backup/restore, two-shop staff isolation, and physical barcode scanner/printer checks. Installer is unsigned because no signing certificate is configured.


## Latest verification — 7 December 2026 (run #921 / browser run #301)
- Windows x64 NSIS build #921 passed on product-code commit `e70cbd255ed5f2830a8b50183bca2d12a76dfd3c`.
- **183/183 automated tests passed**, with 0 failures and 0 skips; dependency advisory review reported **0 vulnerabilities**.
- Installer artifact `16058241372` was uploaded and expires 21 December 2026.
- Browser smoke run #301 passed on application/workflow commit `40b9e9f0df23089df0ea23184b7ce83920ac531f`. The only code change after the product-code build was to the browser test workflow; application source files were unchanged.
- Audit documentation was refreshed afterward on `desktop-foundation`; `main` remains untouched.
- Remaining current-release tasks are real Windows owner acceptance: installation/first-run, offline persistence, second-drive backup/restore, two-shop staff isolation and physical barcode scanner/printer checks. Installer remains unsigned until a code-signing certificate is configured.


## UI design work
- [x] Establish Sale Page as the visual/usability reference and preserve the approved Dashboard.
- [x] Apply shared modern workspace styling to the remaining operational pages and verify with browser screenshots.
- [ ] Continue page-by-page usability refinement where the real Windows owner workflow identifies friction; do not replace meaningful workflows with plain generic forms.
