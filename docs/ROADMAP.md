> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative Windows package/test baseline is schema v38, package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62` is included. The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

# Shekh Stock — implementation roadmap

## Current software status — live checkpoint (19 December 2026)

- Security hardening — 19 December 2026: installer artifact upload is conditional on the repository being private. Windows CI #1760 / run `50521565075` completed SUCCESS: tests, licence fixture, encrypted SQLite/WAL/wrong-key checks, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI all passed. The installer-upload step was correctly SKIPPED because the repository is public; the dependency lockfile artifact was uploaded. Workflow commit `9d4fe5d4e60369829cfebd4d6cb02f6b96f90bfe`. Previous public installer artifacts are unaffected and require Owner decision for cleanup.
- Release workflow security review — added a job-level `github.ref == 'refs/heads/desktop-foundation'` guard so manual dispatch cannot run the lockfile-writing workflow against `main` or another branch. Commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`; Windows CI #1761 / run `50522514859` completed SUCCESS, verifying the guarded workflow. All 19 primary steps completed; installer upload was correctly skipped because the repository is public. `main` remains unchanged.

- Working branch: `desktop-foundation`; latest application/test commit `fa767b82e9a91ff93fb6a894525d8d479142bc1f`. Supplier ledger status/filter #1753–#1755, payment validation and staff Owner-only tests #1756/#1758, and LAN Owner-command deny-list #1759 all passed full Windows CI. Latest #1759 passed 22/22 steps; LAN real-sale/no-write #1751/#1752 and Browser Smoke #405 also passed. Software audits are closed.
- Previous verified baseline: `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`; Windows CI #1740 passed 401/401 app tests, 29/29 encryption prototype tests and 22/22 workflow steps. Supplier code and regression CI #1742/#1743 both passed.
- Godown Dashboard selected-location scope fix passed Windows CI #1741 / run `50502792865` and Browser Smoke #404 / run `50502792951`. Supplier legacy #1742/#1743, paired LAN #1745, supplier GST UI #1746/#1748, LAN sale/no-write #1751/#1752, supplier status reconciliation #1753–#1755, payment validation/Owner-only tests #1756/#1758, and LAN deny-list #1759 all passed full Windows CI. Latest #1759 / run `50519725498`: SUCCESS, 22/22 steps.
- Next: Owner physical acceptance W01–W12 using the intended Windows PC(s), LAN, barcode scanner, label printer and second backup drive. Software CI is not physical acceptance. Commercial release remains blocked on repository privacy, Authenticode signing and licensing/key-custody decisions.
- Backup/restore software and exact FIFO cost layer implementation remain verified. Physical W01–W12 acceptance is still an Owner hardware/shop task.
- Preserve approved Dashboard design, `main`, all business data and installer-delivery policy. No installer delivered.
- Commercial blockers: repository privacy decision, Authenticode signing, production licence policy/key custody. Future: Android, Repairing Workspace, iPhone and multi-business profiles.

## Historical verified software snapshot — 18 December 2026 (superseded by Current software status above)

