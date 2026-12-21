> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative application baseline is schema v38, application SHA `de03ab9369067de2f4fa70c5220b932b7c230aae`, Windows CI #1785 / run `50756039274` SUCCESS (22/22 steps; 408/408 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

> **Supersession notice — current verified status as of 18 December 2026**
> This audit's dated sections below are historical snapshots. In particular, statements below that production encryption is not integrated, that the production database remains plaintext, or that the central host/client transport is not implemented are superseded by the current code and the later deep audit.
>
> Current status: production encrypted SQLite, DPAPI/safeStorage key protection, owner recovery-code handling, encrypted backup/restore, and the private-LAN host/client security boundary are implemented on `desktop-foundation`. The host remains off by default. Latest recorded Windows CI run #1578 passed 335/335 app tests, 29/29 isolated encryption tests, dependency audit (0 known vulnerabilities), Windows installer/native-module/DPAPI smoke checks. Physical owner-PC and multi-PC acceptance remains pending. The installer is unsigned pending a trusted code-signing certificate.
>
> Existing automated coverage is substantial: `tests/security-inventory.test.cjs` exercises purchase-to-batch creation, FIFO/manual batch sale, mobile IMEI lifecycle, returns, damage, replacement, stock-out, supplier returns, profit and location valuation reconciliation; it also includes full accessory lifecycle reconciliation and rollback checks. `tests/ipc-contract.test.cjs` checks normalized Stock Out/Customer Return trusted IPC adapters, and `tests/supplier-ledger.test.cjs` covers supplier ledger/GST arithmetic. The existing browser workflow already exercises normalized Stock Out with accessory FIFO, manual batch and exact mobile IMEI submissions, plus normalized Customer Return with both good and damaged conditions through a mocked desktop bridge. The Node integration tests separately exercise actual SQLite service/IPC transaction behavior. Final restored-workflow browser smoke run #390 (run ID `50331702309`) passed. GitHub Actions references are upgraded to Node 24-compatible v7 majors; browser smoke #392 (run ID `50332439244`) passed all steps, including screenshot upload, with no Node 20 or Node deprecation warnings in its logs. Windows build #1579 (run ID `50332176931`) has passed the full application test step and is continuing through installer/native-module/DPAPI checks.
>
> Use `docs/DEEP-AUDIT-RESULTS.md`, `docs/RELEASE-STATUS-RECONCILIATION.md`, and `docs/OWNER-WINDOWS-ACCEPTANCE.md` as the current source of truth. The remainder of this file is retained for historical audit context, not as a current implementation claim.

---

# Shekh Stock — Module Integration Audit

## Current verified snapshot — 11 December 2026

- Latest verified Windows product-code build: #1044, commit `e2049f45bd9e42c8345eb59ae8a0660dedbe7f02` on `desktop-foundation`; `main` remains untouched.
- Windows CI run #1044 succeeded: **207/207 app tests passed**, 0 failures; dependency audit reported **0 vulnerabilities**. Isolated encryption prototype passed **25/25 tests**; Electron encrypted-SQLite native-module/backup smoke check and Windows DPAPI key-store roundtrip passed.
- Isolated encryption prototype suite passed **25/25 tests**. Windows Electron encrypted-SQLite native-module and backup/restore smoke checks passed, as did Windows DPAPI key-store roundtrip. **Production database encryption is not integrated.**
- Windows x64 NSIS installer artifact `16498145647` uploaded (130,385,300 bytes; 14-day retention). Installer remains unsigned because no code-signing certificate is configured.
- Browser smoke run #331 passed on product-code commit `e2049f45bd9e42c8345eb59ae8a0660dedbe7f02`; run #332 passed on workflow/test commit `7d44b33787061cc63c35d96bc9360a043f37d6ad`. Both navigated the app sections and captured page screenshots; Dashboard remains excluded from styling assertions to preserve its approved design.
- Sale scanner, Stock In barcode scanner, and Stock In mobile IMEI scanner now use input debounce with Enter/change fallback. Browser tests verify the Stock In barcode and 15-digit IMEI paths without dispatching `change` or requiring an Enter suffix; physical scanner acceptance remains open.
- Deeper normalized-flow review confirms desktop SQLite Stock Out supports FIFO/manual batch removal for accessories and exact IMEI selection for mobiles; normalized Customer Return is linked to the original invoice and separates good/damaged condition. Current browser smoke coverage only identifies a legacy Stock Out barcode/batch; it does not submit and reconcile a normalized Stock Out. Full normalized Customer Return UI submission is also not yet covered end-to-end in browser smoke. These are next test priorities.
- Daily automatic backups and integrity-checked restore logic exist, but the default backup destination is on the same system drive unless the owner configures another location. Second-HDD backup and real restore acceptance remain pending.
- Central host/client multi-shop synchronization, safe offline-write policy, production encryption, public Pages URL/phone review, and real Windows owner-PC acceptance remain open.
- Older verification entries below are historical snapshots; this section is the current baseline.

