# Module Integration Audit

Current snapshot: 6 December 2026  
Branch: `desktop-foundation`  
Latest verified code: `907a933156ad8a2fb59b38d8778cce234fd5f874` (Windows CI run #612; schema v23).

## Current status (supersedes older point-in-time notes below)

- The approved dashboard layout/theme is unchanged. Its refresh now reads normalized SQLite dashboard summaries and inventory overview; a legacy compatibility calculation still runs before the normalized refresh, so the renderer fallback should be removed after cutover parity is established.
- Owner sign-in now hydrates the renderer catalog, locations, batches, barcodes, accessories and IMEIs from normalized SQLite. Browser smoke test #234 verifies that this cache is rebuilt after restore.
- Normalized purchase, multi-item sale, customer-return, purchase-return, supplier-payment, stock-out, stock-adjustment, transfer, damage, replacement, inventory overview, sales-history and dashboard service/UI paths exist. Stock In now supports product-barcode selection and appending scanned mobile IMEIs; each normalized purchase batch receives a unique Code 39 barcode.
- Legacy compatibility workflows and normalized SQLite workflows still coexist. Do not silently combine their balances or allow both paths to mutate the same business operation. The remaining release gate is an audited source-of-truth cutover with migration reconciliation and end-to-end parity tests.
- Completed invoices are immutable/read-only in history. Owner and staff invoice details support printing saved invoice snapshots.
- Staff use a dedicated shop-scoped workspace; backend authorization hides purchase cost/profit and restricts stock/device operations. Continue testing every remaining UI-to-IPC path.
- Automatic SQLite backup destination/retention is owner-configurable; latest integrity-verified backup status is visible. Actual restore to a second disk and recovery after primary-disk loss still need Windows acceptance.
- Browser smoke test #234 passed, including normalized Stock In barcode/IMEI scanning and catalog hydration after restore. Windows CI run #612 passed 127/127 tests, dependency review (0 vulnerabilities), Windows x64 installer build and artifact upload `15978792597`. CI does not prove physical Windows, printer/scanner or offline/restore acceptance.
- Approved future work is recorded in `docs/ROADMAP.md`: separate Repairing Workspace and Multi-Business Profiles. These are not part of the current Mobile Shop release and must not delay it.

## Release and CI baseline

- GitHub Actions run `47521089903` (run #526, commit `c31fc8bce44176a6dd71fff8712a0644e5a62d2b`) completed successfully.
- All 109 automated tests, dependency advisory review (0 vulnerabilities), Windows x64 NSIS installer build, and installer artifact upload passed.
- The preload/main-process IPC contract audit found 58/58 invoke channels matched exactly one trusted handler; regression tests enforce channel parity, renderer-to-preload method exposure, and owner-only notification, staff workspace and backup-configuration gates.
- This verifies the CI build, not installation or runtime behavior on a user's Windows PC.
- `main` is not part of this audit or change set.

## Source-of-truth rule

The renderer currently has two separate business-data paths:

1. Compatibility state: `db` in `index.html`, saved under `shekh-stock-v3` through the restricted storage bridge into SQLite `app_kv`.
2. Normalized business records: relational SQLite tables accessed through `window.shekhDesktop`, preload allow-list, trusted IPC handlers, and commerce/inventory services.

They are not yet interchangeable. A normalized record is not automatically reflected in legacy `db`, and a legacy sale/stock mutation is not automatically represented in normalized tables. Do not switch the visible dashboard or stock figures until each module has a tested source-of-truth path.

## Module integration matrix

| Module / operation | Current visible path | Normalized SQLite path | Status / gate |
|---|---|---|---|
| Owner setup and login | Desktop auth screen | `security/auth.cjs` via trusted IPC | Integrated; staff UI remains intentionally restricted until all screens are permission-audited |
| Staff users / shop assignment | SQLite-backed settings UI | Auth service | Integrated backend and UI; verify each screen's role gate before enabling staff broadly |
| Locations / shop and godown | Legacy location model still exists | `createLocation`, `getLocations`, GSTIN update | Partial bridge; location creation can sync into SQLite, but all legacy location changes need reconciliation |
| Product catalog | Legacy product arrays remain in renderer | `createProductWithOpeningStock`, `getProducts` | Partial bridge; product creation is mirrored, but full edit/delete/category/zero-stock behavior needs parity audit |
| Opening stock | Legacy arrays plus product-create bridge | Batch/device opening stock in commerce service | Partial; only the bridge path is normalized. Do not assume old stock arrays are reflected |
| Purchases | Legacy compatibility data still exists | `createPurchase`, purchase history/details | Separate normalized purchase UI exists; legacy purchase workflow is not cut over |
| Sales / invoices | `completeSale()` writes legacy `db.sales` | `createSale`, normalized sale history/details | **Not integrated**; legacy sales and normalized sales are separate. Dashboard still reads legacy sales |
| Dashboard KPIs / charts | `renderDashboardSummary()` reads `db.sales`, `db.devices`, `db.accessories`, legacy valuations | `getDashboardSummary()` exists | **Not integrated**; retain current dashboard design, but do not change its data source until reconciliation and date-range parity tests pass |
| Sales history / invoice view | Legacy history renders `db.sales`; separate SQLite history panel exists | `getSalesHistory`, `getSaleDetails` | Partial / dual view; avoid editing finalized invoices; normalized history is read-only |
| Inventory overview / valuation | Legacy location stock and valuation remain in renderer | `getInventoryOverview()` and normalized dashboard summaries | Separate SQLite overview panel; legacy and normalized quantities are not merged |
| Accessories stock out | Legacy stock-out history plus new SQLite stock-out form | `createStockOut()`, FIFO/manual batch layers | Normalized accessory path exists; visible legacy stock-out path is still separate |
| Mobile stock out | Legacy device operations exist | `createStockOut()` selects exact IMEIs, snapshots identity/cost, updates balance and batch, and excludes removed devices from other workflows | Normalized IMEI workflow and tests integrated; legacy screen cutover and Windows hardware verification remain |
| Stock adjustment | Legacy compatibility workflow exists | Owner-only normalized adjustment, batch layers | Normalized accessory adjustment exists; mobile adjustment is explicitly blocked pending IMEI handling |
| Transfers | Legacy transfer state still exists | Create/dispatch/partial receive; IMEI transfer device records | Normalized UI supports owner approve/reject controls; backend blocks dispatch until owner approval for staff requests and audits decisions. Owner notifications and full workflow parity remain open |
| Owner notifications | Legacy toast notifications remain in compatibility UI | Schema v21 triggers, owner-only inbox API and read actions | Low-stock alerts are per product/location and resolve on stock recovery; staff transfer requests notify owner and resolve on decision. UI badge/inbox integrated; live multi-PC delivery remains unverified |
| Customer returns | Legacy return records may exist | `createReturn()` / normalized return form | Normalized path exists; legacy return flow remains separate until reconciliation |
| Purchase returns / supplier payments | Legacy compatibility records may exist | Supplier ledger service and normalized forms | Normalized paths exist; full legacy parity and reporting verification remain |
| Damage / replacement | Legacy damage records may exist | Normalized damage records plus immutable replacement receipts, replacement batches, stock movements and new-IMEI device records | Backend, normalized receive form, history and regression tests integrated; legacy cutover and Windows runtime verification remain |
| Barcode scan / print | Legacy barcode helpers and forms | Normalized sale barcode entry exists in separate SQLite sale UI | Partial; scan-to-cart, label sizing, direct printer behavior need Windows hardware verification |
| GST invoices | Legacy invoice rendering and normalized sale invoice snapshots | `invoice_type`, GSTIN/state/payment snapshots in schema v20 | Backend snapshot fields exist; validate full UI tax calculation, seller GSTIN permissions, and invoice output |
| External CSV import | Owner-only import wizard | Profile mapping, preview, duplicate policy, backup-before-commit | Integrated for supported profiles; expand profiles only against actual export formats |
| Legacy backup migration | Owner-only preview and staged import buttons | Catalog, stock, transaction planners and reconciliation | Safety-gated; staging does not switch active screens. Old `main` browser data is not required for this project |
| Backup / restore | Owner-only toolbar controls | Verified manual backup/restore, daily automatic snapshots, selectable destination, configurable retention, integrity-checked latest-backup status | Backend and focused tests passed in Windows CI run #560 (116/116); verify on actual Windows machine and second-disk target |

## Confirmed safety boundaries

- Main-process privileged IPC handlers use a trusted local frame check.
- Preload exposes an explicit API allow-list.
- Legacy storage bridge permits only the known compatibility keys.
- Migration stages create and integrity-check a SQLite backup before writes.
- Catalog, stock, and transaction migration are separate stages with read-only preflight and reconciliation.
- Stock planner counts IMEI devices and accessory quantities as physical on-hand; batches are cost/price layers and are reconciled rather than added, preventing double-counting.
- Normalized mobile stock-out is IMEI-specific and integrated; mobile stock adjustment remains blocked until its own IMEI-aware adjustment flow exists.
- Owner notifications are persisted in SQLite and generated by balance/transfer triggers, so low-stock and transfer-request events do not depend on renderer state; notification read/list APIs are owner-only.
- Completed sales and imported historical records have immutability protections in the normalized layer.

## Next safe implementation sequence

1. Add IPC/preload/UI integration tests for every visible normalized workflow, including replacement receipts, notification inbox and shop scoping.
2. Build a module-by-module parity test suite for purchase, sale, returns, damage/replacement, transfers, stock adjustments, and barcode-to-cart.
3. Verify owner notifications across two Windows shop PCs, including transfer requests and low-stock recovery.
4. Verify the latest installer on a real Windows PC: first-run setup, offline launch, database location, backup/restore and second-disk backup.
5. Verify barcode scanner/printer hardware and both label sizes on Windows.
6. Only after parity tests and data reconciliation, make Dashboard consume normalized summary data while preserving the approved layout and Today default.

## Cutover prohibition

Do not delete or bypass the compatibility `db` model, do not switch Dashboard KPIs to normalized SQLite yet, and do not merge normalized and legacy totals by simply adding them. First prove each source's record coverage and reconcile quantities, invoice totals, costs, returns, and dates.


## Update — 5 December 2026: IMEI mobile stock-out
- Schema v19 adds immutable `stock_out_device_items` snapshots for exact IMEIs, source location and purchase cost.
- Mobile stock-out validates one available IMEI per unit and updates location balance, batch quantities, stock movement and audit history in one transaction.
- Removed IMEIs are excluded from available-device, sale, damage and transfer workflows.
- The normalized Stock Out form now supports multi-select IMEIs for mobiles and FIFO/manual batch removal for accessories. CI verification is pending.
\n\n## Update — 5 December 2026: transfer approval and company replacements\n- Staff-created transfers remain requests until owner approval; rejection does not move stock. Owner decisions and dispatch are audited.\n- Schema v20 adds immutable replacement receipts linked to a damage record. Accessory receipts can be partial; mobile receipts require a new unique IMEI and create a new in-stock device without restoring the damaged device.\n- Replacement stock enters a distinct batch and stock movement, with a separately stored unit cost; it is not counted as a supplier purchase or sales profit.\n- The normalized replacement receive form and history are available in the Damage & Company Replacement section.\n- Windows CI run #501 passed all 104 tests and built/uploaded the x64 installer. Real-PC runtime verification remains pending.\n\n\n## Update — 5 December 2026: owner notifications and schema v21\n- Persistent owner notifications are stored in SQLite. Inventory-balance triggers create a low-stock alert when a product reaches its configured per-product threshold at a location, resolve it when stock recovers, and re-open a new alert on a later low-stock episode.\n- Transfer insert triggers notify the owner of staff-created requests; approval/rejection resolves and marks the request alert read. Owner-created transfers do not generate request alerts.\n- Owner-only inbox APIs list notifications, mark one read, and mark all read. The renderer has a top-bar unread badge and Notifications screen.\n- Windows CI run #516 passed all 105 automated tests and built/uploaded the Windows x64 installer. Real-PC and multi-PC runtime checks remain pending.\n

## Update — 5 December 2026: IPC contract coverage and CI run #519
- Static audit confirms 56 preload invoke channels and 56 trusted main-process handlers match exactly, with no duplicates or unmatched channels.
- Added automated regression coverage for IPC channel parity, owner-gated notification API exposure, and verifying the dedicated staff workspace and owner-only automatic backup controls.
- Extended operational-history regression coverage to explicitly assert the replacement ledger is present.
- Run #519 passed 108/108 tests, dependency review, Windows x64 installer build, and installer artifact upload. Artifact retention is 14 days.
- This is not a complete UI-to-service end-to-end audit and does not verify actual installation/runtime on the owner's PC or live multi-PC notifications.


## CI verification update — 5 December 2026 (run #526)

- 109/109 automated tests passed; no failures or skips.
- Dependency advisory review reported 0 vulnerabilities.
- Windows x64 NSIS installer build and artifact upload succeeded (artifact ID `15933356748`, 14-day retention).
- Static IPC channel parity and renderer/preload bridge contract tests passed.
- Actual installation, offline launch, database persistence, backup/restore, and hardware workflows still require testing on the owner's Windows PC.


## CI verification update — 5 December 2026 (run #549)

- Commit `5545da7bc0a403265cfbf0b701b663e9bf636431` completed Windows workflow run #549 successfully.
- All **112/112 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review completed successfully; Windows x64 NSIS installer built and uploaded as artifact `15936703790` (14-day retention).
- The installer is unsigned because no code-signing certificate is configured.
- The run verifies compilation, automated behavior, and packaging only. Actual install/launch, first-owner setup, offline persistence, restore, second-disk backup, barcode scanner and printer testing remain physical-PC acceptance tasks.
- Staff mobile stock requests are quantity-only; owner approval assigns the exact IMEIs before dispatch. Regression tests now cover duplicate/reserved IMEI protection and the full request/dispatch/receipt path.


## CI verification update — 6 December 2026 (run #560)

- Commit `98e139687a4ab19545dc9dac3ac258fbccef1484` completed Windows workflow run #560 successfully.
- All **116/116 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer built and uploaded as artifact `15974994433` (14-day retention).
- Owner-only automatic backup folder/retention configuration, persisted settings, latest verified backup status, and safe retention pruning are included in this verified build.
- Browser smoke test for the owner/staff UI changes passed in workflow run #556 / UI run #214.
- The installer remains unsigned because no code-signing certificate is configured. Real-PC install, offline persistence, restore, second-drive, barcode scanner and printer acceptance tests remain outstanding.


## CI verification update — 6 December 2026 (run #562)

- Commit `3d8f29bb768b7c142e60f20d6e2ef8200578e53f` completed Windows workflow run #562 successfully.
- All **117/117 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer built and uploaded as artifact `15975368193` (14-day retention).
- Browser smoke test run #215 passed, including renderer script/page checks after adding the read-only normalized invoice print action.
- This verifies automated tests and packaging only; real Windows installation, printer hardware, offline persistence and second-drive restore still need physical-PC acceptance.


## CI verification update — 6 December 2026 (run #564)

- Commit `66816017909a342a2fb3dc777e914bb717de75c1` completed Windows workflow run #564 successfully.
- All **118/118 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer uploaded as artifact `15975354250` (14-day retention).
- Browser smoke run #216 passed after product cards were updated to distinguish Mobile, Accessory and Other types.


## CI verification update — 6 December 2026 (run #566)

- Commit `e509a03da9396e332a386db2910c2ac0f3528d08` completed Windows workflow run #566 successfully.
- All **119/119 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer uploaded as artifact `15975328622` (14-day retention).
- Browser smoke run #217 passed. Staff sale completion and read-only sales history now expose a scoped Print Invoice action using the saved SQLite invoice snapshot.


## CI verification update — 6 December 2026 (run #579)

- Commit `a593bd970391f45b6002d57cab22b5e6c713be52` completed Windows workflow run #579 successfully.
- All **122/122 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer uploaded as artifact `15976098168` (14-day retention).
- Schema v22 good/damaged customer return handling passed accessory, mobile IMEI, idempotent replay, supplier-return compatibility, restore and migration tests.


## CI verification update — 6 December 2026 (run #581)

- Commit `ab8d9ad99fd5ebe64e37f06da5c7f4ad8218bd92` completed Windows workflow run #581 successfully.
- All **123/123 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer uploaded as artifact `15976082693` (14-day retention).
- Browser smoke run #219 passed after adding returned-good/damaged quantities to read-only SQLite invoice details.


## CI verification update — 6 December 2026 (run #585)

- Commit `3e7631c8ec14c5b2de08953b2b4039255eef1694` completed Windows workflow run #585 successfully.
- All **123/123 automated tests passed**, with zero failures and zero skips.
- Dependency advisory review passed; Windows x64 NSIS installer uploaded as artifact `15975689430` (14-day retention).
- Profit-summary regression coverage confirms only good customer returns restore cost credit; damaged returns keep their cost in COGS and appear separately in damage loss.