- [x] Windows CI run #1578 passed on application commit `af6cf42544a53bf9ba66a970d4a24437309f4271`: **335/335 application tests**, **29/29 isolated encryption tests**, and **0 known dependency vulnerabilities**. Windows installer, upgrade/reinstall/uninstall, first-run/owner-recovery, encrypted SQLite native module, Windows DPAPI safeStorage and artifact upload all passed.
- [x] Final restored browser smoke #390 and final Node 24-compatible browser smoke #392 passed every step. #392 covered demo isolation, page navigation, Stock In barcode/IMEI scan, accessory add/stock-in/valuation, product edit, sale batch barcode, direct label layouts, Dashboard date filters, SQLite hydration, zero-stock categories, Stock Out FIFO/manual/mobile IMEI, Customer Return good/damaged, normalized dashboard/report source-of-truth, and screenshot artifact upload. Artifact #392: `17242666568`.
- [x] GitHub Actions workflows upgraded to Node 24-compatible `actions/checkout@v7`, `actions/setup-node@v7`, and `actions/upload-artifact@v7`. Browser run #392 logs showed no Node 20 action-runtime or `punycode`/`url.parse` deprecation warnings. The app/test/build Node version remains 22.
- [x] Windows CI run #1579 completed successfully on 18 December 2026: 335/335 application tests, 29/29 isolated encryption tests, npm audit 0 vulnerabilities, installer/upgrade/reinstall/uninstall, first-run recovery, native SQLite and DPAPI checks passed. See docs/OWNER-WINDOWS-ACCEPTANCE.md and docs/PROJECT-CONTINUATION.md for evidence. This is CI only, not real-PC acceptance.
- [x] Production encrypted SQLite, DPAPI-protected key, owner recovery-code flow, encrypted automatic/manual/safety backups and verified restore are integrated on this branch. Current schema version is 32.
- [x] Shared-host software is implemented: private-LAN HTTPS, pinned host certificate, one-time device pairing/revocation, central staff authorization and shop-scoped client commands. Clients do not open the host database or receive its key.
- [ ] Real Windows acceptance remains outstanding: install/first-run, offline persistence, select and verify the second-drive backup folder, restore to replacement hardware, simultaneous shop use, host/network interruption, physical barcode scanner and both label sizes. GST/accounting examples also require owner/accountant approval. Do not treat CI as a substitute for these checks.
- [ ] Installer remains unsigned until a trusted code-signing certificate is supplied and Authenticode verification succeeds.
- Keep `main` untouched until the owner explicitly approves a release merge.

## Non-negotiable project rules
- All development, fixes, tests, and documentation changes stay on `desktop-foundation`.
- Do not change or merge into `main` until the desktop release is complete and the owner explicitly approves.
- Preserve the approved dashboard theme and layout. Do not redesign working screens without an explicit request.
- Windows desktop with encrypted SQLite is the current release target; the optional private-LAN host/client software is implemented and awaits real multi-PC acceptance. Android is a later phase.
- Preserve customer business data. Imports must preview counts/totals, validate mappings and references, create a safety backup, be repeatable, and never silently overwrite data. The old browser app's sample/testing records are not production data and do not need to be restored into this desktop app. Keep any one-off compatibility migration separate from the general-purpose importer.
- Enforce permissions and stock ownership in backend services, not only by hiding UI.
- [x] Add a fail-safe module-to-test impact map and CI preview: focused checks for isolated UI/notification changes; full regression for database, security, backup/restore, IPC, stock, finance, imports, LAN host and unknown changes. Full CI remains enforced during rollout and before release.
- Staff must see only their assigned shop and must not see purchase cost or owner profit data.
- No product/customer photos are required in the database.

