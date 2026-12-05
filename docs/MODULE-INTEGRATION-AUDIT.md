# Module Integration Audit

Audit date: 2026-12-05
Branch: `desktop-foundation`
Audited source: transfer approval and normalized replacement-receipt backend changes are committed; Windows CI verification is pending.

## Release and CI baseline

- GitHub Actions run `47507761348` completed successfully.
- Automated tests, dependency advisory review, and Windows x64 NSIS installer build all passed.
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
| Mobile stock out | Legacy device operations exist | Normalized stock-out explicitly rejects mobile products | **Missing**; needs IMEI-selecting stock-out transaction and tests before UI cutover |
| Stock adjustment | Legacy compatibility workflow exists | Owner-only normalized adjustment, batch layers | Normalized accessory adjustment exists; mobile adjustment is explicitly blocked pending IMEI handling |
| Transfers | Legacy transfer state still exists | Create/dispatch/partial receive; IMEI transfer device records | Normalized UI supports owner approve/reject controls; backend blocks dispatch until owner approval for staff requests and audits decisions. Owner notifications and full workflow parity remain open |
| Customer returns | Legacy return records may exist | `createReturn()` / normalized return form | Normalized path exists; legacy return flow remains separate until reconciliation |
| Purchase returns / supplier payments | Legacy compatibility records may exist | Supplier ledger service and normalized forms | Normalized paths exist; full legacy parity and reporting verification remain |
| Damage / replacement | Legacy damage records may exist | Normalized damage records plus immutable replacement receipts, replacement batches, stock movements and new-IMEI device records | Backend workflow and regression tests added; normalized replacement form and Windows runtime verification pending |
| Barcode scan / print | Legacy barcode helpers and forms | Normalized sale barcode entry exists in separate SQLite sale UI | Partial; scan-to-cart, label sizing, direct printer behavior need Windows hardware verification |
| GST invoices | Legacy invoice rendering and normalized sale invoice snapshots | `invoice_type`, GSTIN/state/payment snapshots in schema v20 | Backend snapshot fields exist; validate full UI tax calculation, seller GSTIN permissions, and invoice output |
| External CSV import | Owner-only import wizard | Profile mapping, preview, duplicate policy, backup-before-commit | Integrated for supported profiles; expand profiles only against actual export formats |
| Legacy backup migration | Owner-only preview and staged import buttons | Catalog, stock, transaction planners and reconciliation | Safety-gated; staging does not switch active screens. Old `main` browser data is not required for this project |
| Backup / restore | Owner-only settings actions | Verified SQLite backup and restore | Backend and CI tests exist; verify on actual Windows machine and second-disk target |

## Confirmed safety boundaries

- Main-process privileged IPC handlers use a trusted local frame check.
- Preload exposes an explicit API allow-list.
- Legacy storage bridge permits only the known compatibility keys.
- Migration stages create and integrity-check a SQLite backup before writes.
- Catalog, stock, and transaction migration are separate stages with read-only preflight and reconciliation.
- Stock planner counts IMEI devices and accessory quantities as physical on-hand; batches are cost/price layers and are reconciled rather than added, preventing double-counting.
- Normalized mobile stock-out and mobile adjustment are deliberately rejected until IMEI-specific flows exist.
- Completed sales and imported historical records have immutability protections in the normalized layer.

## Next safe implementation sequence

1. Add automated integration tests for every exposed IPC API and its preload mapping; ensure the UI calls the intended API with the correct token and scope.
2. Complete normalized mobile stock-out / IMEI removal, with audit history and tests.
3. Finish replacement and damage/return lifecycle (IMEI-aware for mobiles).
4. Complete owner transfer notification delivery and verify approval/rejection/partial receipt on Windows.
5. Build a module-by-module parity test suite for purchase, sale, returns, damage, transfers, stock adjustments, and barcode-to-cart.
6. Only after parity tests, make Dashboard consume normalized summary data while preserving the approved layout and Today default.
7. Run the Windows installer on a real Windows PC; verify first-run setup, database location, backup/restore, barcode printer, and offline behavior.

## Cutover prohibition

Do not delete or bypass the compatibility `db` model, do not switch Dashboard KPIs to normalized SQLite yet, and do not merge normalized and legacy totals by simply adding them. First prove each source's record coverage and reconcile quantities, invoice totals, costs, returns, and dates.


## Update — 5 December 2026: IMEI mobile stock-out
- Schema v19 adds immutable `stock_out_device_items` snapshots for exact IMEIs, source location and purchase cost.
- Mobile stock-out validates one available IMEI per unit and updates location balance, batch quantities, stock movement and audit history in one transaction.
- Removed IMEIs are excluded from available-device, sale, damage and transfer workflows.
- The normalized Stock Out form now supports multi-select IMEIs for mobiles and FIFO/manual batch removal for accessories. CI verification is pending.
