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

## Pixel-match requirements

For every operational page, match its corresponding panel in the approved image as closely as possible:
- page layout and component placement
- visual hierarchy and content grouping
- spacing, sizing, alignment and proportions
- typography, font weights and text density
- purple/white palette, surfaces, borders, radii and shadows
- form fields, filters, tables, action buttons and icon treatment

**Adapt the reference to the actual Windows software viewport and usable content area.** Do not copy the raw pixel dimensions of the collage or its tiny embedded screenshot tiles. Preserve the same relative visual proportions and hierarchy at the app's real desktop size, with sensible scaling and usable controls.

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

Do not claim a page is pixel-perfect merely because it is implemented. Compare the running Windows-size page against the corresponding approved panel, inspect at the actual app viewport, fix visible mismatches, and run the relevant tests/build. Record per-page verification status in the UI audit register.

## Continuity rule

This file is the repository-level reminder for future chats. The original image itself is preserved in the user's ChatGPT Library at the exact path above. If the image is not currently visible in context, retrieve it from that Library path before making visual decisions.