## Phase 1 — Windows desktop foundation
- [x] Electron desktop shell with context isolation, sandboxing, navigation restrictions, and CSP.
- [x] Windows NSIS installer configuration and GitHub Actions build workflow.
- [x] Per-user app data directory, SQLite WAL mode, foreign keys, and versioned schema migrations through version 32, including supplier-return GST allocation and normalized product icon/HSN/inclusive-price metadata.
- [x] SQLite-backed persistence for the existing app-state key.
- [x] First-owner setup, owner sign-in, scrypt password hashing, expiring in-memory sessions, and temporary lockout after repeated failed sign-ins.
- [x] Owner-authenticated manual backup, automatic daily encrypted backups (30-day default retention), pre-import and pre-restore safety backups; owner can select another drive and retention period.
- [x] Validated legacy JSON backup selection, preview, duplicate-IMEI checks, and import into the compatibility app-state key.
- [x] Owner-controlled shop/godown and product master-data APIs; product plus opening-stock creation is atomic.
- [x] Historical Windows x64 installer build #1034 on commit `4e7b83af58292666d3d9619d5e61ab322195b637`: 203/203 automated tests passed and artifact `16439161790` was uploaded. The latest verified Windows CI baseline is now #1578, recorded at the top of this roadmap.
- [x] First shared modern design pass for operational pages: consistent headings, card panels, form rows, tables and responsive layouts. Dashboard is excluded; approved Sale, Product List and Add Product layouts are preserved.
- [x] Browser smoke run #324 passed: demo isolation/reset, navigation across 23 sections, 12 major page screenshots captured, renderer scripts parsed and no browser runtime errors.
- [x] Add guided numbered step headers and short instructions to purchase, transfer, stock-out, returns, damage, replacement, supplier payment, stock adjustment, barcode, location, category and staff workflows.
- [x] Visual audit completed in browser run #50304474616: 20 page screenshots captured and manually reviewed, including Dashboard; every workspace heading starts consistently below the top bar. Dashboard design remains unchanged.
- [x] Page navigation resets scroll to the top; the desktop workspace margin no longer vertically centers short pages; Chromium verifies the heading position across all 20 captured screens. Dashboard layout remains unchanged.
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
- [x] Public demo deployment is intentionally NOT part of the commercial release. Owner confirmed no public source/installer/demo publishing. Local sample-only demo exists; see docs/CURRENT-AUDIT-REGISTER.md for private demo isolation and delivery tasks.
- [ ] Review the demo on a real phone/browser. This mode uses browser compatibility workflows and sample data only; it does not simulate the installed SQLite backend, physical barcode scanner or label printer.

## Three-shop shared-ledger deployment — software implemented; physical acceptance pending

- [x] One owner-controlled host PC owns the encrypted SQLite database and database key; shop clients never open the database file directly or receive the key.
- [x] Local IPC and remote LAN commands use the same registered business-command dispatcher and domain services.
- [x] Host transport uses HTTPS on a private IPv4 interface, TLS 1.2/1.3 and a pinned SHA-256 certificate fingerprint; requests are size-limited and rate-limited.
- [x] One-time pairing codes expire, are single-use, and create revocable device credentials. Device credentials are protected with Windows DPAPI/safeStorage.
- [x] Every client command is allowlisted, authenticated against the paired device and central staff session, forced to the paired shop, and protected by persistent replay receipts.
- [x] Staff clients cannot access owner administration, purchase intake/cost, database files, backups, imports or host settings.
- [x] Safe default while the host is unreachable: clients fail closed and do not create a second local business ledger. Pending request identifiers prevent duplicate re-submission after an ambiguous network timeout; if a response is lost after the host commits, staff must inspect host history before manually creating a new transaction. This is not an offline sales queue.
- [ ] Real-PC acceptance: pair three shop PCs, test simultaneous sales/transfers, host restart, network loss/retry, device revocation, Windows Firewall behavior and recovery to replacement hardware.
- Do not install independent business databases at each shop and assume they share stock. One host must remain available for shared multi-shop operations.

## Customer onboarding and data portability\n- Treat data portability as a permanent commercial product feature, not a one-time developer migration script.\n- A customer switching from another software must be able to export their data there, map it in Shekh Stock, inspect a preview, correct errors, and import safely.\n- Keep the import engine modular: generic CSV/XLSX/JSON readers plus separate source-software adapters, with a visible import history and downloadable error report.\n- Never merge unknown fields or conflicting records silently; ask the customer to resolve duplicates or choose an explicit merge/skip policy.\n\n## Commercial product architecture rules
- Keep the normalized inventory and transaction engine business-type neutral: product types, units, categories, locations, batches, prices, taxes, suppliers, customers, and stock movements must not assume mobile-phone-only workflows.
- Keep mobile-only features such as IMEI/device identity as optional product capabilities, not requirements for every product.
- Keep business vertical presets (mobile shop, wholesale, general retail, medical/general store) and their screen/design changes out of this desktop completion phase; do not redesign the approved UI until the owner requests it.
- Plan licensing as a separate entitlement layer: licensed user seats, concurrent sessions, devices, shops/locations, and optional modules must be independently enforceable. Installer scope (current Windows account vs all Windows accounts) is not a license entitlement.
- Commercial release security requires tested authorization at every backend entry point, durable audit history, safe backup/restore, data migration reconciliation, and license tamper resistance. Do not market the current testing build as production-ready.

