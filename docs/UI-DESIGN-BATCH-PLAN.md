## Latest continuation checkpoint — 28 December 2026, 23:09 IST

- Repository: `Aabidshekh/Shekh-stock`. Continue only on `desktop-foundation`; latest verified browser-test SHA: `13d1f7d2997c8c08623bb6699dd16612dea6e99c`. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Browser Smoke #671 / run `52349612516` SUCCESS: 24 sections navigated and screenshot artifact `18072072656` inspected. Stock Out and Stock Transfer current layouts are functional but not reference-pixel certified.
- Stock Transfer multi-item upgrade is in progress: frontend cart supports accessory quantities and mobile IMEI lines; backend already accepts multiple `items[]`. Approval now builds per-mobile-item IMEI assignment controls; receipt supports multiple accessory quantities and selected dispatched IMEIs, including partial receipt. Transfer details show the recorded request timestamp. No planned/future date field was added because the workflow timestamps the actual request automatically.
- Browser Smoke #699 / run `52353769807` SUCCESS: Stock Adjustment workspace + three-part preview, Damage/Replacement side-by-side panels, and Stock Transfer multi-item accessory quantity + exact mobile IMEI workflow passed at 1440×900 and 1024×700; artifact `18075380575`. Browser Smoke #708 / run `52355033673` SUCCESS after allowing the expected tablewrap inner padding in the Stock Transfer cart width check; artifact `18075506441`. Browser Smoke #711 / run `52355312737` SUCCESS on SHA `fbfe28f39b2d631a8b65e51f19d7ea04b44372c8`.
- Windows CI #2124 / run `52351907418` SUCCESS on app/test SHA `a8f6ba6e0bb98ed23414f823f74d4d3853fd6f58`: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous-version + current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite under Electron and Windows DPAPI safeStorage all passed. New mobile damage/replacement service tests (exact original IMEI, unique replacement IMEI, stock balance and pending quantity) passed in Windows CI #2131 / run `52353921517`; installer upgrade/reinstall/uninstall and recovery stages are still running. Stock Adjustment service tests cover costed increases, idempotency, manual-batch versus FIFO layer consumption, overdraw prevention, and rejection of mobile/service/duplicate-product lines. Windows CI #2140 failed on a stale Damage/Replacement UI selector assertion (`sqliteDamageImeis` vs the existing singular `sqliteDamageImei`); this test-only mismatch was corrected in commit `524267b4366dbebb09e1122a82404b77dec46184`. Windows CI #2144 / run `52354666546` passed automated tests, offline licence fixture and encrypted SQLite/WAL/wrong-key/backup checks; installer build/upgrade/recovery stages were still running at last check. New read-only Sales History tests were added in `tests/sales-history-readonly-ui.test.cjs`; Windows CI #2149 / run `52355437246` is validating them.
- Customer Accounts #610, Purchase Return #614, Purchase Entry #616, Stock In #665/#666 and Stock Out scanner checks remain verified on prior successful browser runs. Stock In remains a dedicated workspace. Preserve Dashboard and Sale layouts.
- Handoff rule: after each meaningful batch, update this file plus `docs/CURRENT-AUDIT-REGISTER.md`, `docs/MASTER-PROJECT-ROADMAP.md`, and `docs/UI-DESIGN-BATCH-PLAN.md` with latest SHA, tests, blockers and exact next step. Never restart completed work from scratch. Physical W01–W12 acceptance and pixel-perfect reference comparison remain pending; pixel-perfect certification remains 0/16. Installer remains unsigned pending Authenticode certificate.
- Next: verify Browser Smoke #688 and Windows CI #2124; fix only reproducible defects. Then continue Stock Out scan-first layout refinement and Stock Transfer screenshot review. Never alter `main`, approved Dashboard/Sale, repository visibility, signing/licensing release gates without owner approval.

---

# Shekh Stock — Operational UI Design Batch Plan

