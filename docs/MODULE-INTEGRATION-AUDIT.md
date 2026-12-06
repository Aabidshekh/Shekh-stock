# Shekh Stock — Module Integration Audit

Current snapshot: 6 December 2026  
Branch: `desktop-foundation`  
Latest verified Windows product build: run #870, commit `03c493ec7c3c564ac8e6c55d4fe919521df610e8`  
Latest browser smoke test: run #290, commit `8031464d1a49c2eec43be55c3b5d62d7d0147733`

## Release baseline

- Windows CI run #870 completed successfully: **175/175 automated tests passed**, dependency review reported **0 vulnerabilities**, and the Windows x64 NSIS installer was built and uploaded as artifact `15990090264` (14-day retention).
- Browser smoke run #290 completed successfully. It covers protected navigation, normalized Stock In barcode/IMEI entry, product creation/editing, batch-barcode sale scanning, mobile opening stock, barcode labels, location-scoped category CRUD, supplier directory, dashboard/report SQLite summaries, desktop transaction cutover and catalog hydration after restore.
- Restore hydration verifies that products, locations, batches, accessory balances, IMEI devices, and category-location visibility are reloaded from SQLite.
- The installer is unsigned because no code-signing certificate is configured.
- Software-side active-screen SQLite cutover and business-level role/location audit are complete. CI and browser tests do not replace real-PC acceptance; do not describe the software as production-ready until owner-side Windows acceptance passes.

## Confirmed integrated capabilities

| Area | Current implementation | Remaining verification |
|---|---|---|
| Desktop foundation | Electron shell, isolated preload, trusted IPC, SQLite persistence, schema migrations through v24 | Real Windows install, first-run setup, offline restart and persistence |
| Authentication | Owner setup/login, hashed passwords, lockout, session expiry, staff accounts and session revocation; owner-only mutations and staff shop scope are covered by regression tests | Real two-shop Windows acceptance |
| Staff workspace | Dedicated assigned-shop workspace; staff sales/returns/damage are shop-scoped; owner-only purchase, supplier, replacement and manual stock-out actions are not exposed or authorized; no purchase-cost/profit exposure | Real two-shop PC acceptance |
| Catalog | SQLite product/location/category/supplier APIs, owner product editing, atomic opening stock, location-scoped categories, GSTIN and barcode metadata; renderer catalog cache hydrates from SQLite | Real Windows catalog and multi-location acceptance |
| Stock In | Normalized purchase entry; barcode selects product and mobile IMEI scan captures device identity | Physical scanner and complete purchase workflow acceptance |
| Sales | Normalized multi-item invoice entry, batch/FIFO price selection, barcode-to-cart, GST/non-GST snapshots, immutable invoice history and print; Windows sales-history view hides the legacy compatibility table and filters normalized SQLite invoices | Full role/location parity and real-PC GST/printing acceptance |
| Stock Out | Normalized accessory FIFO/manual batch removal and exact IMEI-based mobile removal; manual stock-out is owner-only | End-to-end operational acceptance on Windows |
| Returns | Normalized customer returns linked to original invoices; good/damaged item conditions | Full legacy/normalized parity and correction scenarios |
| Supplier ledger | Normalized supplier records, payments and purchase returns | Reconcile all visible legacy supplier screens and reports |
| Damage/replacement | Staff can report damage only at their assigned shop; company replacement receipts and replacement cost/price entry are owner-only; partial accessory and new mobile IMEI receipts are supported | Windows workflow acceptance |
| Transfers | Owner approval/rejection, dispatch, partial receipt, IMEI-level device assignment and batch-layer preservation | Full multi-location end-to-end parity and two-PC acceptance |
| Inventory | Normalized batch inventory overview, shop/godown scoping, cost visibility restrictions | Ensure all visible inventory totals use the same normalized source |
| Dashboard | Approved layout retained; Windows desktop mode loads KPIs, stock, profit and charts only from normalized SQLite with no legacy first-paint fallback; browser compatibility mode remains unchanged | Real-PC validation |
| Notifications | Persistent owner inbox, low-stock and staff transfer-request alerts | Live delivery/recovery acceptance across two Windows PCs |
| Barcode labels | Batch/product barcode generation, scan-to-cart, both agreed label sizes and direct print flow | Physical scanner/printer testing |
| Backups | Daily SQLite backups, owner-selected destination, retention settings and integrity-verified status | Restore to a second drive and recovery after primary-disk failure |
| External imports | Owner-only CSV/TSV/TXT/XLSX preflight, workbook sheet selection, in-app field-mapping dialog, sample templates, downloadable row-error CSV and transactional imports for products, suppliers, customers, locations and opening stock | Optional purchase/sales history adapter only when an external source can be reconciled safely |
| Legacy migration | Read-only preview and separate, backup-protected catalog/stock/transaction staging; post-stage checks reconcile source IDs, purchase/sale headers and items, batch layers, exact IMEI identities, quantities and totals without applying stock twice | Run the owner-controlled preview/stage/reconcile process only if real legacy business data is intentionally migrated; fresh install does not need old browser test data |

## Source-of-truth cutover — critical release gate

The renderer still contains a compatibility state model (`shekh-stock-v3`) alongside normalized SQLite business tables. In installed Windows mode, legacy transaction entry forms are hidden, the old sales-history table is hidden, and the dashboard/reports/invoice history use normalized SQLite. Catalog screens still hydrate a compatibility cache from SQLite and a few master-data/legacy paths remain, so this is a staged cutover rather than a declaration that every screen has completed parity.

Rules:
- Never add legacy and normalized quantities or financial totals together.
- Never allow two independent screens to write the same operation without a clear source-of-truth and reconciliation rule.
- A normalized sale must be the sale shown in invoice history and dashboard summaries; a legacy-only sale must not silently disappear from reports.
- Before removing a compatibility workflow, verify its complete feature parity, role permissions, location scope, audit trail, and historical data coverage.
- Do not delete or bypass compatibility data until a verified backup and reconciliation gate has passed.
- The old browser testing dataset does not need to be restored into a fresh desktop installation. Optional migration of real legacy business data remains a separate owner-controlled process.

## Next implementation sequence

1. Audit every visible renderer form and button against its trusted IPC handler, backend authorization, shop/location scope, and normalized service.
2. Build parity tests for each operational module: catalog, opening stock, purchase, sale/invoice, customer return, purchase return, supplier payment, stock-out, adjustment, damage/replacement, transfer, inventory and reports.
3. Continue catalog and remaining master-data parity audits; keep each write transactional and backend-authorized.
4. Resolve remaining dual-write/dual-read paths one module at a time. Dashboard and Windows invoice history are already cut over; do not switch another screen until parity tests pass.
5. CSV/XLSX mapping, sample templates and row-error export are implemented. Keep external purchase/sales history adapters out of the first release unless a real source export can be reconciled.
6. After software-side gates pass, install on the owner's Windows PC and verify offline use, database persistence, backup/restore, second-drive recovery, multi-location isolation, scanner and printer.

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
- Remaining software gates are full catalog/master-data parity and the complete role/location audit; real Windows install, offline persistence, second-drive recovery and physical scanner/printer checks remain owner-side acceptance work.