## Later phases — deliberately out of current scope
- [x] Private-LAN central host/client software is implemented; real multi-PC owner acceptance remains pending under W10. Do not confuse this with a future public/cloud server.
- [ ] FUTURE PHASE — Android interface using the same permissions and central API; start only after current Windows release audit and commercial release gates pass.
- [ ] FUTURE PHASE — iPhone support after the Windows and Android workflows are stable.

## Approved future product expansion (planning accepted; not current release scope)
- [ ] FUTURE PHASE — **Separate Repairing Workspace:** distinct dashboard/navigation, one-click switching from Stock Management, repair jobs, repair-parts stock, customer/device intake, IMEI/model/problem details, technicians, parts usage, labour charges, payments, repair status, invoices and reports. Share core customers and inventory where appropriate; keep repair profit separate from normal sales.
- [ ] FUTURE PHASE — **Multi-Business Profiles:** activation-time business selection for Mobile, Medical, Grocery, Clothing, Electronics, or Other. Keep a business-neutral core (users, locations, products, inventory, purchases, sales, invoices, reports, backups) and enable industry-specific modules/settings (e.g. mobile IMEI/repairing, medical batch/expiry, grocery weight/expiry, clothing size/colour).
- [ ] FUTURE PHASE — Allow changing business profile later only through a compatibility-checked migration.
- [ ] Architecture planning may happen during current work, but implementation starts after the Mobile Shop release is stable. Do not delay current release work with these future modules.

## Verified current status

Latest verified Windows product build: run #1539 on `desktop-foundation` commit `3d9785e1445b4dd51442a94614f0b3fc860644de` (18 December 2026):
- 327/327 application tests and 29/29 isolated encryption tests passed; dependency audit reported 0 vulnerabilities.
- Windows x64 NSIS installer artifact `17213841450` was uploaded (132,624,871 bytes; 14-day retention).
- Browser smoke run #378 passed on barcode scan/cart validation.
- Run #1537 verified full accessory inventory lifecycle reconciliation; run #1539 verified staff reassignment/reset/deactivation session revocation.
- Production encrypted database and encrypted backup/restore paths are integrated. Schema version is 32.
- Shared-host LAN service and shop-client mode are implemented in software; real multi-PC/network acceptance remains pending.
- Installer is unsigned because no code-signing certificate is configured.

The approved Dashboard layout remains unchanged. Installed Windows mode uses normalized encrypted SQLite for active business workflows; renderer compatibility state is a cache, not a competing transaction source. Browser compatibility behavior remains separate. The shared host owns the only business database; paired shop clients use central authorization and shop-scoped commands.

Automatic backups create one verified encrypted snapshot per India calendar day, with 30-day default retention and configurable retention. The default path is under the Windows user-data folder; the owner must select the second HDD/drive in Settings before relying on it as an off-device backup. If the filesystem cannot flush directory metadata, the app warns and preserves older snapshots.

The old browser testing dataset is not required for a fresh installation. Legacy migration remains optional, owner-controlled, backup-protected and reconciliation-gated. Do not use this development build as the only live-business record system until real Windows install, second-drive backup/restore, replacement-host recovery, multi-PC operation and physical barcode hardware have been accepted.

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


## Windows desktop foundation verification — 18 December 2026 (run #1579)