Last reconciled: 28 December 2026
Work branch: `desktop-foundation`
Current branch HEAD at handoff: `b18555ba71904b33e91ee4ad8cf691cde750ceca`
Latest Stock In app-code checkpoint: `e5ff042dc6458ff68974fec68c717d92540ce1be`; layout CSS checkpoint: `e6fd63f7448195833c37c4f32f3f86b9b42fc3f6`
Browser Smoke #610 Customer Accounts, #614 Purchase Return and #616 Purchase Entry passed.
Browser Smoke #663 passed Stock Out barcode/manual-batch/mobile IMEI checks and Customer Return Good/Damaged UI interactions, then exposed a stale assertion expecting Stock In to redirect to Purchase. The current app correctly opens the dedicated Stock In workspace; Browser Smoke #664 confirmed the Stock In section but ran the Transfer History redirect assertion after the harness removed `ss-desktop-mode`; #665 / run `52348551414` restores desktop mode before testing legacy redirects.
Windows CI #2089 / run `52309863680` and #2096/#2097 passed automated tests, encrypted storage, installer lifecycle, recovery, native SQLite and DPAPI gates.
Stock In screenshot #653 confirms the title/helper layout fix; #655 confirms the correct barcode selection.
`main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.

## Goal

Complete the remaining operational screen design work efficiently by using shared visual components and grouped implementation batches. The approved Dashboard and Sale / Invoice layouts are locked and must not be changed. The final product remains Windows-installed Electron software.

## Acceptance rules

- Match each operational screen to its corresponding approved reference tile at fixed 1440×900 and 1024×700 viewports, using the same deterministic fixture and selected location.
- A browser smoke pass proves rendering/navigation and tested interactions only; it does not prove pixel-perfect parity.
- Mark a screen pixel-perfect only after inspecting both viewport screenshots against the reference tile and recording the exact source SHA and artifact.
- Preserve existing DOM IDs, event handlers, IPC contracts, validation, permissions, database/service logic, stock ledger, IMEI, batch provenance, supplier/customer ledgers and audit protections.
- Do not remove or hide required workflows merely to simplify the screenshot.
- Keep all work on `desktop-foundation`; do not change `main`.
- Run the relevant UI tests and Browser Smoke after each batch; run Windows Installer CI after source changes that affect packaged app code. Inspect resulting screenshots before accepting a batch.
- Physical W01–W12 acceptance remains Owner-pending and cannot be replaced by CI.

## Shared design-system pass

Before styling individual screens, identify and reuse the existing page-header, summary-card, filter-toolbar, table, form-field, tab, side-panel, status, empty-state and confirmation patterns. Prefer scoped CSS and existing components over broad global selectors. Keep responsive rules aligned with the actual desktop workspace widths.

## Implementation order

### Batch 1 — Supplier and account workflows
1. Supplier Accounts: supplier directory on the left; selected supplier profile and account summary on the right; Ledger / Batches tabs. Preserve supplier create, payment, returns, history and ledger operations.
2. Customer Accounts: review existing customer-account workspace against its reference; preserve separate ledgers, direct udhaar, independent receipts, invoice allocations and statement export.
3. Purchase Return: compact supplier/return header and item table; preserve exact-batch/IMEI checks, reason, history and stock/accounting effects.
4. Purchase: retain multi-line purchase and supplier bill-date functionality; finish reference-table visual refinement.

Batch 1 progress: Supplier Accounts and Customer Accounts workspace layouts are implemented and browser-verified; Purchase Return and Purchase Entry full-width forms passed Browser Smoke #614 and #616. Purchase Return service tests cover stock/batch deduction, GST-inclusive supplier credit, idempotency, over-return and original mobile IMEI selection. Purchase remains due for detailed reference-table refinement. Pixel-perfect reference comparisons remain open.

Batch 2 progress: Dedicated Stock In now opens independently of Purchase and uses normalized batches with product-barcode selection, accessory quantities, mobile IMEIs, actual cost and Owner-only enforcement; supplierless manual receipts do not create supplier dues. Stock In accessory receipt and barcode selection are browser-verified; supplierless service/UI tests passed in Windows CI #2090/#2091 and full installer/recovery gates passed in #2096/#2097. Browser Smoke #662 is checking the full suite; Stock Out manual-batch/mobile IMEI checks remain to be confirmed.

### Batch 2 — Stock workflows
5. Stock In / Receive.
6. Stock Out.
7. Stock Transfer.
8. Stock Adjustment.
9. Damage & Replacement.

### Batch 3 — Returns and history
10. Customer Return.
11. Sales History.

### Batch 4 — Product, barcode, reporting and administration review
12. Product List.
13. Add / Edit Product.
14. Barcode & Print.
15. Reports.
16. Settings & Backup.

Product List, Add Product and Barcode already have implementation improvements and smoke evidence; review them against the reference rather than restarting them. Purchase has functional multi-line entry and schema v43 supplier bill date, but its compact row layout is not yet pixel-perfect. No operational page is currently certified pixel-perfect (0/16).

## Current verified checkpoint

- Branch HEAD reviewed: `5b049615932ddc086f44b30316ae28f25d5e36e0`.
- Schema version: 43.
- Browser Smoke run `52284632399`: SUCCESS; artifact `18046390461`; screenshots at 1440×900 and 1024×700. Purchase flow and fixed viewport captures are present, but visual acceptance is still open.
- Windows Installer run `52284748520`: SUCCESS; artifact `18044514160`. Automated application tests 445/445, signed test fixture 1/1, encrypted-storage suite 29/29, dependency audit 0 known vulnerabilities, installer upgrade/reinstall/uninstall/data-preservation and first-run recovery checks passed. Installer remains unsigned because no Authenticode certificate is configured.
- Product List category grid has been smoke-verified at four columns (1440×900) and three columns (1024×700); this is not whole-page pixel-perfect acceptance.
- Add Product live preview and Barcode two-tab/preview work have prior Browser Smoke evidence; they still need reference-by-reference visual acceptance.
- Physical PC, LAN, scanner, printer and second-drive acceptance W01–W12 remains pending.

## Immediate next task

Supplier Accounts directory/detail composition and functional Ledger / Batches tabs are committed. Customer Accounts now has an explicit directory/statement workspace and grouped forms; latest validation is pending. The Batches tab calls an owner-only supplier-scoped batch-history service through trusted IPC/preload and preserves original supplier attribution through source-purchase provenance. UI/service tests cover preserved controls, selected supplier, batch history and owner authorization. Browser Smoke #574 passed layout and tab interaction; #575 is checking the final supplier directory table widths. Windows CI #2035 passed 450/450 app tests and all installer/recovery/native SQLite/DPAPI gates on SHA `582ce775ed74d543e0e22c9522525ba6987285fe`; current app-code SHA `737f554c20b928cfcdc2e4cf72abf8627135bd99` is undergoing CI #2040. Inspect the latest screenshots at 1440×900 and 1024×700 before accepting Supplier Accounts. Next page: Customer Accounts.

## Latest work in progress — 28 December 2026

- Supplier Accounts UI commit: `c28c44efdf419c2639046b6bdbca60c300527e0b`; later documentation commits record this batch. The directory is assigned to the left column, selected supplier ledger to the right, and Add Supplier / SQLite summary / payment panels remain in the workspace.
- Existing supplier IDs, SQLite ledger calls, payment form and legacy browser fallback remain in place. Duplicate legacy payment and summary panels are hidden only in desktop mode to avoid showing two versions of the same Owner account workflow.
- Focused UI test added: `tests/supplier-accounts-ui.test.cjs`. CI and screenshot review are pending.
- Do not mark Supplier Accounts complete or pixel-perfect until tests pass and both 1440×900 and 1024×700 screenshots have been compared against the approved reference.


## Documentation reconciliation

Current-status headers and continuation checkpoints in `SESSION-HANDOFF.md`, `CURRENT-AUDIT-REGISTER.md` and `MASTER-PROJECT-ROADMAP.md` have been refreshed to schema v43 and the latest verified/pending CI evidence. Older dated sections remain intentionally preserved as historical records.
