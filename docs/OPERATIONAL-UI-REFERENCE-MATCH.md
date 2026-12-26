# Shekh Stock — Operational UI Reference Match

Last updated: 26 December 2026  
Work branch: `desktop-foundation`  
Reference: Library image `Shekh Stock Operational UI Design Board.png` (4 × 4 board, 16 operational screens).  
Reference exclusions: Dashboard and Sale / Invoice are locked and must not be redesigned.

## Visual baseline

- Target runtime: Windows Electron desktop.
- Default window: 1440 × 900 CSS pixels; minimum supported window: 1024 × 700.
- Primary screenshot comparison baseline: 1440 × 900, 100% Windows display scaling, same app data fixture and same selected shop.
- The reference board may be scaled to fit the actual app window. Its visual design must remain consistent: typography, weights, card geometry, spacing rhythm, colors, borders, shadows, icon treatment, table density, field styling, button styling, tabs and section hierarchy.
- At other window sizes, resize/reflow proportionally without inventing a different visual system or dropping controls.

## Reference screen map

| # | Reference screen | Existing app section / route | Match status |
|---:|---|---|---|
| 1 | Product List | `productList` | Pending visual audit |
| 2 | Add / Edit Product | `addProduct` | Pending visual audit |
| 3 | Barcode & Print | `barcodes` | Pending visual audit |
| 4 | Purchase | `purchase` | Pending visual audit |
| 5 | Supplier Accounts / Ledger | `suppliers` | In progress; visual verification pending |
| 6 | Purchase Return | `purchaseReturns` | Pending visual audit |
| 7 | Stock In (Receive) | `stock` | Pending visual audit |
| 8 | Stock Out | `stockout` | In progress; visual verification pending |
| 9 | Stock Transfer | `transfer` | In progress; visual verification pending |
| 10 | Stock Adjustment | `adjustment` | In progress; visual verification pending |
| 11 | Customer Return | `returns` | In progress; visual verification pending |
| 12 | Damage & Replacement | `damage` | In progress; visual verification pending |
| 13 | Customer Accounts / Udhaar / Receipts | `customerAccounts` | Pending visual audit |
| 14 | Sales History / Invoice View | `salesHistory` | Pending visual audit |
| 15 | Reports / Inventory Overview | `reports` | Pending visual audit |
| 16 | Staff & Settings / Backup | `settings`, `backup` | Pending visual audit |

## Visual acceptance checklist

Each screen must be checked against its own reference tile, not merely against the shared theme:

1. App shell: sidebar width/proportions, logo, navigation grouping, active item, top bar, shop selector, notification and profile.
2. Typography: font family, size hierarchy, weight, line height, letter spacing and muted/help text.
3. Layout: content width, section order, column proportions, card positions, alignment and whitespace.
4. Components: card dimensions/radius, borders, shadows, backgrounds, tabs, form fields, dropdowns, buttons, icons and table rows.
5. Responsive behavior: verify 1440 × 900 and minimum 1024 × 700 without overflow or loss of actions.
6. Functional preservation: all existing IDs, form bindings, event handlers, permissions, data visibility and business workflows remain intact.
7. Evidence: save a screenshot for each screen and record pass/fail with the exact viewport and commit SHA. A passing CI run alone is not visual approval.

## First inspection finding

The latest Browser Smoke artifact at commit `97c41a903734e2a6435fb974008269d982f3869b` is green, but that confirms navigation/smoke behavior, not pixel-level reference parity. The current Product List screenshot contains several vertically stacked workspaces (current stock, catalog management, batch-cost stock and inventory overview), whereas reference tile #1 is a compact product listing workspace. This is a concrete layout discrepancy to resolve without deleting underlying capabilities; duplicate/secondary workflows should be placed in their appropriate dedicated screens or presented in a reference-consistent way.

## Guardrails

- Do not modify the Dashboard or Sale / Invoice visual design.
- Do not push changes to `main`; work only on `desktop-foundation`.
- Do not remove business functionality to make a screenshot look simpler.
- Do not mark a page pixel-matched without a same-viewport screenshot comparison.
- Preserve all backend, permissions, stock ledger, IMEI, batch and audit behavior.