- Windows workflow run #1579 succeeded on `desktop-foundation` (workflow commit `170c12e76e7528d6766726db1f01154a05cb0abb`).
- **335/335 application tests** and **29/29 isolated encryption tests** passed; npm audit reported **0 vulnerabilities**.
- Windows installer build, previous-version upgrade, same-version reinstall, uninstall/user-data preservation, first-run/owner recovery, encrypted SQLite native module, backup/restore and Windows DPAPI safeStorage checks all passed.
- Installer artifact: `17242961517`; dependency lockfile artifact: `17243680451`.
- Browser smoke #392 also passed. GitHub Actions use v7 action majors; Node 20 action-runtime and `punycode`/`url.parse` warnings are absent. A separate upstream npm deprecation notice remains for `boolean@3.2.0`, with no known security advisories.
- **Remaining release work is physical acceptance and signing:** owner-PC install/offline persistence, second physical disk backup/restore, recovery on a replacement profile/PC, shop authorization and stock reconciliation, GST approval, actual multi-PC private LAN, scanner/printer both label sizes, and trusted installer code signing. CI success is not production approval.
- Preserve the approved Dashboard/theme and continue on `desktop-foundation`; `main` remains untouched.


## Continuation update — 19 December 2026

- Windows CI #1709 / run ID `50469753094` failed at application test 355: 388/389 passed; the pending shop-client request write-failure test expected a rejection but the fixture intercepted the final JSON path rather than the UUID-suffixed temporary file. Installer and later Windows smoke steps were skipped.
- The current `desktop-foundation` test file now intercepts the temporary path prefix (`pendingPath + "."`). This correction is source-inspected but awaits a fresh successful Windows workflow; do not mark LAN queue/Windows CI verified yet.
- Backup/Restore source audit continued across automatic backup, restore, encrypted key storage, interrupted restore recovery, IPC/preload and backup tests. Existing coverage was found for integrity/foreign-key checks, wrong-key/corrupt backups, safety backups, staged restore/rollback, interrupted recovery, symlink defense, retention, changed destination and unsupported Windows directory flush. No new reproducible production defect confirmed; physical W04–W06/W12 acceptance remains outstanding.
- Next: verify the fresh Windows CI for the corrected queue test, then finish Backup/Restore status/configure/error reporting and startup key-recovery coverage. Work only on `desktop-foundation`; `main` and the approved Dashboard remain untouched.


## 19 December 2026 — Recovery-record validation checkpoint

- **Implemented (CI pending):** Startup now validates the complete structural shape of the owner recovery record before treating the existing confirmation marker as proof that recovery is configured. Required canonical base64 lengths: salt 16 bytes, nonce 12 bytes, ciphertext 32 bytes, tag 16 bytes. Malformed records re-enter the owner confirmation flow; cancellation preserves the old record.
- **Regression added (CI pending):** malformed confirmed recovery record test covers cancellation/preservation and successful replacement.
- **Commits:** source `21c5e4daf77cfd1441526ade61637b3ffc2be1c0`; test `3292855dd4a163fa015532f4e6f1dde73955fa83`.
- **Release gate:** no Windows workflow run is currently returned for the test commit. Previous run #1709 failed 388/389 at pending-request queue test and skipped installer/Windows smoke checks. Do not mark LAN or Backup/Restore complete until fresh CI passes.
- **Next:** obtain fresh Windows workflow run; if push did not trigger, trigger the existing workflow on `desktop-foundation`. Inspect installer, upgrade/reinstall/uninstall, owner recovery, encrypted SQLite and DPAPI steps. Continue automatic backup status/configuration/error audit and owner hardware acceptance. Keep `main` and Dashboard untouched.


- **Live CI status:** Windows workflow #1719 / run ID `50475801858` started for the new recovery-record validation regression. Dependency advisory step passed; automated test suite is in progress. Installer, upgrade/reinstall/uninstall and Windows recovery smoke checks have not yet run. Keep this milestone CI-pending.