Current branch: `desktop-foundation`  
Latest verified Windows product-code build: run #1044  
Latest successful browser smoke tests: runs #331 and #332

## Release baseline

- Latest verified Windows CI run #1038 completed successfully: **207/207 automated tests passed**, dependency advisory review reported **0 vulnerabilities**, and the Windows x64 NSIS installer was built and uploaded as artifact `16439728083` (14-day retention). The installer is unsigned because no code-signing certificate is configured.
- Latest browser smoke run #324 completed successfully: isolated demo storage, sample data, demo reset and no Electron bridge passed; navigation across 23 sections passed and 12 major page designs were captured for review.
- A shared modern styling pass was added for operational page headings, forms, cards, tables and responsive layouts, with guided numbered step headers added to purchase, transfer, stock-out, return, damage, replacement, supplier payment, stock adjustment, barcode, location, category and staff workflows. Dashboard styling remains excluded; the approved Sale, Product List and Add Product layouts are preserved. This is the shared visual baseline, not a claim that real-PC acceptance or every future page-specific refinement is complete.
- Browser smoke run #290 completed successfully. It covers protected navigation, normalized Stock In barcode/IMEI entry, product creation/editing, batch-barcode sale scanning, mobile opening stock, barcode labels, location-scoped category CRUD, supplier directory, dashboard/report SQLite summaries, desktop transaction cutover and catalog hydration after restore.
- Restore hydration verifies that products, locations, batches, accessory balances, IMEI devices, and category-location visibility are reloaded from SQLite.
- The installer is unsigned because no code-signing certificate is configured.
- Software-side active-screen SQLite cutover and business-level role/location audit are complete. CI and browser tests do not replace real-PC acceptance; do not describe the software as production-ready until owner-side Windows acceptance passes.

## Confirmed integrated capabilities

