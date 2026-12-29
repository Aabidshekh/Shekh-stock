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

**Important sizing exception (owner clarification, 2026-12-30):** Do NOT copy the reference collage's raw pixel dimensions, spacing, padding, widths, heights, font sizes, or control sizes. Set all spacing and sizing according to the actual Shekh Stock software window, available content area, readability, and responsive behaviour. The design must look like the reference, but fit naturally and usefully inside the real software. Preserve the reference's intended hierarchy and arrangement while scaling/reflowing only as required by the actual app viewport. Never shrink controls to the tiny dimensions visible inside the collage.

Each page must follow only its matching reference panel. Never borrow another page's form/table/layout structure just to make pages look uniform. Shared shell elements may remain consistent where shown.

## Locked pages

- Dashboard: already approved; do not redesign or change its theme/layout.
- Sale / Invoice: already approved; do not redesign or change its theme/layout.

## Design intent

Modern, premium, clean, easy to use and easy to understand. The original direction was informed by Zoho Books (professional visual structure), Vyapar (shop workflow) and Khatabook (simplicity). The approved collage—not generic interpretations of those products—is the actual visual authority.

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

## Completion and QA

Do not claim a page is pixel-perfect merely because it is implemented. Compare the running app at actual Windows software viewport sizes against the corresponding approved panel, inspect visible mismatches, fix them, and run relevant tests/build. Record per-page verification status and evidence in the project handoff/audit register.

## Continuity rule

This file is the repository-level reminder for future chats. The original image itself is preserved in the user's ChatGPT Library at the exact path above. If the image is not currently visible in context, retrieve it from that Library path before making visual decisions.

At the start of every new Shekh Stock chat:
1. Read this file and retrieve/inspect the exact original Library reference image and companion rules.
2. Read the latest project handoff/checkpoint and current branch/commit state.
3. Resume from the last verified pending task. Never repeat completed work unless a regression is found.
4. Persist code commits, test/build outcomes, screenshot comparisons, completed-page status, and the next pending task so the next chat can continue directly.
5. Do not claim changes, passing tests, or pixel-perfect completion without actual evidence.

## One-page-at-a-time execution rule (owner-approved, 2026-12-30)
Complete exactly one operational page fully before beginning visual implementation on another page. For the active page: preserve working features and data behaviour; implement its matching reference design with app-native sizing; run relevant automated tests/builds; inspect fresh screenshots at actual desktop viewport sizes; correct remaining visible mismatches; and record the code commit, test runs, screenshot evidence, and verified status in the project handoff. Only then move to the next page. Do not work on several page designs in parallel or skip ahead. Resume from the last verified checkpoint in every new chat and do not repeat completed work unless a regression is found.