### Backup & Restore — automatic error-state hardening (19 December 2026)

- [x] Windows CI #1719 passed all 19 steps on recovery-record integrity regression commit 3292855dd4a163fa015532f4e6f1dde73955fa83.
- [x] Fix automatic backup preflight failures not being reflected in status (40a055a472280901ff97878d88bd4875ed9243f7).
- [ ] Verify regression test and fix through Windows CI #1721 / run 50477471616 (in progress at checkpoint).
- [ ] Complete owner UI/IPC backup error mapping audit and physical W04–W06/W12 acceptance.


## 19 December 2026 — Backup & Restore audit continuation

- Windows CI #1720 and #1721 passed. The backup preflight-cleanup error status regression is verified by #1721.
- Owner-only backup controls and trusted IPC were reviewed. A UI observability gap was fixed: the Owner status view now shows filesystem durability warnings and quarantined legacy plaintext backup count, alongside last verified snapshot and errors. Regression assertions added.
- Code commits: `4f778bd84139e298e77cfd3c019fc14600031787` and `3d116a1c14910a5eb45756e2d70aea718bb17c17`.
- CI #1722/#1723 and browser smoke #401/#402 are the active verification gates. Backup & Restore remains IN PROGRESS until those runs pass and the source/test review is closed.
- Keep W04–W06/W12 as physical owner acceptance; software CI cannot verify a real second disk or replacement PC.


## 19 December 2026 — Backup & Restore software audit closed

- [x] Automatic backup preflight failures are reflected in status; regression verified by Windows CI #1721.
- [x] Owner-only Backup & Restore controls and trusted IPC authorization audited.
- [x] Owner status view surfaces last verified backup, last error, filesystem durability warning and quarantined legacy plaintext backup count.
- [x] Final Windows CI #1723 / run 50478249361 passed all 22 steps on commit 3d116a1c14910a5eb45756e2d70aea718bb17c17.
- [x] Browser smoke #402 / run 50478249358 passed all 10 steps on the same commit.
- [ ] Physical owner acceptance W04–W06/W12: second drive, actual restore drill, replacement PC/profile recovery. Keep release gate open until owner verifies.
- **Next module:** Permissions, Stock & Accounting audit; then LAN Security & Multi-PC.


## 19 December 2026 — Permissions, Stock & Accounting audit started

- Backup & Restore software audit closed DONE — VERIFIED on Windows CI #1723 (22/22 steps) and browser smoke #402 (10/10 steps), both for code SHA 3d116a1c14910a5eb45756e2d70aea718bb17c17. Physical W04–W06/W12 remains open for owner acceptance.
- Began review of role authorization, shop/location isolation, stock movement invariants, FIFO costing, returns/damage/replacements and financial ledger reconciliation.
- Confirmed existing test coverage for owner/staff separation, shop-scoped histories, hidden staff purchase cost, transfer approvals and exact IMEIs, stock adjustment, FIFO/manual batch consumption, profit and supplier ledger reconciliation.
- Found and fixed unsafe extended-cost aggregation in stock-out and normalized stock adjustment paths; added a regression ensuring overflow rejects atomically without stock writes. Commit `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`.
- [ ] Verify focused inventory tests and full Windows/browser CI for the new fix.
- Module remains IN PROGRESS. Next inspect transaction invariants and reconciliation across stock balance, batch layers, devices, movements, sales, returns and damage records.


## 19 December 2026 — Transfer cost safety checkpoint

- Added a safe-integer guard to FIFO batch-cost aggregation during transfer dispatch. A focused regression verifies overflow rejection leaves transfer status, source/destination balances and source batch quantities unchanged.
- Code and regression are retained on `desktop-foundation` at commit `bab8e507226ccb992863e433b502aeefb2b9df8f`; full project tree restored and preserved at follow-up commit `2a81eb64183e0f120d991e73bf563834ae41db1f`.
- Verification is pending: the currently running Windows CI #1724 is for earlier commit `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`, not the transfer guard commit. Do not mark transfer guard verified until a workflow covers it.