| Area | Current implementation | Remaining verification |
|---|---|---|
| Desktop foundation | Electron shell, isolated preload, trusted IPC, SQLite persistence, schema migrations through v30 | Real Windows install, first-run setup, offline restart and persistence |
| Browser demo | Sample-data-only browser entry, separate localStorage namespace, visible demo banner and demo-only reset; Chromium isolation/navigation smoke passed | Windows package build, public Pages deployment/URL verification and real phone-browser review |
| Multi-shop shared host | Security architecture documented; current app still uses one local SQLite DB per installed PC | Host service, TLS/device pairing, remote client transport, safe DB migration, offline-write policy and three-shop failure testing |
| Authentication | Owner setup/login, hashed passwords, lockout, session expiry, staff accounts and session revocation; owner-only mutations and staff shop scope are covered by regression tests | Real two-shop Windows acceptance |
| Staff workspace | Dedicated assigned-shop workspace; staff sales/returns/damage are shop-scoped; owner-only purchase, supplier, replacement and manual stock-out actions are not exposed or authorized; no purchase-cost/profit exposure | Real two-shop PC acceptance |
| Catalog | SQLite product/location/category/supplier APIs, owner product editing, atomic opening stock, location-scoped categories, GSTIN and barcode metadata; renderer catalog cache hydrates from SQLite | Real Windows catalog and multi-location acceptance |
| Stock In | Normalized purchase entry; barcode selects product and mobile IMEI scan captures device identity | Physical scanner and complete purchase workflow acceptance |
| Sales | Normalized multi-item invoice entry, batch/FIFO price selection, barcode-to-cart, GST/non-GST snapshots, immutable invoice history and print; Windows sales-history view hides the legacy compatibility table and filters normalized SQLite invoices | Real-PC GST/printing acceptance |
| Stock Out | Normalized accessory FIFO/manual batch removal and exact IMEI-based mobile removal; manual stock-out is owner-only | Add browser end-to-end submit/reconciliation test; then real Windows operational acceptance |
| Returns | Normalized customer returns linked to original invoices; good/damaged item conditions | Add browser end-to-end customer-return test for good/damaged conditions; then Windows acceptance |
| Supplier ledger | Normalized supplier records, payments and purchase returns | Windows supplier payment/return acceptance |
| Damage/replacement | Staff can report damage only at their assigned shop; company replacement receipts and replacement cost/price entry are owner-only; partial accessory and new mobile IMEI receipts are supported | Windows workflow acceptance |
| Transfers | Owner approval/rejection, dispatch, partial receipt, IMEI-level device assignment and batch-layer preservation | Two-PC multi-location acceptance |
| Inventory | Normalized batch inventory overview, shop/godown scoping, cost visibility restrictions | Real-PC stock and valuation reconciliation |
| Dashboard | Approved layout retained; Windows desktop mode loads KPIs, stock, profit and charts only from normalized SQLite with no legacy first-paint fallback; browser compatibility mode remains unchanged | Real-PC validation |
| Notifications | Persistent owner inbox, low-stock and staff transfer-request alerts | Live delivery/recovery acceptance across two Windows PCs |
| Barcode labels | Batch/product barcode generation, scan-to-cart, both agreed label sizes and direct print flow | Physical scanner/printer testing |
| Backups | Daily SQLite backups, owner-selected destination, retention settings and integrity-verified status | Restore to a second drive and recovery after primary-disk failure |
| External imports | Owner-only CSV/TSV/TXT/XLSX preflight, workbook sheet selection, in-app field-mapping dialog, sample templates, downloadable row-error CSV and transactional imports for products, suppliers, customers, locations and opening stock | Optional purchase/sales history adapter only when an external source can be reconciled safely |
| Legacy migration | Read-only preview and separate, backup-protected catalog/stock/transaction staging; post-stage checks reconcile source IDs, purchase/sale headers and items, batch layers, exact IMEI identities, quantities and totals without applying stock twice | Run the owner-controlled preview/stage/reconcile process only if real legacy business data is intentionally migrated; fresh install does not need old browser test data |

## Source-of-truth cutover — completed for Windows desktop

In installed Windows mode, all active business screens use normalized SQLite services for catalog/master data, purchases, sales/invoices, returns, supplier ledger, stock-out/adjustments, damage/replacement, transfers, dashboard/reports, notifications, imports and backups. Legacy transaction forms and the legacy sales-history panel are hidden, and old Stock/History navigation redirects to normalized Purchase/Reports. The renderer retains `shekh-stock-v3` as a compatibility/UI cache for catalog cards and browser compatibility; desktop cache hydration follows normalized SQLite and active desktop writes are committed through normalized services first. Browser compatibility mode remains unchanged.

Rules:
- Never add legacy and normalized quantities or financial totals together.
- Never allow two independent screens to write the same operation without a clear source-of-truth and reconciliation rule.
- A normalized sale must be the sale shown in invoice history and dashboard summaries; a legacy-only sale must not silently disappear from reports.
- Before removing a compatibility workflow, verify its complete feature parity, role permissions, location scope, audit trail, and historical data coverage.
- Do not delete or bypass compatibility data until a verified backup and reconciliation gate has passed.
- The old browser testing dataset does not need to be restored into a fresh desktop installation. Optional migration of real legacy business data remains a separate owner-controlled process.

## Next implementation sequence

1. Browser demo mode has its first implementation; complete Windows build verification, then verify the actual Pages deployment/URL and review it on a phone.
2. Add normalized desktop browser end-to-end tests for Stock Out submission/reconciliation and customer returns (good and damaged), then continue grouped regression checks for purchase, sales, stock and barcode workflows; UI smoke tests do not prove SQLite business-service correctness.
3. Optional third-party purchase/sales history adapters remain deferred until a real source export can be reconciled safely; CSV/XLSX mapping, sample templates and row-error export are implemented.
4. The remaining release gate is owner-side Windows acceptance: install/first-run, offline persistence, automatic backup/restore, second-drive recovery, multi-location isolation, scanner and printer.

## Role and location access matrix — verified 6 December 2026

