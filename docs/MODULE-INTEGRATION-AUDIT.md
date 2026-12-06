# Shekh Stock — Module Integration Audit

Current snapshot: 6 December 2026  
Branch: `desktop-foundation`  
Latest verified Windows product build: run #634, commit `f97599a2c45b46f9eea400984a55b8dbb00ddbfe`  
Latest browser smoke test: run #234, commit `90b7465318626fc24f79c9c9a6efa6a68fa42536`

## Release baseline

- Windows CI run #634 completed successfully: **136/136 automated tests passed**, dependency review reported **0 vulnerabilities**, and the Windows x64 NSIS installer was built and uploaded as artifact `15983181635` (14-day retention).
- Browser smoke run #234 completed successfully after the restore-hydration fixture was corrected. It covers navigation and interaction across the renderer, normalized Stock In barcode/IMEI entry, product editing, batch-barcode sale scanning, mobile opening stock, barcode labels, dashboard date ranges, and SQLite catalog hydration after restore.
- The restore-hydration smoke test verifies that products, locations, batches, accessory balances, IMEI devices, and category-location visibility are reloaded from SQLite.
- The installer is unsigned because no code-signing certificate is configured.
- CI and browser tests do not replace real-PC acceptance testing. Do not describe the software as production-ready until the remaining cutover and Windows acceptance gates pass.

## Confirmed integrated capabilities

| Area | Current implementation | Remaining verification |
|---|---|---|
| Desktop foundation | Electron shell, isolated preload, trusted IPC, SQLite persistence, schema migrations through v23 | Real Windows install, first-run setup, offline restart and persistence |
| Authentication | Owner setup/login, hashed passwords, lockout, session expiry, staff accounts and session revocation | Full role audit for every visible workflow |
| Staff workspace | Dedicated shop-scoped workspace; backend restricts stock and hides purchase cost/profit | Real two-shop PC acceptance |
| Catalog | SQLite product/location APIs, owner product editing, opening-stock bridge, batch barcode uniqueness | Full catalog source-of-truth cutover and category/edit/delete parity |
| Stock In | Normalized purchase entry; barcode selects product and mobile IMEI scan captures device identity | Physical scanner and complete purchase workflow acceptance |
| Sales | Normalized multi-item invoice entry, batch/FIFO price selection, barcode-to-cart, GST/non-GST snapshots, immutable invoice history and print | Ensure all ordinary sale entry paths use the normalized service; GST edge-case parity |
| Stock Out | Normalized accessory FIFO/manual batch removal and exact IMEI-based mobile removal | End-to-end operational acceptance on Windows |
| Returns | Normalized customer returns linked to original invoices; good/damaged item conditions | Full legacy/normalized parity and correction scenarios |
| Supplier ledger | Normalized supplier records, payments and purchase returns | Reconcile all visible legacy supplier screens and reports |
| Damage/replacement | Normalized damage records and replacement receipts; partial accessory replacement and new mobile IMEI handling | Full legacy parity and Windows workflow acceptance |
| Transfers | Owner approval/rejection, dispatch, partial receipt, IMEI-level device assignment and batch-layer preservation | Full multi-location end-to-end parity and two-PC acceptance |
| Inventory | Normalized batch inventory overview, shop/godown scoping, cost visibility restrictions | Ensure all visible inventory totals use the same normalized source |
| Dashboard | Approved layout retained; normalized SQLite summary/inventory API is bound to dashboard KPIs and stock summary | Remove compatibility first-paint calculation only after all operational workflows are cut over and reconciled |
| Notifications | Persistent owner inbox, low-stock and staff transfer-request alerts | Live delivery/recovery acceptance across two Windows PCs |
| Barcode labels | Batch/product barcode generation, scan-to-cart, both agreed label sizes and direct print flow | Physical scanner/printer testing |
| Backups | Daily SQLite backups, owner-selected destination, retention settings and integrity-verified status | Restore to a second drive and recovery after primary-disk failure |
| External imports | Owner-only CSV/TSV/TXT preflight and transactional imports for products, suppliers, customers, locations and opening stock | XLSX, polished field mapping, downloadable row-error report and optional reconciled transaction history |
| Legacy migration | Read-only preview and separate, backup-protected catalog/stock/transaction staging; transaction preflight rejects duplicate IMEIs, multi-unit IMEI sale lines, and invalid GST percentages | Optional reconciliation only if legacy data is ever needed; old browser test data is not required for a fresh install |

## Source-of-truth cutover — critical release gate

The renderer still contains a compatibility state model (`shekh-stock-v3`) alongside normalized SQLite business tables. Some normalized workflows are available in dedicated panels while older compatibility workflows remain in the interface.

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
3. Resolve remaining dual-write/dual-read paths one module at a time. Do not switch a screen until parity tests pass.
4. Remove compatibility fallback calculations and duplicated write paths only after normalized source-of-truth reconciliation succeeds.
5. Finish external import enhancements that are required for the first commercial release.
6. After software-side gates pass, install on the owner's Windows PC and verify offline use, database persistence, backup/restore, second-drive recovery, multi-location isolation, scanner and printer.

## Windows acceptance still required

- Install and launch the installer on a real Windows PC.
- Complete first-owner setup, restart and confirm persistence.
- Confirm the app works without internet or a public server.
- Configure automatic backup to a second HDD/external drive.
- Restore a verified backup and confirm products, locations, batches, accessories, IMEIs and transaction history.
- Verify shop/godown access boundaries with separate staff logins.
- Test the actual barcode scanner and both physical label sizes/printer settings.
- Configure a branded Windows application icon; the latest build log still reports fallback to the default Electron icon.
- Confirm no data loss or duplicated stock movement after restart/retry.

## Commercial expansion — approved but later

- **Separate Repairing Workspace:** separate dashboard/navigation with one-click switching, repair jobs, repair-parts inventory, customers/devices, technicians, parts usage, labour, payments, repair status, invoices and separate repair-profit reports. Share core customers and inventory where appropriate.
- **Multi-Business Profiles:** activation-time business selection for Mobile, Medical, Grocery, Clothing, Electronics or Other. Keep the core inventory/commerce engine business-neutral and enable industry-specific modules such as IMEI/repairing, medical batch/expiry, grocery weight/expiry and clothing size/colour.
- Plan the architecture now, but start implementing these modules only after the Mobile Shop release is stable. They must not delay the current release.
- Central server, Android and later iPhone support remain separate future phases.