## 19 December 2026 — Stock & Accounting arithmetic hardening checkpoint

- [x] Transfer FIFO extended-cost overflow guard and atomic regression are covered by Windows CI #1725 / run 50484530133 (22/22) on code tree 2a81eb64183e0f120d991e73bf563834ae41db1f; browser smoke #403 / run 50484530075 passed 10/10 on that same tree.
- [x] Damaged customer-return extended-cost multiplication now rejects unsafe totals before writing damage records; transaction rollback is tested. Code commit 63353455c8b658515e31f8e3ef08ced7f2c6433b.
- [x] Multi-product stock-out and stock-adjustment aggregate costs and quantities are checked before writes; aggregate-overflow regression added. Code commit 81bcc9a960bbe868cef532c72cda7035d37d3f7a.
- [x] Corrected the damaged-return regression fixture to temporarily drop/recreate the completed-sale-item immutability trigger only inside test setup; production immutability remains enforced. Commit 897d741529751b642d9b0bddabc9b12803d7c3ee.
- [x] Windows CI #1728 / run 50485788209 passed all 22 steps on 897d741529751b642d9b0bddabc9b12803d7c3ee; automated suite 399/399 passed, plus licence, encrypted SQLite/WAL/wrong-key, installer, upgrade/reinstall/uninstall, first-run recovery, native module and DPAPI checks.
- [ ] Permissions, Stock & Accounting remains IN PROGRESS: continue reconciliation across inventory balances, batches, devices/IMEIs, stock movements, sales/returns/damage/replacements and supplier ledger; do not close until all reviewed paths and regressions are verified.
- [ ] Physical Backup & Restore owner acceptance W04–W06/W12 remains open (second physical drive, restore drill, replacement PC/profile).
- Next after module closure: LAN Security & Multi-PC audit. Keep main and approved Dashboard/theme unchanged; no installer delivery unless requested or a major module is ready for owner testing.


## 19 December 2026 — Stock adjustment quantity boundary verified

- [x] Positive stock adjustment now checks the resulting per-location quantity with Number.isSafeInteger before any writes. Regression seeds a MAX_SAFE_INTEGER batch/balance and verifies +1 is rejected with balances and batch layers unchanged. Commit c31e435e4a910edf5fd132557711d161644695db.
- [x] Windows CI #1729 / run 50486482192 passed all 22 steps on c31e435e4a910edf5fd132557711d161644695db; automated suite 399/399 passed, including aggregate cost and quantity boundary regressions, encrypted SQLite/WAL/wrong-key, installer, upgrade/reinstall/uninstall, first-run recovery, native module and DPAPI checks.
- Permissions, Stock & Accounting remains IN PROGRESS pending remaining ledger reconciliation and full source-path audit.


## 19 December 2026 — Returned mobile resale workflow verified

- [x] Good-condition customer-returned mobile IMEIs (status returned) are now accepted by both sale price lookup and sale consumption. Successful resale changes the device to sold and decrements the original batch and shop balance. Code commit 80bdbef6bc463406a6b9a5a8fce122fa5fd16c93 plus follow-up 138ef353c91a4c15573b3674327c24b4d6b42500.
- [x] Regression covers purchase → sale → good return → resale of the same IMEI and checks device, batch and inventory balances.
- [x] Windows CI #1730 / run 50487329573 passed all 22 steps on 138ef353c91a4c15573b3674327c24b4d6b42500; automated suite 400/400 passed, including the new returned-IMEI resale regression. Installer, upgrade/reinstall/uninstall, first-run recovery, encrypted SQLite/WAL/wrong-key, native module and DPAPI checks passed.
- Permissions, Stock & Accounting remains IN PROGRESS pending remaining source and ledger reconciliation; do not close the module yet.