- **Owner only:** product/location/category/supplier/staff administration; purchase receipt and purchase returns; supplier payments; company replacement receipts and their purchase/selling-cost entry; manual stock-out and stock adjustments; batch barcode assignment; purchase/supplier/operational history; inventory valuation, profit and owner notifications; database backup/restore; external import and legacy migration.
- **Staff at their assigned shop:** create sales/invoices, record customer returns and damage, view assigned-shop stock/batches/available IMEIs, and view/print only their shop's invoices. Staff responses omit purchase cost, inventory valuation and profit.
- **Transfers:** staff can request stock into their assigned shop. The owner must approve/reject and assign exact mobile IMEIs. Dispatch/receipt actions are restricted to the staff member's assigned source/destination endpoint after approval.
- **Shared lookup only:** staff can see product selling/tax metadata needed for sales and location names needed for transfer requests; they do not receive other shops' quantities or GSTINs.
- **Regression proof:** backend tests reject staff replacement receipts and manual stock-out; renderer tests confirm the staff workspace does not expose purchase, replacement, manual stock-out, adjustment, supplier payment/return, category, location or product-creation controls.

## Windows acceptance still required

- Install and launch the installer on a real Windows PC.
- Complete first-owner setup, restart and confirm persistence.
- Confirm the app works without internet or a public server.
- Configure automatic backup to a second HDD/external drive.
- Restore a verified backup and confirm products, locations, batches, accessories, IMEIs and transaction history.
- Verify shop/godown access boundaries with separate staff logins.
- Test the actual barcode scanner and both physical label sizes/printer settings.
- Confirm no data loss or duplicated stock movement after restart/retry.

## Commercial expansion — approved but later

- **Separate Repairing Workspace:** separate dashboard/navigation with one-click switching, repair jobs, repair-parts inventory, customers/devices, technicians, parts usage, labour, payments, repair status, invoices and separate repair-profit reports. Share core customers and inventory where appropriate.
- **Multi-Business Profiles:** activation-time business selection for Mobile, Medical, Grocery, Clothing, Electronics or Other. Keep the core inventory/commerce engine business-neutral and enable industry-specific modules such as IMEI/repairing, medical batch/expiry, grocery weight/expiry and clothing size/colour.
- Plan the architecture now, but start implementing these modules only after the Mobile Shop release is stable. They must not delay the current release.
- Central server, Android and later iPhone support remain separate future phases.


