# Shekh Stock — Final Approved UI Design Reference

**Status: OWNER-APPROVED / LOCKED**  
**Approved on:** 2026-12-30  
**Target:** Shekh Stock Windows desktop software (Electron)

## Single source of truth

The owner selected the FIRST image in the two-image comparison shown on 2026-12-30:

- **Exact filename:** `Shekh Stock Operational UI Design Board.png`
- **Library location:** `/Shekh Stock/Final Design Reference/Shekh Stock Operational UI Design Board.png`
- **Companion rules file:** `/Shekh Stock/Final Design Reference/SHEKH-STOCK-FINAL-DESIGN-REFERENCE.md`
- **Image content:** 4×4 collage of 16 operational page references; Dashboard and Sale are excluded.

Before any operational UI implementation in a new session/chat, retrieve and inspect this exact Library image and companion rules file. Do not rely only on remembered descriptions. Do not substitute a similar image, regenerate the reference, or silently switch to another collage.

## Visual fidelity rule — exact design, app-native sizing

For every operational page, reproduce the matching reference panel's **design and content arrangement** faithfully:
- same page structure, layout, hierarchy and grouping
- same component types and placement
- same fields, labels, filters, tables, buttons and actions
- same typography character, weights and text hierarchy
- same purple/white palette, surfaces, borders, radii, shadows and icon style
- same visual details and overall look; do not invent a different design

**Important sizing exception (owner clarification, 2026-12-30):** Do NOT copy the reference collage's raw pixel dimensions, spacing, padding, widths, heights, font sizes, or control sizes. Set all spacing and sizing according to the actual Shekh Stock software window, available content area, readability, and responsive behaviour. Preserve the reference's intended hierarchy and arrangement while scaling/reflowing only as required by the actual app viewport.

Each page must follow only its matching reference panel. Never borrow another page's form/table/layout structure just to make pages look uniform. Shared shell elements may remain consistent where shown.

## Locked pages

- Dashboard: already approved; do not redesign or change its theme/layout.
- Sale / Invoice: already approved; do not redesign or change its theme/layout.

## 16 operational panels in the approved collage

1. Product List
2. Add / Edit Product
3. Barcode & Print
4. Purchase
5. Supplier Accounts / Ledger
6. Purchase Return
7. Stock In
8. Stock Out
9. Stock Transfer
10. Stock Adjustment
11. Customer Return
12. Damage & Replacement
13. Customer Accounts / Udhaar / Receipts
14. Sales History / Invoice View
15. Reports / Inventory Overview
16. Staff & Settings / Backup

## Work cadence (latest owner instruction)

- Batch implementation across the remaining operational pages where changes are independent and safe.
- Do not stop for approval after every small change or CSS adjustment.
- Avoid running tests after every tiny adjustment; run one consolidated Browser Smoke and relevant build/test pass after a batch.
- Inspect fresh screenshots at desktop and responsive sizes after the batch, then correct the remaining visible mismatches.
- Preserve working business logic, data behaviour, IDs, fields and handlers. Do not use CSS-only layout tricks that break page visibility or navigation.
- Dashboard and Sale / Invoice remain locked.
- Do not prioritize Windows installer deliverables until operational page designs are complete. Windows CI may continue automatically and should be checked, but installer artifacts are not the current design priority.
- Keep commits and the handoff current. Never claim background work continues after the active session ends.

## Completion and QA

Do not claim a page is pixel-perfect merely because it is implemented. Compare the running app at actual Windows software viewport sizes against the corresponding approved panel, inspect visible mismatches, fix them, and run relevant tests/build. Record per-page verification status and evidence. Overall pixel-perfect acceptance remains **0/16** until individually supported by screenshot comparison and sign-off.

## Latest checkpoint — 2026-12-31

- Branch: `desktop-foundation`
- App rollback commit: `d61ae66059cdbaf37c273ebaf4b870f43d9c7e87` — removed the Reports grid override after it caused a Settings heading-position regression.
- Browser Smoke #794: **success** for `d61ae660...`; all app-page checks passed. Artifact ID: `18312104239` (screenshots at 1440×900 and 1024×700 where configured).
- Windows CI #2253: **success** for `d61ae660...`.
- The failed Reports grid experiment must not be reintroduced. Reports still has a horizontal top subnav; the reference uses an inner vertical navigation. A safer DOM-aware solution is still needed.
- Screenshot review of artifact #794 confirmed the rollback restored the Settings page heading placement. Product List category-browser layout, Add Product expanded fields, Purchase invoice layout, Transfer and Adjustment screens remain functional and readable in sampled screenshots, but are **not pixel-perfect certified**.
- Known visual/structural differences requiring future review:
  - Supplier Management currently presents stacked add/list/payment/account panels rather than the reference's two-pane supplier list + selected supplier ledger/batches composition.
  - Reports currently uses horizontal subnav and a different report summary/table arrangement from the reference's vertical inner menu and inventory overview.
  - Product List uses the approved later owner-requested category browser and larger category tiles; preserve these explicit requirements while reconciling the reference table and category interaction.
  - Add Product contains extra fields required by the business workflow; do not remove them merely to reduce visual density.
- Next work: continue the remaining operational-page batch with safe, reference-led corrections. Prioritize structural mismatches only after tracing the existing DOM, page activation and handlers. Do not reintroduce the failed Reports grid CSS. Then run one consolidated Browser Smoke and Windows build/test check, inspect fresh screenshots, and record results.

## Continuity rule

This file is the repository-level reminder for future chats. The original image itself is preserved in the user's ChatGPT Library at the exact path above. At the start of every new Shekh Stock chat:
1. Read this file and retrieve/inspect the exact original Library image and companion rules.
2. Read the latest project handoff/checkpoint and current branch/commit state.
3. Resume from the last verified pending task. Never repeat completed work unless a regression is found.
4. Persist code commits, test/build outcomes, screenshot comparisons, completed-page status, and the next pending task.
5. Do not claim changes, passing tests, or pixel-perfect completion without actual evidence.


## Reports vertical-navigation batch — 2026-12-31

- App commit: `c674f1bf7d6884de5e05fe3b97d34b6210a9ee1f` — Reports uses a desktop two-column layout only when `#reports.active`; the vertical navigation sits beside the report workspace. This avoids applying a grid to inactive page sections.
- Browser Smoke #795: **success**. Artifact ID: `18314211006`.
- Fresh 1440×900 screenshot review: Reports vertical navigation visible and the report workspace remains readable; Settings heading remains at the top of the active page; Supplier Management two-pane list/account composition remains intact with ledger and batches tabs. These are screenshot observations, not pixel-perfect certification.
- Windows CI #2254 was still in progress at the time of this checkpoint; check its final conclusion before closing the batch.
- Remaining Reports differences from reference: current workspace retains date-range/report KPI and multiple operational-history tables rather than the reference's inventory filters, four value cards and location-wise inventory table. Keep business data/functional reports; next refine grouping and visible information hierarchy without deleting existing reporting capabilities.
- Overall acceptance remains **0/16**.