## Verification update — 6 December 2026 (run #725)
- Commit `13b7685cf8c466d91fb06eafe67061b9950144ef` on `desktop-foundation` passed **155/155 automated tests** (0 failures, 0 skips).
- Dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15985288054` (14-day retention); the branded `build/icon.png` is configured for the Windows installer.
- The sale calculation now allocates invoice discounts cumulatively in integer paise, then derives each line total from its allocated taxable value and rounded GST. Regression tests cover tiny multi-line discounts and exact header/line reconciliation.
- Opening-stock import preflight now requires every supplied barcode/SKU/name to resolve to the same active product and rejects ambiguous location names.
- Windows desktop dashboard no longer paints compatibility-cache figures before normalized SQLite loads. Windows sales history hides the legacy compatibility table and filters the normalized SQLite invoice records, including the selected-date total.
- Browser smoke run #265 passed on the parent UI commit, including dashboard calendar ranges, manual date lookup and restored SQLite catalog hydration.
- At run #725, catalog/master-data parity and role/location audit were still open. These software-side gates were subsequently completed and verified in run #870; real Windows install, offline persistence, second-drive recovery and physical scanner/printer checks remain owner-side acceptance work.


## Final software-side verification — 6 December 2026 (run #870)
- Verified commit: `03c493ec7c3c564ac8e6c55d4fe919521df610e8` on `desktop-foundation`.
- **175/175 automated tests passed** (0 failures); npm dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `15990090264` (14-day retention). The branded Windows icon is configured; no default Electron icon fallback was reported in the build log.
- Staff cannot create company replacement receipts or set replacement purchase/selling prices; manual stock-out is owner-only. Staff can continue assigned-shop sale, customer return and damage workflows; transfer stock movement remains owner-approved and location-scoped.
- New renderer regression coverage verifies the dedicated staff workspace does not expose owner-only mutation controls.
- Browser smoke run #290 on commit `8031464d1a49c2eec43be55c3b5d62d7d0147733` passed.
- Software-side source-of-truth cutover and current business-level role/location audit are complete. Real Windows PC acceptance remains outstanding and is intentionally left to the owner.


## Code review update — 7 December 2026

- [x] Tighten Electron IPC sender validation: privileged calls now require both the exact local `index.html` URL and identity with the WebContents main frame; child frames cannot satisfy the trusted-frame check.
- [x] Escape dynamic product IDs, device IDs and IMEIs before inserting them into compatibility-renderer HTML templates; invoice print now binds the saved sale ID through a data attribute and event listener rather than interpolating it into inline JavaScript.
- [x] Add regression coverage for the trusted main-frame guard and renderer identifier escaping.
- [x] Fix automatic backup retention when the current day's verified snapshot already exists: a retention-setting change now prunes old automatic snapshots without creating a duplicate daily backup. Add a regression test for changing retention in the same backup directory.
- [x] Windows CI run #882 on commit `8a902235a568d8d9c0c6ab9d62e1b12fc81475e0` passed automated tests and dependency advisory review; Windows x64 installer packaging is still in progress.
- [ ] Real Windows PC acceptance remains outstanding: installation/first-run, offline persistence, second-drive backup/restore, two-shop isolation and physical barcode scanner/printer tests.

Known hardening limitation: the renderer is still a single HTML file with embedded scripts/styles, so its CSP permits `unsafe-inline`. The Electron main-frame IPC boundary, sandbox and context isolation are enforced, but a stricter nonce/hash or external-script refactor remains a separate security improvement.


## Verification update — 7 December 2026 (run #905)

- Latest verified branch head: `5915834bf54ae80787ccef936f3fee671d8cb063` on `desktop-foundation`; `main` remains unchanged.
- **181/181 automated tests passed** (0 failures, 0 skipped); dependency advisory review passed.
- Windows x64 NSIS installer built and uploaded as artifact `16041323773` (14-day retention; expires 21 December 2026).
- Financial regressions now cover invoice revenue counted once per invoice/day and cumulative partial customer-return paise allocation.
- Legacy transaction staging now records damaged customer returns as linked damage records, recognizes legacy shop/godown location aliases, validates return product/IMEI/quantity limits, and reconciles damaged-return linkage.
- Backup restore now has regression coverage proving a failed pre-restore safety-backup verification aborts before closing the active database.
- Installer is unsigned because no code-signing certificate is configured. Real Windows install/first-run, offline persistence, second-drive recovery, two-shop isolation and physical scanner/printer checks remain owner-side acceptance gates.


## Verification update — 7 December 2026 (run #916)

- Latest verified branch head: `4e13e0860d8294541b78dfb0e0efdf4382dc72e4` on `desktop-foundation`; `main` remains unchanged.
- **183/183 automated tests passed** (0 failures, 0 skipped); npm dependency advisory review reported **0 vulnerabilities**.
- Windows x64 NSIS installer built and uploaded as artifact `16048552233` (14-day retention; expires 21 December 2026).
- SQLite backup verification now checks both `quick_check` and `foreign_key_check`; regression test proves a structurally sound SQLite file with orphaned foreign-key rows is rejected as an invalid backup.
- Installer remains unsigned because no code-signing certificate is configured. Real Windows install/first-run, offline persistence, second-drive backup/restore, two-shop staff isolation, and physical barcode scanner/printer tests remain owner-side acceptance gates.


## Verification update — 7 December 2026 (run #921 / browser run #301)

- `main` remains unchanged; commits after the tested application/workflow commit update audit documentation only.
- Windows product-code build #921 used commit `e70cbd255ed5f2830a8b50183bca2d12a76dfd3c`: **183/183 automated tests passed**, dependency advisory review reported **0 vulnerabilities**, and Windows x64 NSIS installer artifact `16058241372` was uploaded (expires 21 December 2026).
- Browser smoke run #301 passed at branch head `40b9e9f0df23089df0ea23184b7ce83920ac531f`.
- The immediately preceding browser failures were traced to a test-only mismatch: a legacy barcode scan field is intentionally hidden in Windows desktop mode. The browser workflow now switches to compatibility mode for that legacy-only test; application code was not changed by this correction.
- Current software-side release gates remain complete. The outstanding acceptance checks require a real Windows PC, separate shop logins, a second backup drive, and physical scanner/printer hardware.


## Visual design audit

- [x] Shared operational workspace styling added on `desktop-foundation`; dashboard untouched.
- [x] Browser screenshot audit captured Sale, Add Product, Product List, Purchase, Transfer (Godown view), Stock Out, Returns, Damage, Suppliers, Reports, Settings and Backup.
- [ ] Owner review on the installed Windows PC, including actual role/location visibility and real backup/transfer workflows.
