## Verification update — 29 December 2026

- Browser Smoke run `52388744750` completed successfully on app SHA `ebe2a34e81795b70881768104ea1f9fa789a8e48`, artifact `18090145519`; Stock Adjustment and Customer Return screenshots were inspected at 1440×900.
- Windows CI run `52388752556` on test SHA `f7a167b2a949cc59216969ee86bcf0f6f9fdf4e6` has passed the complete automated test suite, signed offline licence fixture, and encrypted SQLite/WAL/wrong-key rejection/backup checks. Previous-version installer build was still in progress at this update; do not mark the installer/upgrade pipeline complete yet.
- Latest docs branch head before this update: `d2ca7acbbc413b7242ccef26b2a47f5e9a0623b8`. Current visual checkpoint remains Stock Out, Purchase, Purchase Return, Stock In, Stock Adjustment and Customer Return; Dashboard/Sale stay locked; pixel-perfect certification remains 0/16.

---

## Latest continuation checkpoint — 29 December 2026 (Stock Adjustment and Customer Return)

- Latest branch/test head: `f7a167b2a949cc59216969ee86bcf0f6f9fdf4e6` on `desktop-foundation`; never modify `main`. Dashboard and Sale / Invoice remain locked.
- **Stock Adjustment:** replaced three large numbered step banners with compact section headings; location/product controls, live Current Stock / Adjustment / New Stock preview, increase/decrease selection, quantity, conditional FIFO/manual batch, reason/note and permanent audit history remain unchanged. App markup/CSS commit `05ff5ba88fb76e1045a3fb48ff3e18e80be84f8d`; UI test commit `7c7f035e4be4dfb870288911f75761ea58be3aea`.
- **Customer Return:** replaced numbered banners with compact section headings. Original invoice, sold item, accessory return quantity, mobile sold-IMEI match, condition (usable vs damaged), reason, and invoice-linked return/audit logic remain unchanged. App markup/CSS commit `ebe2a34e81795b70881768104ea1f9fa789a8e48`; UI test commit `f7a167b2a949cc59216969ee86bcf0f6f9fdf4e6`.
- Browser Smoke run `52388744750` passed on app SHA `ebe2a34e81795b70881768104ea1f9fa789a8e48`, artifact `18090145519`. The Stock Adjustment and Customer Return 1440×900 screenshots were opened and inspected. Browser Smoke covers all pages at desktop and minimum desktop viewport; this run passed.
- Damage & Replacement remains the previously approved side-by-side wide-screen / stacked narrow-screen workspace; do not replace it with a tab design without new authorization.
- Windows CI run `52388752556` is running on latest test SHA `f7a167b2a949cc59216969ee86bcf0f6f9fdf4e6`; automated tests were still running at checkpoint time. Earlier run `52387707709` on SHA `523999234ec6bc5dd2fb2cff4603f59939cfb2be` passed automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key rejection and backup checks; installer/upgrade steps must be checked separately.
- Overall operational UI pixel-perfect certification remains **0/16**. Do not claim all pages are pixel-perfect or the Windows installer is fully accepted. Physical Owner W01–W12 PC/LAN/scanner/printer/backup acceptance and Authenticode signing remain pending.
- Next visual batch: Damage & Replacement detail polish (without changing approved side-by-side layout), then Product List / Add Product / Barcode, followed by Reports / Settings / Backup. Preserve business logic, IDs, IPC, ledger, batch provenance and permissions. Do not change Dashboard or Sale / Invoice.

---

## Latest continuation checkpoint — 29 December 2026 (Stock Out, Purchase, Purchase Return and Stock In)

- Repository: `Aabidshekh/Shekh-stock`; continue only on `desktop-foundation`, never `main`. Latest branch/test head: `a2949da207c901779c5aece7717d577f37f6a175`. Latest app-code visual commit: `62b51a391c6cc546fc2b9709a869200518780c76`. Dashboard and Sale / Invoice remain locked and unchanged.
- **Stock Out:** approved compact structure now uses To / Purpose, Location and read-only automatic Date in one row; full-width scan panel; accessible responsive CSS-grid item row with Product, Available, Qty and Location; FIFO/manual batch, barcode and exact mobile IMEI workflows remain. The grid replacement fixed the previously cramped table columns. Screenshot verification at 1440×900 and 1024×700 is recorded in browser artifact `18086613362` (run `52385879568`, app SHA `2a82bb1abe5a49924535ec5c87e3c799259f9436`); screenshots `shekh-stock-stockout-1440x900.png` and `shekh-stock-stockout-1024x700.png` were opened and inspected.
- **Stock Transfer:** compact From / To / Date route, full-width add-item action, owner mobile exact-IMEI selection and mixed accessory/mobile cart were browser-verified. Run `52385231253` passed on app SHA `595b4105d2647eb5d3e29f0078e73035ecd1503c`, artifact `18088031290`; 1440×900 and 1024×700 screenshots were inspected. Test fixtures were adjusted so the owner IMEI workflow loads its exact test device; no stock transfer business rules were relaxed.
- **Purchase:** compact four-field desktop invoice header (Supplier, Receiving Location, Bill No., Bill Date), plain section headings and table-like multiline item rows. Preserved multi-product invoices, batch number, barcode/IMEI scan, purchase cost, GST, selling price, line totals and invoice totals. Visual screenshots from run `52387031997` / artifact `18089570004` were inspected at 1440×900; 1024×700 capture is included.
- **Purchase Return:** plain compact section headings; original-purchase and exact purchased-item selection remain the source of truth for returnable quantity, batch provenance and mobile IMEI. Reason, debit-note reference and return history remain unchanged. 1440×900 screenshot inspected in artifact `18088037790`.
- **Stock In:** manual receiving form is now a compact responsive 3-column desktop / 2-column medium / 1-column narrow grid. A follow-up screenshot exposed that the layout CSS overrode inline conditional visibility; fixed with explicit hidden-state selectors. The verified accessory view shows Quantity and hides mobile IMEI; Owner-only restriction and mobile IMEI validation remain. Browser Smoke run `52387989481` passed on app SHA `62b51a391c6cc546fc2b9709a869200518780c76`, artifact `18088037790`; screenshot `shekh-stock-stock-1440x900.png` was opened and inspected.
- Key app commits: Stock Out responsive grid `2a82bb1abe5a49924535ec5c87e3c799259f9436`; Purchase compact header `58ed258a260b7e2bf37bab6685e62d2544b3e233`; Purchase plain headings `1cdc94697330aa0de0a0f7f846cd1e9d29fa6460`; Purchase Return headings `525c5c15abaf1dd531fe7f06288bb2cc2e88d694`; Stock In grid `0de7bb7170adf1c49e13345de3162921d40e8573`; Stock In conditional visibility fix `62b51a391c6cc546fc2b9709a869200518780c76`.
- Test corrections made after converting Stock Out from HTML table to accessible grid and simplifying Purchase headings. Latest UI test head `a2949da207c901779c5aece7717d577f37f6a175` updates the Stock In conditional visibility assertion. Do not treat earlier Windows CI failures on stale assertions as current app failures.
- Windows CI run `52387707709` on test SHA `523999234ec6bc5dd2fb2cff4603f59939cfb2be` has passed automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key rejection and backup checks; previous-version installer build was still in progress at checkpoint time. Windows CI run `52387989865` on app SHA `62b51a391c6cc546fc2b9709a869200518780c76` also passed automated tests and those security checks; installer build stages were still in progress. Check current Actions before claiming installer/upgrade/reinstall success.
- Overall operational UI pixel-perfect certification remains **0/16**. Screenshots show clear alignment progress but do not certify every page. Physical Owner W01–W12 PC/LAN/scanner/printer/backup acceptance and Authenticode signing remain pending.
- Next visual batch: Stock Adjustment, Customer Return, and Damage & Replacement. Continue page-by-page from the approved board, preserve all business logic and IDs, then run one complete browser smoke plus Windows CI after the batch. Do not change Dashboard or Sale / Invoice.

---

## Stock Out reference-layout batch checkpoint — 29 December 2026

- Repository: `Aabidshekh/Shekh-stock`; work only on `desktop-foundation`; Dashboard and Sale/Invoice remain locked.
- Stock Out page now follows the compact reference structure: To / Purpose, Location and read-only automatic Date row; full-width barcode / IMEI scan field; product row with Available, Qty and Location; removal method, conditional batch / exact-IMEI controls, note, Cancel and Stock Out actions.
- Existing normalized stock-out submit path remains intact: the free-text To / Purpose field continues to populate the existing `reason` field; the date is a display of the local machine date only, while the database continues to record its authoritative creation timestamp. Do not present it as a user-editable backdated transaction date.
- Renderer now calculates Available from the selected location's available batch quantities, or the available device count for mobile stock. FIFO, manual batch barcode, product barcode and exact mobile IMEI selection / submit logic remain in place. Reset restores the automatic date.
- Stock Out implementation commits: `6af6b09202f339b570c017586bd2b28e25998cbe` (layout), `6759c170bc9f3b379a11d487b9497f9a3166926f` (live availability), `7e12eb36c6a6907d69b77c4c052a31946ec67d2e` (date initialization), `1cd2d38462cb2bb8c2f8234bb57d982faa45d00c` (date after reset), `57b3d8471525032ed2146865fa4da9cabee7f7ae` (legacy grid override), `2fb99041a940c248df55ba444b6d0b10e4957012` (horizontal metadata row and full-width table), `f2800cf1dbb3012ea8011f4445d50006739286d5` (layout assertions), `4c999fb7e1c17b5597b97ec3c1e20aeeb61fbacc` (column group / control sizing), `b5785eb207ff29c818352d8a695a017c966cc8db` (explicit column widths), `ee456f580644e92fce78f2537f46c4061b589b55` (table min-width guard).
- Browser Smoke #739 / run `52381711414` passed on SHA `2fb99041a940c248df55ba444b6d0b10e4957012`; artifact `18085263184` (screenshots included, but it predates the final table min-width guard). Later browser attempts encountered Stock Transfer assertions before reaching the Stock Out screenshot: run `52383719032` failed the 1024px Transfer width assertion; run `52384345549` failed the mobile Transfer quantity-hidden assertion. These are separate Transfer regressions being worked on in the same branch; do not attribute them to Stock Out or claim the latest branch is smoke-green.
- Latest known app branch head at this checkpoint: `ee456f580644e92fce78f2537f46c4061b589b55`. Windows CI run `52384345607` was still in progress (automated tests step) when this checkpoint was written. Check current branch HEAD and live Actions before further edits.
- Screenshot comparison at 1440×900 confirms To / Purpose, Location and automatic Date are on one horizontal row; the scan field is full-width. The table width/column sizing was corrected after screenshot inspection, but a post-fix screenshot is still pending because the subsequent smoke runs stopped on Transfer assertions before reaching Stock Out. Do not mark Stock Out pixel-perfect until the post-fix 1440×900 and 1024×700 screenshots are opened and checked against tile 8 of `Shekh Stock Operational UI Design Board.png`.
- Pixel-perfect certification remains 0/16. Preserve the existing business logic, immutable stock history, batch provenance, FIFO/manual-batch and IMEI safeguards. Next: allow the in-progress Transfer regression work to finish; run the full Browser Smoke on the resulting branch head; inspect the Stock Out screenshot at both supported viewports; then continue visual alignment on the next page. Do not change Dashboard or Sale/Invoice.

---

## Screenshot verification + continuation checkpoint — 29 December 2026

- Repository: `Aabidshekh/Shekh-stock`. Work only on `desktop-foundation`; never amend or merge to `main`. App-code checkpoint: `ac55b02abb96ff3a792d55cec0812708105147a4`. This fixes the desktop Stock Transfer route override after the previous computed-grid check was shown to be a false positive. Dashboard and Sale/Invoice remain locked.
- Browser Smoke #734 / run `52361346680`: SUCCESS on app/test SHA `ac55b02abb96ff3a792d55cec0812708105147a4`. Screenshot artifact ID `18077977454` (`shekh-stock-browser-smoke.zip`). Artifact contains 37 PNGs at 1440×900 and 24 PNGs at 1024×700. It includes all 16 operational reference screens at 1440×900, plus extra owner/alternate/history views. The exact screenshot filenames are preserved in the artifact; do not regenerate the same baseline unless app code or test fixtures change.
- Latest transfer screenshots: `shekh-stock-transfer-owner-1440x900.png` and `shekh-stock-transfer-1024x700.png`. Both were opened and visually checked: From Location and To Location now render on one horizontal row at both sizes. The earlier CSS-grid-only assertion was insufficient; a later selector-specificity correction made the flex override take effect. The new smoke validates computed flex row/no-wrap. Note: the demo screenshot fixture selects Shop 1 for both source and destination; that is fixture data, not a claim that a same-location transfer is allowed.
- A 16-page side-by-side comparison was made against the original `Shekh Stock Operational UI Design Board.png`. Shared purple/white style is consistent, but the actual pages still differ materially from the compact reference tile layouts (step cards, page structure, density, and controls). Therefore **pixel-perfect certification remains 0/16**. Screenshot capture/inspection is complete for this pass; visual redesign/acceptance is not. Do not describe all pages as pixel-perfect or fully visually complete.
- Current visual comparison findings: Supplier Accounts and Customer Accounts have the closest structural correspondence (directory left, ledger/statement right) but still need exact spacing/density/reference alignment. Product List, Add/Edit, Barcode, Purchase, Purchase Return, Stock In, Stock Out, Transfer, Adjustment, Customer Return, Damage & Replacement, Sales History, Reports, and Settings/Backup all have captured screenshots but still need per-tile layout/density comparison and follow-up design work. Stock Out remains a known mismatch: current scan-first step form does not yet match reference's compact To/Location/Date row plus product table. Transfer route row is fixed, but reference Date field and compact route/table composition still need visual alignment.
- Previous functional/interaction work to preserve (do not redo from scratch): Sales History date-range screenshot/read-only invoice view; Stock Out barcode/FIFO/manual-batch/exact IMEI workflow; Stock Adjustment live preview; Reports navigation; Product List zero-stock categories; Stock In, Purchase Return, Customer Return layouts; Transfer History and Stock Out History screenshot/overflow coverage. Supplier Accounts left-directory/right-ledger workspace and tests exist; exact reference comparison still pending. Customer Accounts browser screenshot exists; real encrypted Windows ledger/receipt/balance and invoice/payment allocation runtime acceptance remains pending.
- Windows CI #2163 / run `52361346767`: SUCCESS on app/test SHA `ac55b02abb96ff3a792d55cec0812708105147a4`. Automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous-version installer build, upgrade/reinstall/uninstall, Windows first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and installer artifact upload all completed successfully (21/21 steps). This is CI evidence only; it does not replace physical W01–W12 acceptance or Authenticode signing. Browser Smoke #734 is also green.
- Evidence paths from this session (local container only; the durable GitHub artifact above is the handoff source): `/mnt/data/shekh-stock-smoke-734/`; comparison sheet `reference-comparison-contact-sheet.png`. Screenshots are CI artifacts, not committed app assets.
- New-chat resume: first read this checkpoint, `docs/OPERATIONAL-UI-REFERENCE-MATCH.md`, `docs/CURRENT-AUDIT-REGISTER.md`, and `docs/MASTER-PROJECT-ROADMAP.md`; check current branch HEAD and live Actions status; download artifact `18077977454` only if visual evidence is needed. Continue from the pending visual alignment list—never repeat already completed functional tasks or change Dashboard/Sale. Keep a per-page evidence ledger with commit SHA, viewport, screenshot filename, comparison result, and exact remaining delta.

---

## Latest continuation checkpoint — 28 December 2026, 23:55 IST

- Repository: `Aabidshekh/Shekh-stock`. Continue only on `desktop-foundation`; current branch HEAD `38a97dacd5808d739e38f6483ae4a700e22b775d`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Browser Smoke #711 / run `52355312737` SUCCESS on app/test SHA `fbfe28f39b2d631a8b65e51f19d7ea04b44372c8`; artifact `18073169540`. It passed full Chromium navigation plus Customer Return full-width layout at 1440×900 and 1024×700. Browser Smoke #709 also passed the Customer Return functional suite.
- Stock Out: scan-first workspace now spans its panel; barcode, FIFO, manual batch and exact mobile IMEI flows passed Browser Smoke #692. Screenshot checks were performed at both fixed desktop viewports.
- Stock Transfer: multi-item cart supports accessory quantities and multiple mobile lines; owner approval assigns exact IMEIs per mobile item; receipt supports partial quantities and selected dispatched IMEIs. Full-width cart table/padding checks passed Browser Smoke #708; multi-item UI and service checks passed in Windows CI #2124.
- Stock Adjustment: full-width form and three-part Current Stock / Adjustment / New Stock preview; conditional batch controls stay hidden when inactive. Browser Smoke #701 passed both fixed viewport geometry checks.
- Damage & Replacement: wide screens retain side-by-side cards; at 1024px the cards stack to full width so fields are not squeezed. Browser Smoke #701 passed the compact-width geometry check. Service tests cover source-batch provenance, original mobile IMEI damage and unique replacement IMEI.
- Customer Accounts #610, Purchase Return #614, Purchase Entry #616, Stock In #665/#666 and prior Stock Out/Transfer checks remain verified. Stock In is a dedicated workspace. Preserve the approved Dashboard and Sale/Invoice designs.
- Windows CI #2124 / run `52351907418` SUCCESS: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, installer upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage all passed. Latest Windows CI #2148 (Customer Return UI) and #2149 (Sales History read-only UI) are still validating; do not claim their full installer runs passed until complete.
- Schema v43. Installer remains unsigned pending Authenticode certificate. Physical W01–W12 PC/LAN/scanner/printer/backup acceptance remains Owner-pending. Overall pixel-perfect certification remains 0/16; browser smoke geometry is not pixel-perfect reference acceptance.
- Next: complete Windows CI #2148/#2149, finish Sales History read-only UI verification, then continue Reports and Settings/Backup visual review. Never alter `main`, approved Dashboard/Sale, repo visibility, signing or licensing release gates without Owner approval.

## Latest continuation checkpoint — 28 December 2026, 23:09 IST

- Repository: `Aabidshekh/Shekh-stock`. Continue only on `desktop-foundation`; latest verified browser-test SHA: `13d1f7d2997c8c08623bb6699dd16612dea6e99c`. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Browser Smoke #671 / run `52349612516` SUCCESS: 24 sections navigated and screenshot artifact `18072072656` inspected. Stock Out and Stock Transfer current layouts are functional but not reference-pixel certified.
- Stock Transfer multi-item upgrade is in progress: frontend cart supports accessory quantities and mobile IMEI lines; backend already accepts multiple `items[]`. Approval now builds per-mobile-item IMEI assignment controls; receipt supports multiple accessory quantities and selected dispatched IMEIs, including partial receipt. Transfer details show the recorded request timestamp. No planned/future date field was added because the workflow timestamps the actual request automatically.
- Browser Smoke #699 / run `52353769807` SUCCESS: Stock Adjustment workspace + three-part preview, Damage/Replacement side-by-side panels, and Stock Transfer multi-item accessory quantity + exact mobile IMEI workflow passed at 1440×900 and 1024×700; artifact `18075380575`. Browser Smoke #708 / run `52355033673` SUCCESS after allowing the expected tablewrap inner padding in the Stock Transfer cart width check; artifact `18075506441`. Browser Smoke #711 / run `52355312737` SUCCESS on SHA `fbfe28f39b2d631a8b65e51f19d7ea04b44372c8`.
- Windows CI #2124 / run `52351907418` SUCCESS on app/test SHA `a8f6ba6e0bb98ed23414f823f74d4d3853fd6f58`: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous-version + current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite under Electron and Windows DPAPI safeStorage all passed. New mobile damage/replacement service tests (exact original IMEI, unique replacement IMEI, stock balance and pending quantity) passed in Windows CI #2131 / run `52353921517`; installer upgrade/reinstall/uninstall and recovery stages are still running. Stock Adjustment service tests cover costed increases, idempotency, manual-batch versus FIFO layer consumption, overdraw prevention, and rejection of mobile/service/duplicate-product lines. Windows CI #2140 failed on a stale Damage/Replacement UI selector assertion (`sqliteDamageImeis` vs the existing singular `sqliteDamageImei`); this test-only mismatch was corrected in commit `524267b4366dbebb09e1122a82404b77dec46184`. Windows CI #2144 / run `52354666546` SUCCESS: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous-version/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite under Electron and Windows DPAPI safeStorage all passed. The read-only Sales History regression tests in `tests/sales-history-readonly-ui.test.cjs` passed in Windows CI #2149 / run `52355437246`; the full Windows installer, upgrade/reinstall/uninstall, Owner recovery, encrypted storage, Electron native SQLite and DPAPI checks also SUCCESS. New mobile Customer Return service tests verify exact original IMEI matching, good-return stock restoration, damaged-device isolation, and no over-return; Windows CI #2150 / run `52355892532` passed automated tests, offline licence fixture and encrypted SQLite/WAL/wrong-key/backup checks, with installer/upgrade/recovery stages in progress.
- Customer Accounts #610, Purchase Return #614, Purchase Entry #616, Stock In #665/#666 and Stock Out scanner checks remain verified on prior successful browser runs. Stock In remains a dedicated workspace. Preserve Dashboard and Sale layouts.
- Handoff rule: after each meaningful batch, update this file plus `docs/CURRENT-AUDIT-REGISTER.md`, `docs/MASTER-PROJECT-ROADMAP.md`, and `docs/UI-DESIGN-BATCH-PLAN.md` with latest SHA, tests, blockers and exact next step. Never restart completed work from scratch. Physical W01–W12 acceptance and pixel-perfect reference comparison remain pending; pixel-perfect certification remains 0/16. Installer remains unsigned pending Authenticode certificate.
- Next: verify Browser Smoke #688 and Windows CI #2124; fix only reproducible defects. Then continue Stock Out scan-first layout refinement and Stock Transfer screenshot review. Never alter `main`, approved Dashboard/Sale, repository visibility, signing/licensing release gates without owner approval.

---

# SHEKH STOCK — MASTER PROJECT ROADMAP

Last updated: 25 December 2026 — Software pending-work closeout verified by Windows CI #1902 / run `51788000285` (437/437 app tests; schema v42; all Windows installer/recovery/native SQLite/DPAPI gates passed). Next: Owner PC acceptance W01–W12.
Branch: `desktop-foundation`
Purpose: The single ordered source of truth for project progress across ChatGPT chats. Read this before continuing work.

## Current continuation status — 28 December 2026

- Current branch HEAD before this documentation update: `b18555ba71904b33e91ee4ad8cf691cde750ceca` on `desktop-foundation`. Latest Stock In app-code SHA: `e5ff042dc6458ff68974fec68c717d92540ce1be`; layout CSS SHA `e6fd63f7448195833c37c4f32f3f86b9b42fc3f6`. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Supplier Accounts and Customer Accounts workspace refinements remain implemented; Customer Accounts Browser Smoke #610 passed both fixed viewports.
- Purchase Return full-width form passed Browser Smoke #614; Purchase Entry full-width multi-line invoice passed #616 at 1440×900 and 1024×700.
- Stock In is now a distinct desktop workspace instead of redirecting to Purchase. It records supplierless manual receipts through normalized purchase batches, supports product barcode selection, accessory quantities, mobile IMEIs and actual unit cost, and is Owner-only. It does not create supplier dues. Browser Smoke #657 / run `52316938543` validates the latest Stock In barcode and downstream Stock Out mobile IMEI flow. Stock In screenshot #653 confirms title/helper layout; #655 confirms barcode selection. Windows CI #2096/#2097 passed supplierless Stock In service/UI tests, installer lifecycle, Owner recovery, encrypted storage, native SQLite and DPAPI.
- Windows CI #2089 / run `52309863680` passed automated tests, signed offline fixture, encrypted SQLite/WAL/backup, installer build/upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI.
- Schema v43. Installer unsigned until Authenticode certificate is configured. Physical W01–W12 acceptance and production licence/signing remain Owner gates. Pixel-perfect certification remains 0/16.
- Next: complete Browser Smoke #663 passed Stock Out barcode/manual-batch/mobile IMEI checks and Customer Return Good/Damaged UI interactions, then exposed a stale assertion expecting Stock In to redirect to Purchase. The current app correctly opens the dedicated Stock In workspace; Browser Smoke #664 confirmed the Stock In section but ran the Transfer History redirect assertion after the harness removed `ss-desktop-mode`; #665 / run `52348551414` restores desktop mode before testing legacy redirects.



Last updated: 28 December 2026 — Schema v43; Windows CI #2035 / run `52290493512` SUCCESS on app-code SHA `582ce775ed74d543e0e22c9522525ba6987285fe` (450/450 app tests, 1/1 signed fixture, 29/29 encrypted-storage, zero known vulnerabilities, all installer/upgrade/recovery/native SQLite/DPAPI gates). Latest CSS refinement is pending Windows CI #2040. Browser Smoke #574 / run `52291212652` passed layout and tab interaction; #575 checks the final directory-table refinement. Supplier Accounts is functionally implemented but not yet pixel-perfect certified.
Branch: `desktop-foundation`

## Current live continuation checkpoint — 28 December 2026

- Current app-code commit: `737f554c20b928cfcdc2e4cf72abf8627135bd99`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Supplier Accounts has a left supplier directory, right selected supplier account/ledger, functional Ledger / Batches tabs, Add Supplier below the directory, and account summary/payment below the ledger. The fixed directory rail is 320 px at 1440 width; final CSS keeps its columns readable and prevents the Edit action from wrapping.
- Supplier Batches uses owner-only `getSupplierBatchHistory`, registered via trusted `suppliers:batches` IPC and preload bridge. It returns batch quantities/rates and resolves direct/source purchase provenance for transferred stock. UI and service regression tests added; IPC surface test updated to 98 channels.
- Browser Smoke #574 passed at 1440×900 and 1024×700, including the Batches tab interaction. Smoke #571 verified a realistic supplier ledger and sample batch row. Latest directory table-width refinement is pending Browser Smoke #575.
- Windows CI #2035 passed 450/450 app tests, signed fixture, encrypted storage, dependency audit, installer/upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite and Windows DPAPI gates. It predates the latest CSS-only table-width refinement; CI #2040 is validating current app code.
- Continue next with Customer Accounts and Purchase Return review after Supplier Accounts final smoke/CI; then Purchase visual refinement, stock workflows, returns/history and remaining product/barcode/report/settings pages. Dashboard and Sale remain locked.
- Installer remains unsigned; physical W01–W12 and release/signing/licensing Owner gates remain open.




## Live repository checkpoint — 21 December 2026 (reverified)

- Latest verified Windows package/test SHA remains `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; CI #1789 / run `50786160245` is SUCCESS (22/22 steps; 410/410 app tests; 1/1 signed fixture; 29/29 encrypted-storage tests; dependency audit 0 known vulnerabilities).
- Comparing the live branch with the tested package SHA shows it is ahead with no commits behind; the changed-file set is limited to README/documentation. The checkpoint updates themselves are documentation-only. No application code or package configuration changed after the verified test build.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- No new unblocked release-critical application-code task is identified. Continue only with documentation/checkpoint accuracy or a newly reproducible defect. Physical W01–W12 and commercial Owner gates remain pending; do not start physical tests until Owner resumes.

## Historical Windows release-gate checkpoint — 19 December 2026

- Windows CI #1761 / run `50522514859` completed SUCCESS for workflow guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`.
- All 19 primary steps completed: dependency advisory review, automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Installer artifact upload was correctly skipped because the repository is public; only the lockfile review artifact was uploaded. No installer was distributed.
- Job-level `github.ref == 'refs/heads/desktop-foundation'` guard is now CI-verified. The workflow cannot run its lockfile-writing job on `main` or another branch through manual dispatch.
- Backup/restore source review reconfirmed automated coverage for invalid/wrong-key backups, safety backup verification, rollback, interrupted-restore recovery, symlink/sidecar rejection, temporary cleanup and retention durability warnings. No confirmed defect found in this review; do not alter code without a reproducible failure and regression.
- Physical W01–W12 remain untested until the Owner has the intended Windows PC(s), second drive, LAN and barcode hardware. Commercial signing/licensing/privacy decisions remain separate release gates.

## Historical security/audit batch — 19 December 2026

- Supplier legacy purchase-return identity fix and regression passed Windows CI #1742/#1743. Supplier GST-inclusive account-summary label and regression passed #1746/#1748.
- Paired LAN Shop A / Shop B scope regression passed full Windows CI #1745. Real LAN sale integration, cross-shop spoof rejection, staff price-override rejection, idempotent retry and no-write-on-rejection tests passed full Windows CI #1751/#1752.
- Supplier detailed ledger excludes draft/cancelled purchases and reconciles to account summary. Code `693e1c1...`, tests `1ea9bc0...` / `5bc73a7...`; full Windows CI #1753–#1755 passed.
- Supplier payment mode/reference/note validation and staff Owner-only supplier access regressions passed full Windows CI #1756/#1758.
- Explicit LAN deny-list tests for supplier and Owner administration commands passed full Windows CI #1759.
- Latest full Windows workflow #1759 / run `50519725498`, exact test commit `fa767b82e9a91ff93fb6a894525d8d479142bc1f`: SUCCESS, 22/22 steps. Automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current Windows installers, upgrade/reinstall/uninstall, Owner first-run recovery, Electron native SQLite and Windows DPAPI safeStorage all passed.
- Reviewed 85 preload invoke channels and main-process handlers, trusted-frame checks, shop-client allowlist, staff shop scope, hidden cost/profit fields, pairing/revocation and replay guard. No confirmed authorization bypass found in reviewed paths.
- Software-side supplier, IPC/staff and LAN audits are CLOSED. Physical W01–W12 and commercial release decisions remain Owner actions. Browser Smoke #405 passed. `main` remains unchanged.

## Current verified checkpoint — 21 December 2026 (authoritative)

- Latest verified Windows package/test commit: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; renderer packaging fix commit: `aef23cc35e1c962605a95aca002e8a3adc7eaa62`. Windows CI #1789 / run `50786160245`: SUCCESS, 22/22 workflow steps.
- Application suite: 410/410 passed; signed offline licence fixture: 1/1; encrypted-storage suite: 29/29; dependency audit: 0 known vulnerabilities.
- Schema v38 passed production migration, encrypted migration and Windows installer pipeline. Sale-line product-name snapshots preserve invoice history after product master rename.
- The explicit electron-builder allowlist includes `renderer/**/*`; regression tests verify every local script/link referenced by packaged HTML is present and covered by the package allowlist.
- Installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation, first-run Owner recovery, native SQLite and Windows DPAPI safeStorage checks passed. These are CI checks, not physical PC acceptance.
- Owner-approved test installer artifact ID `17431502556`, expiry 4 January 2027. Repository remains public and installer unsigned; this is a test artifact, not a signed commercial release.
- Dashboard source audit remains closed: Today is the default range; manual DD-MM-YY date lookup is supported; backend validates dates and uses Asia/Kolkata business dates. Tests cover Today/yesterday, selected Shop, selected Godown, sales-history reconciliation, inventory valuation and profit. Dashboard appearance was not changed.
- Sales/barcode/GST source audit remains closed: normalized scanner input auto-adds recognized IMEI, batch barcode or product SKU to the invoice cart; completed sales and lines are database-read-only; GST/non-GST snapshots and inclusive/exclusive/mixed-rate/discount rounding have regression coverage. Physical scanner/printer and accountant acceptance remain pending.
- Owner/Staff and LAN authorization source audit remains closed with no confirmed bypass: trusted app-frame IPC, staff assigned-shop scope, forced LAN location filters, Owner-only sensitive operations, cost/profit field redaction, session revocation, paired-device revocation, explicit LAN allowlist and persistent replay protection reviewed. Physical multi-PC acceptance remains pending.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched. Physical W01–W12 remain deferred; commercial signing, privacy and production licensing decisions remain Owner actions.

## Windows installer resource packaging fix — FIX VERIFIED + CI #1789

- Static package audit found that `index.html` loads `renderer/storage-bridge.js`, `renderer/auth-ui.js`, `renderer/dashboard-chart.js` and `renderer/app-ui.js`, but the explicit electron-builder `build.files` allowlist omitted the `renderer/` directory. The previous installer smoke checked the archive/native module but did not assert these renderer resources.
- Added `renderer/**/*` to `package.json` Windows packaging allowlist.
- Added `tests/package-assets.test.cjs` to verify every local script/link referenced by packaged HTML exists and is covered by the build allowlist.
- Packaging fix: `aef23cc35e1c962605a95aca002e8a3adc7eaa62`; regression test/matcher correction: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- Windows CI #1789 / run `50786160245`: **SUCCESS**, 22/22 steps; 410/410 application tests, 1/1 signed fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities. Installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI checks passed.
- Test installer artifact `17431502556` was uploaded under the Owner-approved public test-artifact policy; it remains unsigned and is not a commercial release.
- This is a packaging-only change; no UI design, business logic, database schema or `main` branch change.

## Documentation and release-package reconciliation — 21 December 2026

- Refreshed `README.md` to schema v38, 85 reviewed invoke channels, the CI #1789 / 410-test baseline, current private-LAN physical gate, and links to the authoritative release records.
- Added `docs/RELEASE-NOTES-1.0.0.md` for the Windows x64 Owner test build, including verified functionality, CI evidence, unsigned-installer warning, physical W01–W12 gates and Owner-blocked commercial licensing.
- Updated `docs/OWNER-WINDOWS-ACCEPTANCE.md`, `docs/OWNER-BACKUP-RECOVERY.md` and `docs/RELEASE-SIGNING.md` to the current CI #1789 baseline without marking physical checks passed.
- Added clear supersession notices to older architecture, module, security, continuation and roadmap snapshots so stale schema/test totals are not mistaken for current status. Corrected the encryption plan, activation-storage design and central-host boundary status.
- The documentation reconciliation commits are documentation-only and do not trigger CI. The separate renderer package allowlist fix and regression test were verified by Windows CI #1789 on package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- `main` remains untouched. No installer, repository setting, production key or licensing enforcement was changed.

### Exact continuation point — resume from here

1. First verify live `desktop-foundation` HEAD and latest Windows CI against the latest application-code SHA. Latest verified Windows package/test checkpoint: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed fixture; 29/29 encrypted-storage tests; dependency audit 0 known vulnerabilities).
2. Software-only audits are CLOSED for the current Windows release: sales/invoice/GST/profit; FIFO/batches/transfers/returns/damage/replacements/supplier ledger; Dashboard date/location; Owner–Staff/IPC/LAN; backup/restore source; licensing integration boundary; barcode scan-to-cart and invoice immutability. Do not repeat these audits unless code changes or a reproducible discrepancy appears.
3. No remaining unblocked release-critical application-code task was identified in this pass. Do not invent production activation behavior, seat rules or entitlement checks. Production activation import/status, seat enforcement and feature entitlements are blocked until the Owner approves commercial policy and production public-key custody.
4. Next actual release gate is W01–W12 physical acceptance on the intended Windows PC(s), second HDD, real LAN, barcode scanner and printer. Owner has deferred this; keep all W01–W12 PHYSICAL TEST PENDING and do not prompt or claim PASS until the Owner resumes.
5. Other Owner blockers: decide repository privacy and artifact cleanup; obtain a trusted Authenticode certificate and protected signing secrets; approve exact Lifetime/Subscription prices, seats, host-seat treatment, rehost allowance, offline grace/clock policy, feature matrix and production Ed25519 key custody. Do not change repository visibility, delete artifacts, sign builds or enable production enforcement without explicit approval.
6. Preserve `main` (`5cc743afb1964fdd3efe341bc2e280465e3f3816`), the approved Dashboard design/theme and all business data. Android, Repairing Workspace, iPhone and multi-business remain future phases.

Continue from here, not from the older dated checkpoint log below.

## How every new chat must continue

1. Read `docs/MASTER-PROJECT-ROADMAP.md` first, then `docs/SESSION-HANDOFF.md`.
2. Check the current `desktop-foundation` HEAD and latest relevant Windows CI run. Do not assume an old CI pass covers newer code.
3. Resume from **Next task** below. Do not restart broad audits of completed areas.
4. Work in consolidated batches: run independent audits, tests, documentation and release checks in parallel where safe; preserve dependency order for shared code, database, startup, licensing and packaging. Do not race writes to the same file. Every logical batch still needs tests, review and CI evidence.
5. After each meaningful task, update this roadmap and SESSION-HANDOFF with status, commit SHA, tests/CI, evidence, blockers and next task.
6. User message **OK** means continue the next task without asking again. Ask only when a real owner decision, physical action, or missing input blocks progress.
7. Report briefly in every update: **Complete / Pending / Next**.
8. Never call a feature physically accepted just because code or CI passes. Use the status definitions below.

## Status definitions

- **DONE + CI**: implementation exists and the relevant automated/Windows CI checks passed on the stated code SHA.
- **IMPLEMENTED**: code exists, but the latest relevant verification is not confirmed.
- **DESIGN / PROTOTYPE**: design or isolated prototype only; not integrated/production-ready.
- **PHYSICAL TEST PENDING**: must be tested on the actual Windows PC, LAN, scanner, printer or shop workflow.
- **OWNER ACTION**: requires the user's action or an explicit commercial/product decision.
- **FUTURE**: deliberately deferred to a later phase.
- **BLOCKED**: cannot proceed until the named dependency is resolved.

A module is fully complete for release only when implementation, automated regression tests, CI, physical acceptance where applicable, and documentation are all complete.

**Historical checkpoint note:** The dated checkpoint log below is append-only history. Any earlier “pending”, “running” or “not verified” status is superseded by the latest **Current verified checkpoints** and **Next task** sections above. Do not resume from an older checkpoint when a newer closeout exists.

## Non-negotiable project guardrails

- Repository: `Aabidshekh/Shekh-stock`.
- Engineering branch: `desktop-foundation` only.
- Never modify `main` without explicit approval. Last recorded main SHA: `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Keep the approved Dashboard design/theme/layout unchanged.
- Final product is Windows-installed Electron desktop software, offline-first; not a browser-only product.
- Do not change repository visibility or branch protections without explicit owner approval. Repository was last confirmed PUBLIC; this is a commercial-release blocker.
- Public installer artifact upload is enabled only with Owner approval; any such artifact is an unsigned test build while the repository is public. Do not treat it as a signed/commercial release or change repository visibility without explicit approval.
- No photos/images stored in the business database.
- Preserve business data, backup and restore access even if licensing expires or hardware changes.
- Separate staff authentication, LAN device pairing, database encryption and commercial licensing; they are not interchangeable.

## Historical continuation checkpoint — 20 December 2026 (superseded by authoritative checkpoint above)

- Latest application/test SHA: `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; Windows CI #1759 / run `50519725498` passed 407/407 application tests, 1/1 signed-fixture round-trip, 29/29 isolated encryption tests and dependency audit (0 known vulnerabilities). Windows installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI steps passed.
- Windows CI #1761 / run `50522514859` passed the workflow branch-guard-only commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552` and re-ran the same application test baseline (407/407; 29/29 encryption tests). This is not a newer application feature/fix.
- Audit source review: IPC storage boundary, schema migrations v1–v36, automatic backup/restore and activation-request integration were checked. No confirmed new defect found; no application code/schema changed in this review.
- Owner-only activation-request export is integrated in Settings and trusted IPC. Production activation import/status/startup verification is not integrated; no production public key or enforcement exists.
- Repository remains public; installer upload is gated to private repositories. Current installer is unsigned. Do not distribute it.
- Physical W01–W12 remain deferred by Owner. No CI result counts as physical acceptance.
- Current docs/audit checkpoint before this roadmap update: `21b6fa2d7055ae172cd66b2ddd07a4b7d63b4f3b`; latest application/test SHA is distinct from documentation commits. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.

### Exact next task

Continue safe software-only release-readiness work: reconcile the handoff/licensing docs and audit history with the verified current state; only add code/tests if a reproducible defect or concrete uncovered gap is found. Do not activate production licensing, change repository settings, delete artifacts, sign installers, or start physical W01–W12 without the required Owner actions. Repairing Workspace, Android, iPhone and multi-business profiles remain future phases.

## Ordered roadmap

### Phase 0 — Project governance and continuity
- [x] Dedicated `desktop-foundation` work branch; keep `main` untouched.
- [x] Session handoff document established.
- [x] Public test-installer artifact upload is enabled only with explicit Owner approval; the current approved artifact is an unsigned test build, not a commercial release. Repository visibility remains Public.
- [ ] Owner: make repository private before commercial source/installer distribution.
- [ ] Owner: enable appropriate branch protections after reviewing access and recovery.
- [ ] Owner: manually delete old installer artifact ID `17258302471` from Actions run `50366801692` (or allow expiry on 1 Jan 2027); do not share its URL.

### Phase 1 — Windows desktop foundation and data safety
- [x] Electron Windows desktop foundation and installer workflow.
- [x] SQLite schema/migrations; current schema v38 with exact sale FIFO cost-layer capture, partial-return cost allocation, immutable HSN and product-name invoice snapshots.
- [x] Encrypted database prototype/integration, WAL and wrong-key checks.
- [x] Windows DPAPI-backed Electron safeStorage path.
- [x] Owner first-run/recovery path and installer upgrade/reinstall/uninstall CI coverage.
- [x] Backup/restore automated tests and encrypted database backup checks.
- [x] Electron hardening: context isolation, sandbox, no Node integration, trusted IPC frame checks, external navigation/webview restrictions and CSP tests.
- [x] Windows installer build and smoke tests in CI.
- [ ] Physical Windows PC installation, first launch, upgrade/reinstall/uninstall and data preservation acceptance (W01, W12).
- [ ] Confirm production database/backup locations and documented restore procedure on target PC.

### Phase 2 — Product catalogue, categories and location inventory
- [x] Product/category/location foundations and database persistence.
- [x] Zero-stock categories remain representable; location-aware inventory model.
- [x] Stock adjustments with role restriction, idempotency, non-negative balance, batch cost layers and immutable movement/audit records.
- [ ] Physical verification of shop/godown visibility, role boundaries and location totals (W02, W03).
- [ ] Reconcile representative real-world stock counts and inventory valuation before release (W03, W10).

### Phase 3 — Purchases, suppliers and batch costing
- [x] Purchase/supplier records and supplier ledger foundations.
- [x] FIFO batch cost/selling-price layers and manual batch selection support.
- [x] Supplier rename legacy association and immutable ledger history safeguards.
- [x] Supplier account purchase-count stable-ID mismatch fixed; regression test added.
- [x] Historical schema v35 supplier immutable-history migration and fixtures; superseded by current schema v36.
- [x] Latest recorded Windows CI #1654 / run `50363285246` passed all 37 steps on SHA `6b89e954b7fa8eb011707a4d143b740b41c67fbc`; later Windows CI #1657 also passed its workflow mitigation SHA.
- [ ] Physical purchase, supplier rename, payment, purchase return, GST allocation and batch valuation reconciliation (W04).

### Phase 4 — Sales, invoices, barcode and IMEI lifecycle
- [x] Sales/invoice and stock-out foundations.
- [x] Barcode generation and scan-to-cart implementation.
- [x] IMEI lifecycle and mobile sale/return validation foundations.
- [x] Purchase/sales/IMEI/FIFO regression coverage exists.
- [ ] Physical barcode scanner: scan must add/select the correct product/batch in the intended invoice flow; validate quantity and price (W05, W06, W07).
- [ ] Physical barcode printer and direct-print workflow/label sizes acceptance (W06).
- [ ] Reconcile invoices, discounts, old/new price batch selection and stock deduction with test transactions (W06, W07, W10).

### Phase 5 — Transfers, returns, damage and replacement
- [x] Shop/godown transfer workflow with role scope and owner approval.
- [x] Accessory FIFO layer preservation and mobile IMEI transfer/partial-receipt regression tests in `tests/transfer-workflow.test.cjs`.
- [x] Customer returns: transactional stock/ledger writes, sold-quantity bounds, original IMEI checks and good/damaged handling reviewed.
- [x] Purchase returns and cumulative GST allocation reviewed with partial-return regression coverage.
- [x] Damage idempotency/double-submit protection and separate damage-cost ledger/reporting.
- [x] Replacement receipt quantity/location/IMEI/idempotency checks reviewed.
- [x] Stock adjustment and replacement operational history reviewed; no confirmed defect in those passes.
- [ ] Physical transfer, partial receipt, IMEI movement, good/damaged returns and replacement reconciliation (W05, W08, W09).
- [ ] Reconcile operational movement history against location stock and audit records.

### Phase 6 — Dashboard, financial reports and reconciliation
- [x] Dashboard and reporting data backed by normalized SQLite.
- [x] Profit/COGS logic reviewed: verified sale-item cost drives COGS; incomplete cost history suppresses misleading gross profit.
- [x] Customer returns reverse allocated revenue and verified cost; damage loss displayed separately from gross profit.
- [x] Daily profit/report business-date handling reviewed for Asia/Kolkata.
- [x] Supplier ledger totals/counts stable-ID logic reviewed and regression added.
- [ ] Physical day/week/month/year dashboard, sales-history and profit reconciliation against actual test invoices/returns/damage records (W10).
- [ ] Keep Dashboard appearance unchanged; only fix confirmed calculation/data defects.

### Phase 7 — Authentication, roles, LAN host/client and security
- [x] Owner/staff authentication, role and shop-scope controls.
- [x] Password hashing, failed-login throttling and session controls.
- [x] Owner-only one-time LAN pairing code, expiry/single-use redemption, hashed credentials and Owner revoke/list.
- [x] Client credential safeStorage/Windows DPAPI and TLS certificate pinning.
- [x] Electron IPC, renderer and CSP hardening checks.
- [ ] Physical two-PC LAN tests, offline workflow, reconnect/revoke and shop data separation (W02, W03, W12).
- [ ] Confirm central host PC shutdown/offline behavior matches the agreed operating model.

### Phase 8 — Backup, restore and PC recovery
- [x] Automated backup/restore and encrypted database backup test coverage.
- [x] Wrong-key and WAL-related checks in Windows CI.
- [ ] Configure and test automatic backup to the user's second HDD.
- [ ] Test restore from backup after simulated primary-drive failure using a safe test database.
- [ ] Test replacement-PC/Owner recovery without losing access to business data (W11).
- [x] Owner-facing backup/recovery instructions documented in `docs/OWNER-BACKUP-RECOVERY.md`; physical second-HDD and restore acceptance remain pending.

### Phase 9 — Commercial offline licensing and release security
- [x] Offline licence design, Ed25519 verifier prototype, strict JSON/duplicate-key parsing, sparse-array canonicalization and signed test-fixture round-trip are implemented and have passed the relevant Windows CI checkpoints.
- [x] Host-local DPAPI/safeStorage-protected installation identity and opaque host binding are implemented with bounded, atomic storage and regression tests.
- [x] Owner-only offline activation-request export is integrated through trusted main-process IPC and Settings UI; the opaque host binding is written only to the owner-selected request file and is not exposed to staff or LAN clients.
- [ ] Production activation-file import/status UI and startup verification: implement only after the production public key is provisioned and key custody/recovery is approved. No test key may be shipped.
- [ ] Owner rehost/replacement-PC issuance and recovery procedure; must preserve business-data access and backup/restore/export in all licence states.
- [ ] Client-seat enforcement in host pairing only after exact seat policy is approved; no seat limit is currently enforced.
- [ ] Final Owner policy: client-seat count and whether host counts; replacement-PC allowance/approval; subscription offline grace, renewal and clock-rollback policy; exact feature entitlements/IDs. Lifetime + Subscription offer is confirmed; prices and entitlement matrix are not.
- [x] Safety invariant documented: licence expiry/mismatch must never delete, encrypt away, or block access to business data, inventory, invoices, backup, restore or export. Production enforcement still requires implementation and tests.
- [ ] Obtain legitimate Windows code-signing certificate, configure secrets securely and verify Authenticode signature; current installer is unsigned.
- [ ] Owner decision/action: repository privacy and any old public installer artifact cleanup. Do not change visibility or delete artifacts without explicit approval.

### Phase 10 — Pre-release physical shop acceptance
- [ ] Complete and record all W01–W12 checks in `docs/SHOP-ACCEPTANCE-W01-W12.md`.
- [ ] Test on intended Windows PC(s), scanner/printer and LAN setup using test data.
- [ ] Reconcile inventory, invoice, FIFO, returns, damage, replacement, supplier ledger, profit, backup and restore.
- [ ] Resolve every failed test with a regression test where appropriate and repeat the physical test.
- [ ] Owner release sign-off and record installer version/checksum.
- [ ] This phase is not complete until all 12 physical checks are PASS.

### Phase 11 — Repairing Workspace (future module)
- [ ] Define repairing workflow and data model separately from stock/sales.
- [ ] Customer/device intake, device details and job/ticket number.
- [ ] Fault/condition, accessories received, technician assignment and job status.
- [ ] Estimate/approval, parts used, labour/charges and payment.
- [ ] IMEI/serial traceability, repair history and customer delivery.
- [ ] Repair parts stock integration, permissions, reports and audit history.
- [ ] Automated tests, CI and physical acceptance before release.

### Phase 12 — Multi-business architecture (future)
- [ ] Define business profiles and strict data isolation.
- [ ] Define business-specific locations, users, tax/invoice settings and permissions.
- [ ] Decide shared catalogue vs business-specific catalogue and transfer rules.
- [ ] Migration, backup/restore and reporting across business profiles.
- [ ] Test data isolation and cross-business access denial.

### Phase 13 — Android companion app (future)
- [ ] Define Android use cases and offline/LAN sync rules.
- [ ] Authentication, device pairing, permissions and conflict handling.
- [ ] Stock lookup, barcode scan, transfer/notification and approved workflows.
- [ ] Secure sync, retry queue, audit trail and Android device acceptance.

### Phase 14 — iPhone support (future)
- [ ] Evaluate iPhone requirements after Android workflow stabilizes.
- [ ] Implement supported companion features and secure sync.
- [ ] Device testing and release acceptance.

## Current verified checkpoints — 19 December 2026 (live checkpoint)

- Current application/test baseline: `fa767b82e9a91ff93fb6a894525d8d479142bc1f` (supplier/IPC/LAN regression batch). Workflow guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552` passed Windows CI #1761 / run `50522514859`; documentation-only checkpoint commits followed. The latest branch HEAD is checked separately from the latest application-code SHA.
- This batch fixes the Main Godown Dashboard scope: the selected Godown's own location ID is now passed to the normalized Dashboard query, rather than null (which previously aggregated every shop and godown). The inventory rows, sales, profit and stock-by-location widgets now use the selected location scope. The approved Dashboard layout/theme is unchanged.
- Added a regression in `tests/security-inventory.test.cjs` to guard against restoring the all-location Godown query.
- Verification PASSED: Windows CI #1741 / run `50502792865` and browser smoke #404 / run `50502792951` both completed successfully against this code commit. The selected-Godown scope fix is verified; the approved Dashboard layout/theme was not changed.
- Previous verified application-code baseline remains `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`, Windows CI #1740 / run `50492998872` SUCCESS (401/401 app tests; 29/29 encryption prototype tests; 22/22 workflow steps).
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched. Dashboard design/theme unchanged.
- No installer was delivered. Physical W01–W12, commercial signing/licensing decisions and repository privacy remain separate owner/release gates.

## Next task — exact resume point

1. Owner instruction on 19 December 2026: defer all physical PC/LAN/second-drive/scanner/printer acceptance until later. Do not ask the Owner to start W01 now. Keep W01–W12 marked PHYSICAL TEST PENDING.
2. Continue only work that can be completed safely without Owner hardware or commercial decisions: targeted source review, automated regression tests, security hardening for confirmed defects, and release documentation. Do not repeat closed audits without a new discrepancy.
3. The current software-side supplier, IPC/staff, paired-LAN, backup/restore source review and Windows workflow branch guard are complete at the recorded checkpoints. Latest application/test baseline remains `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; workflow guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552` passed Windows CI #1761 / run `50522514859`. Latest docs branch HEAD before this note was `5343bfd6a6bbbd6133fa949a93a22b9450e5f096`; release-decision checklist commit follows.
4. New Owner checklist: `docs/OWNER-RELEASE-DECISIONS.md`. It records repository privacy, Authenticode signing, licence seats/rehost/offline grace/entitlements/key custody and the deferred physical acceptance boundary. It does not change any setting or activate enforcement.
5. Do not implement production licence import/status, seat or feature enforcement until the Owner approves the commercial policy and provisions production public-key custody. Do not change repository visibility, branch protections, delete public artifacts, or configure signing without explicit Owner action.
6. Preserve `main` (`5cc743afb1964fdd3efe341bc2e280465e3f3816)), the approved Dashboard design, and all business data. Android, Repairing Workspace, iPhone and multi-business profiles remain future scope.

## New-chat starter message

Paste this in a new ChatGPT chat:

> Shekh Stock project ko continue karo. Sabse pehle repository ke `docs/MASTER-PROJECT-ROADMAP.md` aur `docs/SESSION-HANDOFF.md` padho, current `desktop-foundation` branch HEAD aur latest relevant CI verify karo, phir roadmap ke **Next task** se kaam shuru karo. Completed modules dobara audit mat karna jab tak koi naya failure/discrepancy na ho. Har task ke baad roadmap aur handoff update karna. Main ko aur approved Dashboard design ko bina permission change mat karna. Main sirf OK bolunga to agla task continue karna.


## Checkpoint — licence verifier test-fixture correction (19 December 2026)

- Inspected failing Windows CI #1658 / run `50370079891`, job `155394378531`. Automated tests reported 355/356 passing; the only failure was in `tests/licence-verifier.test.cjs` line 96: the maxClientSeats=0 assertion did not provide the expected host binding, so verifier correctly rejected the host mismatch before reaching seat-limit validation.
- Corrected both invalid-seat assertions (0 and 101 seats) to pass `expectedHostBinding: "host-binding-test-000001"`. Production verifier logic was not changed.
- Test correction commit: `29b08079c02884fb597e9a0538c9c06eb53052ed`.
- New Windows CI #1661 / run `50374090423` targets that exact commit and was in progress at the latest check. Job ID `155408333280`; tests/build/installer gates pending. Do not claim green until all required steps complete.
- Next: poll run #1661. If green, proceed with deeper verifier review and add regression coverage for duplicate JSON keys / strict envelope parsing if needed. If failing, inspect only the failing step and fix the confirmed defect.


## Checkpoint — strict licence JSON parsing hardening (19 December 2026)

- Security review identified that JavaScript `JSON.parse` silently accepts duplicate object keys. Although the signature check operates on the parsed canonical payload, accepting duplicate keys in licence envelopes/claims creates avoidable parser ambiguity.
- Added a bounded duplicate-key scan over the already-validated JSON text. It checks every object (including nested objects), decodes escaped key names before comparison, and rejects duplicate keys; recursion is capped at 24 levels and file size remains capped at 64 KiB.
- Added tests for duplicate envelope keys, duplicate signed claim keys, and escaped-equivalent duplicate keys.
- Production verifier change commit: `0d832673e39a4675245eb48c11737c5c4a32dbd6`.
- Regression test commit: `e24b63b2531974988159d474fb4a70a34b8fe5c1`.
- Windows CI #1662 / run `50374501525` targets the production change; CI #1663 / run `50374509137` targets the test commit. Both were in progress at the last check. Prior seat-test fix CI #1661 / `50374090423` was also still marked in progress. No verifier CI-green claim yet.
- Next: verify the latest CI #1663 on exact test SHA, inspect logs if failed, then review verifier integration boundaries. This verifier remains a standalone prototype, not production activation.


## Follow-up checkpoint — test fixture completion (19 December 2026)

- CI #1661 / `50374090423` exposed one more fixture omission: duplicate-feature assertion also needed the matching expected host binding. No production verifier defect was indicated by that failure.
- Fixed the duplicate-feature test to provide the correct host binding. Latest test commit: `ac9acc3595df1cb413c564d05d352ec029958c69`.
- Strict JSON parser production commit remains `0d832673e39a4675245eb48c11737c5c4a32dbd6`; duplicate-key regression tests plus fixture corrections are in subsequent commits.
- Latest Windows CI #1665 / run `50374692000` targets exact test commit `ac9acc3595df1cb413c564d05d352ec029958c69` and is queued. Older overlapping runs #1662–#1664 may still be active; do not use them as verification for the latest SHA.
- Next: poll #1665; inspect automated test output and complete all remaining Windows installer gates before marking this verifier revision verified.


## Execution approach — consolidated completion batches (19 December 2026)

Owner requested that remaining work be completed in consolidated batches rather than pausing after every small item. Apply this approach:
- Run independent code audits, regression tests, documentation, security checks, and release checks in parallel where safe.
- Keep dependency order for changes that affect shared files, database migrations, startup, licensing, or packaging; never race writes to the same file.
- Each logical batch must still have a clear commit, targeted tests, full Windows CI evidence, and roadmap/handoff checkpoint.
- Do not claim project completion while physical shop acceptance W01–W12, code signing, or owner-dependent commercial licensing decisions remain open.
- Current external/owner dependencies: private-repository decision and deletion/expiry of old public installer artifact; legitimate Windows code-signing certificate/secrets; licence commercial policy choices (perpetual/subscription, client seats and whether host counts, replacement-PC allowance, offline grace/expiry, future paid module entitlements); actual shop hardware for W01–W12.
- Dashboard approved design and `main` remain protected from changes.


## Latest code verification — duplicate-key parser integration (19 December 2026)

- CI #1665 / run `50374692000` failed during test-file loading because the new duplicate-key scan had been placed syntactically between a `try` and `catch`. The parser did not load; this was an integration syntax error.
- Corrected the parser block in commit `8cbe3160c773f02d8eef23a78582c09c05c32f76`.
- CI #1666 / run `50375343347` targets the exact corrected code SHA. At last poll automated tests were still running.
- Next: verify #1666 through all Windows installer, recovery, native SQLite, DPAPI and artifact gates. In parallel, continue safe independent audits/docs without touching Dashboard or `main`.


## Parallel security review checkpoint — renderer CSP (19 December 2026)

- Inspected current `index.html`: only external script tags are present; no inline executable script blocks or inline HTML event-handler attributes were found. Existing `tests/csp-hardening.test.cjs` enforces these constraints.
- Confirmed `script-src 'self'`; `style-src 'unsafe-inline'` remains intentionally documented as a legacy styling limitation pending a separately tested style migration.
- Targeted dynamic-render sink inspection covered dashboard summaries, staff/device/shop options, supplier and invoice displays, stock/return/damage rows and product icon rendering. The inspected business-text paths use `esc()`; product icon SVG uses a fixed allowlist. This is not a complete formal XSS audit.
- Security audit note updated in commit `7f4e71b5444aafbccf304dff513925152cc4b790`.
- CI #1666 / `50375343347`: automated application tests passed; isolated encrypted SQLite/WAL/wrong-key/backup suite passed; previous-version installer build was in progress at last poll. Continue through Windows installer, upgrade/reinstall/uninstall, first-run recovery, native SQLite, DPAPI and artifact gates.


## Release documentation reconciliation — 19 December 2026

- Updated `docs/RELEASE-STATUS-RECONCILIATION.md` to reflect production database encryption, schema v35, current main SHA `5cc743afb1964fdd3efe341bc2e280465e3f3816`, latest verifier code SHA and CI #1666. Documentation commit: `6eb6485abde53df4cf001ef315f560d863c865c7`.
- Current CI #1666 / `50375343347`: app tests and isolated encrypted SQLite/WAL/wrong-key/backup suite passed; previous-version installer passed; Windows installer build was still in progress at last poll.
- Do not mark this verifier revision fully verified until installer build, upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite, DPAPI and artifact steps complete.


## Verified Windows CI #1666 — licence parser correction (19 December 2026)

- Code commit `8cbe3160c773f02d8eef23a78582c09c05c32f76` fixes the duplicate-key scanner / JSON parser `try/catch` integration.
- Windows workflow run #1666 / `50375343347` completed with job `155412681879` conclusion `success`.
- All 37 listed job steps completed. Automated tests, isolated encrypted SQLite/WAL/wrong-key/backup suite, previous-version installer build, Windows installer build, upgrade/reinstall/uninstall smoke test, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage all passed.
- Lockfile review artifact upload passed. Installer upload was skipped as intended because repository visibility is public; no installer release artifact was published by this run.
- This verifies the current standalone verifier parser revision and Windows packaging gates on this SHA. It does not establish physical shop acceptance or production commercial activation.
- Next: deeper verifier security review and signed test-fixture workflow; prepare W01–W12 physical acceptance and resolve owner release prerequisites. `main` and Dashboard remain untouched.


## Licence expiry-boundary and parser regression checkpoint (19 December 2026)

- Deeper verifier review found expiry was checked with `now > expiresAtMs`, leaving the exact expiry millisecond valid. Changed to `now >= expiresAtMs` so a licence is invalid at its expiry instant.
- Added regression for exact-expiry rejection, nested duplicate object keys, and key-like text inside ordinary string values (which must not be treated as duplicate JSON keys).
- Production fix commit: `5280e653239d88308e4e9b400f25d5666cb46179`.
- Test commit: `086ba3b55f3c783bb168ec3e75e83c3d3b7c8b4d`.
- Windows CI #1667 / run `50376707799` targets the production fix; CI #1668 / run `50376734637` targets the tests. Both were still in progress at the latest poll. #1667 had reached automated tests; #1668 was still at checkout. No green claim for these changes yet.
- Next: poll both runs; inspect logs and fix any confirmed failure. Once green, update signed-fixture/verification plan and continue production licensing architecture only after owner policy is confirmed.


## Additional verifier key/clock hardening and CI retries (19 December 2026)

- Review identified that Node's `crypto.createPublicKey()` accepts private-key PEM input and derives its public key. To prevent accidental private signing-key configuration in the app, verifier now explicitly requires the `BEGIN PUBLIC KEY` PEM form and rejects private-key PEM before parsing.
- Verifier now rejects invalid injected clock values (non-safe integer or negative) rather than letting invalid time values weaken date comparisons.
- Production commit: `0f3d0b4e0a310516e09c3da39a6820728d31a6f8`; regression tests: `7cc8bf5e78dd812ee20706ed6ecd15c3eb12e089`.
- CI #1669 / run `50377212153` targets the production hardening; CI #1670 / run `50377232138` targets the tests. Both are in progress; no verification claim yet.
- CI #1668 / run `50376734637` initially failed only at checkout due to a transient GitHub network connection error (`Could not connect to server`). The failed checkout job was retried; new attempt/job is in progress.
- CI #1667 / run `50376707799` passed automated tests and encryption/backup checks but failed at previous-version installer build because the runner could not connect to GitHub (`ECONNREFUSED`). The failed job was retried; new attempt/job is in progress.
- Latest poll: #1668, #1669 and #1670 had reached automated tests; #1667 retry was at checkout. Continue polling exact runs and distinguish external runner/network failures from code/test failures.


## CI checkpoint — verifier hardening runs and network-only retry (19 December 2026)

- CI #1668 / run `50376734637`, retry job `155419114605`: **PASS**. All applicable Windows steps passed: automated tests, encrypted SQLite/WAL/wrong-key/backup, previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage. Installer upload was skipped because repository is public.
- CI #1670 / run `50377232138`, job `155419384908`: **PASS** with the same full applicable Windows checks; installer upload skipped by the public-repository gate.
- CI #1669 / run `50377212153`, job `155419316809`: automated tests and all Windows build/smoke/recovery/native/DPAPI checks passed; at last poll only lockfile review artifact upload was still running. Final job completion still needs confirmation.
- CI #1667 / run `50376707799`, retry job `155419834661`: tests passed (29/29 licence/encryption prototype tests), but previous-version installer build failed on `ECONNREFUSED 140.82.114.4:443` while electron-builder tried to reach GitHub. Logs confirm this is hosted-runner network connectivity, not a test or product-code failure. A further retry was started; poll its new job before treating this run as resolved.
- No code fix is indicated by the #1667 failure. Keep retrying only the failed network-dependent job; do not weaken or skip the installer validation gate.
- Next exact action: poll the new #1667 retry and final status of #1669. If #1667 fails again for network reasons, retain the evidence and avoid endless retries; #1668/#1670 already provide green full Windows coverage for the same verifier revisions. Then proceed with the signed test-fixture workflow and continue updating this roadmap/handoff.


## CI finalization — #1669 complete; #1667 network retry active (19 December 2026)

- CI #1669 / run `50377212153`, job `155419316809`: **PASS**. All 37 steps completed; all applicable tests, encrypted SQLite/WAL/wrong-key/backup checks, previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage and lockfile review artifact upload passed. Installer upload was skipped because repository is public.
- CI #1668 / run `50376734637` and #1670 / run `50377232138`: both **PASS** on their respective verifier/test revisions, with full applicable Windows gates green.
- CI #1667 retry job `155419834661` failed only because previous-version packaging could not reach GitHub (`ECONNREFUSED 140.82.114.4:443`); tests passed. A further retry job `155423514904` is now active. This is an external runner network issue, not a product-code failure.
- Security verifier revisions now have successful full Windows CI evidence from #1668/#1669/#1670. Continue only the pending network retry; do not alter code or weaken the packaging gate to address connectivity.
- Next engineering task: make the signed test-fixture execution explicit and auditable in CI/docs, then continue independent verifier review. Production activation, persistence/UI, host binding and seat enforcement remain unimplemented pending owner policy.


## Signed licence fixture round-trip added (19 December 2026)

- Added `tests/licence-fixture-roundtrip.test.cjs`: generates an Ed25519 keypair at test runtime, signs a sample licence, writes only the signed JSON and public verification key to a temporary directory, reads them back and verifies the imported licence through the production verifier. Temporary files are removed in `finally`; the private signing key is never written to disk or committed.
- Added a dedicated Windows CI step, `Verify signed offline licence fixture round-trip`, so the fixture check is visible as its own release-gate step in addition to the general test suite.
- Test commit: `3feb2f92cfea03620eb93c6e3c7b628781f25093`; workflow commit/current tip: `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9`.
- CI #1671 / run `50378540099` targets the test commit; CI #1672 / run `50378544713` targets the workflow commit. Both were in progress at the latest check; do not mark fixture CI verified until #1672 completes all applicable Windows steps.
- #1669 / run `50377212153` has now completed successfully, all 37 steps. #1668 and #1670 are also successful. #1667 retry job `155423514904` remains active; earlier failure was only GitHub network refusal during previous-version packaging.
- Next: poll #1671/#1672 and #1667 retry. If the fixture step fails, inspect its exact log and correct the test; if green, mark the signed fixture workflow DONE + CI. Production licence activation remains separate and blocked on owner policy choices.


## CI follow-up — signed fixture run blocked at checkout network (19 December 2026)

- CI #1672 / run `50378544713`, job `155424275113`, failed during `actions/checkout`: runner could not connect to `github.com:443` after repeated attempts. The dedicated signed-fixture step was skipped because checkout never completed; this is not a fixture test failure.
- Retried the failed checkout job; verify its new attempt before claiming #1672 green.
- CI #1671 / run `50378540099`, job `155424255815`, still in progress at last poll; checkout was pending/running. This run targets the fixture test commit.
- Older #1667 retry job `155423514904` reached previous-version installer build after passing tests and dependency audit; poll its final result. Earlier #1667 failure was GitHub network refusal.
- Do not weaken the Windows build gate or alter application code for a confirmed external GitHub outage. Next: poll #1671, #1672 retry and #1667 retry; once #1672 completes, mark fixture verification only if its named step and remaining Windows gates pass.


## Checkpoint — Windows CI validation and signed-fixture workflow retry (19 December 2026)

- CI #1671 / run `50378540099`, job `155424255815`, completed **success**. Automated tests, encrypted SQLite/WAL/wrong-key/backup checks, previous-version and current Windows installer builds, upgrade/reinstall/uninstall smoke tests, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and lockfile review artifact upload all passed.
- Installer upload was correctly skipped because the repository remains public. No installer artifact was published by #1671.
- CI #1667 / run `50376707799`, retry job `155423514904`, completed **success**. This resolves the earlier transient GitHub network failure; all Windows packaging and smoke-test gates passed.
- CI #1672 / run `50378544713` contains the dedicated `Verify signed offline licence fixture round-trip` workflow step. Its first attempt failed during checkout before any project step because the hosted runner could not connect to github.com:443. The retry was queued as job `155431525196`; the fixture step has **not yet been verified**.
- Keep Phase 9 signed-fixture workflow pending until the dedicated step on the updated workflow revision passes. Do not confuse #1671's full Windows pass with execution of the newly-added dedicated step.
- No production signing key, real customer licence, activation persistence/UI, host-binding enforcement or commercial seat enforcement has been added.
- Physical acceptance W01–W12 remains NOT TESTED; installer remains unsigned; repository remains public; old installer artifact cleanup and owner licence-policy decisions remain pending.
- Next: poll #1672 job `155431525196`; if checkout succeeds, require the fixture step and all applicable Windows gates to pass. If checkout fails only from GitHub network, retry without weakening gates. Then continue Phase 9 integration design only where no owner commercial-policy decision is required.


## Checkpoint — signed licence fixture test passed (19 December 2026)

- CI #1672 / run `50378544713`, retry job `155431525196`: checkout and automated tests passed; the dedicated `Verify signed offline licence fixture round-trip` step completed **success**.
- The signed fixture test exercises ephemeral Ed25519 key generation, signed licence serialization to a temporary directory, read-back verification through the production verifier, and confirmation that the private key is not persisted.
- At this checkpoint, the previous-version installer build was in progress. Current Windows installer, upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and DPAPI safeStorage checks were still pending. Do not mark the entire workflow green yet.
- Phase 9 signed-fixture test itself is now **DONE + targeted step PASS**; full Windows workflow verification remains pending.
- No production signing key or real licence was created. Production activation, persistence/UI, host binding enforcement and commercial seat enforcement remain unimplemented pending owner policy.
- Next: poll #1672 to completion. If all applicable Windows gates pass, update Phase 9 status and move to a safe integration-boundary design/review that does not assume unconfirmed commercial terms.


## Latest verified continuation — signed licence CI and integration boundary (19 December 2026)

- CI #1672 / run `50378544713`, retry job `155431525196`, completed **success**. All 22 job steps completed with no failures. Signed fixture round-trip, automated tests, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installers, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and Windows DPAPI safeStorage passed. Installer upload skipped by the public-repository safety gate.
- New integration-readiness document: `docs/LICENCE-INTEGRATION-READINESS.md`, commit `773eff1063b6a287b90ea0f562865edd7b6252ef`.
- Verified boundary: the verifier is not wired into `electron/main.cjs`, `electron/preload.cjs` or the LAN pairing route. The future seat check belongs inside `redeemPairingCode()`'s existing database transaction, immediately before device insertion; do not count seats outside the transaction.
- The verifier and signed fixture are DONE + CI; production activation/persistence/UI, host binding/rehost and seat/feature enforcement remain NOT IMPLEMENTED. Owner commercial policy is still unresolved.
- Latest code/workflow SHA remains `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9`; latest docs-only branch commit may be newer. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.
- Physical W01–W12 remain NOT TESTED; repository is public; installer is unsigned; old artifact cleanup and owner release actions remain pending.


## Release artifact and branch verification — 19 December 2026

- Rechecked GitHub repository metadata: visibility remains **PUBLIC**, default branch remains `main`; no visibility or branch-protection setting was changed.
- Current `main` SHA remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; work remains isolated to `desktop-foundation`.
- Actions artifact ID `17258302471` (old `Shekh-Stock-Windows-Installer` from run `50366801692`) is still present, size 132,625,829 bytes, with expiry `2027-01-01T19:08:22Z`. It has **not** been deleted. No artifact-delete action is available through the current GitHub connection; Owner must delete it manually or let it expire. Do not share its download URL.
- CI #1672 / run `50378544713` has only the lockfile review artifact (`shekh-stock-package-lock`); installer upload was skipped.
- Compare from workflow commit `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9` to current docs head showed 12 commits affecting only the four documentation files; no application code, workflow, Dashboard or `main` changes were introduced by this documentation batch.


## Verifier hardening checkpoint — sparse array canonicalization (19 December 2026)

- `canonicalize()` now rejects sparse arrays and arrays with extra enumerable properties instead of silently canonicalizing holes as empty slots.
- Code commit `744c9d2d2c8a71b9f4e707e767941a3b5b6d4180`; focused regression test commit `c4862201ab459f33be8d9347ee4551612e3136a2`.
- Windows CI #1673 / run `50382454462` and #1674 / run `50382474290` were in progress at the latest poll. Do not mark this hardening DONE + CI until the exact test SHA run completes all applicable Windows gates.
- This is verifier input-hardening only; no activation/persistence/UI, host binding, seat enforcement or commercial policy has been introduced.


## Checkpoint — activation storage/UI design and CI #1674 (19 December 2026)

- Added `docs/LICENCE-ACTIVATION-STORAGE-DESIGN.md` (commit `c45d9a85dba86612d3c4eba2cbea926795cf1da8`). It defines a host-local DPAPI-protected random installation identity, signed activation file verification, atomic replacement, Owner-only local IPC/UI, safe status states, replacement-PC rehost boundary, and no business-data lockout.
- This is DESIGN ONLY. No production code, database migration, key generation, activation enforcement, seat enforcement, or commercial terms were changed.
- CI #1674 / run `50382474290` on exact test SHA `c4862201ab459f33be8d9347ee4551612e3136a2` completed **success**. All 22 applicable Windows steps passed, including tests, signed fixture, encrypted SQLite/WAL/backup, installer build/upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and DPAPI safeStorage. Installer upload was skipped by the public-repository gate.
- CI #1673 / run `50382454462` on production hardening SHA `744c9d2d2c8a71b9f4e707e767941a3b5b6d4180` remains in progress at the latest poll; installer build is running. Do not mark the production change fully CI-verified until this run completes.
- Current branch head before the roadmap/handoff update: `c45d9a85dba86612d3c4eba2cbea926795cf1da8`. Main remains unchanged.
- Next: poll #1673; then perform the next design-approved, isolated host-local persistence/Owner UI implementation only after reviewing this design and its tests. Production enforcement still requires Owner decisions.


## Checkpoint — host-local activation store implementation (19 December 2026)

- Added isolated `electron/security/licence-activation-store.cjs` with DPAPI/safeStorage-protected 256-bit random installation identity, domain-separated HMAC host binding, bounded signed activation storage, read-back verification, safe status allowlist, corruption handling, duplicate-key rejection, and rollback if persisted verification fails.
- Added `tests/licence-activation-store.test.cjs` with 10 focused cases for stable identity, host binding, valid activation, tampered replacement, missing identity/rehost, unavailable DPAPI, corruption, not-installed state, rollback, and duplicate JSON keys.
- Latest clean test commit: `21259a79667cd68d916a191ef0812d0aaf8673a1`. The earlier interim test commits #1676–#1682 had test-fixture/syntax errors; the final test file was rewritten cleanly. Do not count those intermediate CI failures as the final module result.
- CI #1683 / run `50384424883` is the exact current verification for the clean test commit. At the latest poll, dependency security audit passed and automated tests were still running. Keep status IMPLEMENTED / CI PENDING until all Windows gates pass.
- The module is not wired into Electron main/preload/UI. No production public/private key, commercial policy, seat enforcement, feature gating, database migration or LAN exposure was added.
- Verifier hardening CI #1673 and #1674 both passed all 22 applicable Windows steps.
- Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; engineering branch remains `desktop-foundation`.



## Verified checkpoint — host-local activation store CI #1683 (19 December 2026)

- Final clean test suite commit: `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- CI #1683 / run `50384424883`, Windows job `155445578926`: **success**; all applicable Windows steps passed, including automated tests, signed fixture, encrypted SQLite/WAL/backup, installer build and upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and DPAPI safeStorage.
- Installer upload was skipped by the public-repository gate; no installer artifact was published.
- Isolated host-local activation store and its 10 focused tests: **DONE + CI**. Physical acceptance is not implied.
- No Electron main/preload/UI integration, production signing key, activation/seat/feature enforcement, database migration or LAN licence API was added. Owner commercial policy remains a blocker for production integration.
- Interim CI #1676–#1682 test-file failures were superseded by the clean rewrite and successful #1683 run.
- Main remains untouched. Preserve Dashboard design. Physical W01–W12, installer signing, repository privacy, and old artifact cleanup remain pending.
- **Next task:** obtain the Owner's licence policy decision, beginning with whether the core licence is perpetual or subscription. Then design the offline activation-request/export path and Owner-only IPC/UI; do not generate a production private key or enable enforcement before the policy and key custody are approved.



## Checkpoint — offline activation request capability (19 December 2026)

- Added createActivationRequest() to the isolated store in commit 5862173a0c736418fd7fae313d891631025eba61.
- Added two focused tests in commit 269f838d5261ba4a2eb09931fad548815728543b: stable opaque host binding/unique request IDs and invalid-clock rejection before identity creation.
- The request object contains only request version, product/schema IDs, random request ID, timestamp and opaque host binding; no customer PII, hardware serials, plaintext identity secret or private key.
- This is an isolated capability, not yet a user-facing export flow. No IPC/UI, save dialog, issuer integration, production key, activation/seat/feature enforcement or business DB changes.
- Status: IMPLEMENTED / CI PENDING until the exact Windows workflow for the code and tests completes.
- Next: add owner-mediated file export only after the Owner licensing policy is selected; in parallel, continue static IPC/LAN isolation review and existing data-safety regression audit. Keep main and Dashboard unchanged.



## Checkpoint — shop-client licensing isolation review (19 December 2026)

- Reviewed main-process trusted-frame IPC, LAN allowlist, shop-client authorizer, pairing authentication, and role/location checks in the inventory/commerce services.
- No confirmed licence exposure or shop-client authorization defect found in this focused static pass. The licence store remains isolated from Electron IPC and LAN commands.
- Added regression test commit 4df54c13165989dfd2cc90a08542c47ee32cb59b to keep licence status/request/import/reset/rehost commands out of the shop-client LAN allowlist.
- This is a focused static review, not formal penetration testing or physical two-PC acceptance. Exact Windows CI for the latest request/test changes is pending.
- Main and Dashboard unchanged; no production activation or enforcement.



## CI checkpoint — activation request and LAN isolation tests (19 December 2026)

- Activation request implementation: 5862173a0c736418fd7fae313d891631025eba61.
- Request regression tests: 269f838d5261ba4a2eb09931fad548815728543b; CI #1685 / run 50461172140 was at automated tests after dependency audit passed.
- LAN licensing-deny regression test: 4df54c13165989dfd2cc90a08542c47ee32cb59b; CI #1686 / run 50461261452 was at Node setup.
- #1686 is the exact latest verification and includes the request code plus both test changes. Keep status IMPLEMENTED / CI PENDING until it completes.


## Owner decision — dual Lifetime + Subscription offer (19 December 2026)

- Owner confirmed both models will be offered at separate prices; each customer chooses Lifetime or Subscription.
- Feature differentiation is intended: Lifetime keeps a useful perpetual core inventory workflow; Subscription may include premium modules/services, higher limits, advanced reports, ongoing updates and priority support. Exact matrix/prices are not yet approved.
- Licence claims can represent Lifetime with null expiry and Subscription with finite expiry; signed feature identifiers will represent entitlements. No production issuance/enforcement has been enabled.
- Business data safety is mandatory: subscription expiry/cancellation must never delete or block access to business data, backup, restore or export.
- Remaining Owner policy: exact tier/feature matrix and prices, shop-client seats/host seat, replacement-PC allowance, subscription grace/renewal and clock-rollback policy, module allocation and stable feature IDs.
- Next engineering work: finish CI #1686 for the activation request/LAN isolation batch; then prepare a policy-driven licence claim matrix and Owner-only activation request file export design without exposing licence data to shop clients. Keep main and Dashboard unchanged.

## Progress checkpoint — 19 December 2026: activation export integration audit

- Rechecked Windows CI #1685 and #1686; #1685 had all installer/Windows functional gates green with only workflow finalization steps running; #1686 installer build green and upgrade/reinstall/uninstall still running at checkpoint time. Do not label either run fully passed until the run itself completes.
- Reviewed the Electron main/preload/auth/LAN boundaries. Trusted main-frame IPC and Owner session checks are available; shop-client LAN commands are separately allowlisted.
- Found that the activation store is not yet initialized by Electron startup and the verifier has no approved production Ed25519 public-key configuration. Activation request export IPC/UI therefore remains blocked; test keys must not be promoted or used as production configuration.
- Next safe slice: decouple opaque host identity/request creation from verifier-dependent activation import, then add Owner-only main-process Save-dialog export, bounded atomic file writing, preload exposure limited to a completion result, LAN-denial regression coverage, and Windows CI.
- No business data, database schema, Dashboard, or `main` branch changes in this checkpoint.
## CI result update — 19 December 2026

- CI #1685 run `50461172140` (tested commit `269f838d5261ba4a2eb09931fad548815728543b`) completed successfully.
- CI #1686 run `50461261452` (tested commit `4df54c13165989dfd2cc90a08542c47ee32cb59b`) completed successfully and contains the latest activation-request/LAN-isolation regression coverage.
- All Windows build and smoke-test gates passed, including current/previous installer builds, upgrade/reinstall/uninstall, Owner recovery, Electron SQLite and DPAPI safeStorage. Installer artifact upload was skipped by the public-repository safeguard.
- Current documentation branch head after these records: `83a989ada36ed951670b9b35786a9ca3486055cb`; `main` remains unchanged.
- Activation export integration is still pending and blocked on approved production public-key configuration; do not confuse successful prototype CI with production licensing readiness.
## Implementation checkpoint — request-store decoupling (19 December 2026)

- `aa33e4fbe98c486b442d520be13e7e723141b206`: separated the offline activation-request use case from verifier-dependent activation import/status. Request-only factory requires async safeStorage and an identity path, not a production public key or activation file. Its public API is request creation only.
- `e7d7288c7ad26bdc19b4de5dd533cb391846437a`: regression tests cover verifier-free request generation and refusal to replace corrupt identity data.
- CI #1688 / run `50462298729` was running when recorded. CI verification is pending.
- Still pending: Owner-only Electron export flow, file Save dialog and atomic output, strict IPC response minimization, LAN denial, tests and Windows CI. Production key approval/custody and all enforcement remain unapproved.
- No UI, Dashboard, DB schema, business data, or `main` branch modifications in this slice.
## Owner request export service checkpoint — 19 December 2026

- Completed isolated request-only store, independent of production verifier key: `aa33e4fbe98c486b442d520be13e7e723141b206`.
- Completed isolated Owner-gated JSON export service: `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425`. It validates exact request fields, opens Save dialog only after Owner auth, does not create identity on cancel, refuses overwrite/symlinks/non-regular destinations, writes atomically and verifies read-back; renderer-safe result omits request contents.
- Added tests for request store and export service; latest test commit: `3457159fb683e3b34bb4f4818951b06931fd9439`.
- CI #1688 (run `50462298729`) and #1692 (run `50462437609`) were still running when recorded; #1692 includes export service tests. Await completion.
- Next: connect one host-only trusted IPC + preload method, add explicit LAN denial regression and static IPC-surface coverage, then Windows CI. UI comes only after IPC contract is tested.
- No database, Dashboard, main branch, production key or enforcement changes.
## Electron integration checkpoint — 19 December 2026

**Completed implementation commits (all on `desktop-foundation`):**
- `aa33e4fbe98c486b442d520be13e7e723141b206` — verifier-independent request-only store.
- `e7d7288c7ad26bdc19b4de5dd533cb391846437a` — request-only store tests.
- `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425` — Owner-gated export service.
- `3c71787ada1543b2a1cc9687dd6760d68996ae93` — export service tests.
- `e84255dcfa3114d73a95fe380fcc81aa1458ee14` and `3457159fb683e3b34bb4f4818951b06931fd9439` — timestamp range validation and test.
- `fd4f296dc1d1d1181c4ab73f4f029e5480a675ed` and `163178b3e3b874216d8528afc3c8c028fe83be76` — destination preflight before identity creation and regression test.
- `43cd3a178c639c3d316f9c9347e040e96711939a` — host-only trusted IPC handler.
- `7afb08d79dd88b4df2fe1e4a1e2dcdcf4ff4e04c` — narrow preload method.
- `9f54421776e5d81325550ed2e77e290cc28da938` — IPC-surface test count update.
- `d47018897354cf11d7d4ce50c0148d65397fdf2d` — explicit LAN denial regression.

**Integration contract now in source:** request store is created only in the central host process after Owner auth/database startup; Save dialog and strict request validation are in the export service; IPC uses the trusted-frame wrapper; shop-client mode rejects the channel because it is not in the LAN allowlist; preload returns only cancel/filePath result, never the host binding. No renderer UI has been added yet.

**CI history:** overlapping push workflows #1687–#1698 were triggered by the individual code/test commits. Latest run #1698 (`50462579489`) targets the combined integration/test commit `163178b3e3b874216d8528afc3c8c028fe83be76`; it was still in progress at this checkpoint. Runs #1688 (`50462298729`) and #1689–#1697 also remained in progress when last polled. Do not label this integration CI-verified until #1698 finishes successfully. To avoid repeated builds, batch future code/test changes into one commit before waiting for CI.

**Current branch HEAD when recorded:** `163178b3e3b874216d8528afc3c8c028fe83be76`. **main:** `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
## Test correction and latest verification — 19 December 2026

- CI #1690 / run `50462396459` failed at `npm test` with one test-only error: `tests/licence-request-export.test.cjs` referenced fixture variable `f` inside the options passed to initialize `f` (temporal-dead-zone ReferenceError). The other 381 of 382 tests passed. No production-code failure was reported by that run.
- Fixed the test by creating the fixture first, then constructing the service using its output directory: commit `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`.
- CI #1699 / run `50462710448` targets the corrected latest commit and was queued/in progress when last checked. CI #1698 / run `50462579489` tests the prior combined integration commit and is expected to contain the same pre-fix test issue; do not count it as final verification.
- Latest branch HEAD: `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Next handoff: poll CI #1699; if tests pass, allow all Windows installer/DPAPI/SQLite gates to finish. Then add an Owner Settings UI entry for the already-wired preload method only after CI is green. Do not add production licence verification/enforcement or seat limits.

## Owner activation-request UI checkpoint — 19 December 2026

- CI #1699 / run `50462710448`, attempt 2: dependency advisory review, automated test suite, signed offline licence fixture, and isolated encryption dependency installation completed successfully. Encrypted SQLite/WAL/wrong-key/backup gate was still running at the time this UI batch was prepared; installer, upgrade, Owner recovery, Electron native SQLite, and Windows DPAPI gates remain pending. Do not mark the full Windows validation green until every applicable gate completes.
- Attempt 1 had a Windows native process crash in the test step (exit `3221225477`); attempt 2 completed the automated test step successfully. Treat the first attempt as an intermittent native test-process crash, not as a proven code defect or a resolved root-cause analysis.
- Added an Owner-only Settings control to export the offline activation request using the already reviewed preload API. The UI reports only cancellation or the confirmed saved file path; it never reads or displays the opaque host binding. Export remains host-only and the channel remains excluded from LAN forwarding.
- Added static UI regression coverage to the existing pairing/security UI test file. Existing IPC count remains unchanged because the preload channel was already registered in the earlier integration batch.
- No production signing key, activation enforcement, subscription expiry enforcement, seat enforcement, database schema/data, Dashboard layout, or `main` branch changes.
- Commercial decisions still open: Lifetime major-upgrade entitlement, exact tier feature matrix/prices, shop/device seat rules, rehost allowance, offline subscription grace/clock rollback, and production signing-key custody.
- Next: verify this batch in CI, finish all Windows installer/SQLite/DPAPI/recovery gates, then refresh all three project records with the resulting commit and exact CI status.


## Verified checkpoint — Owner offline activation request UI and Windows CI #1701 (19 December 2026)

- Owner-only Database Security panel now exposes **Export Activation Request** through the trusted preload API. Renderer handles only cancel/saved-path outcomes; it never reads or displays the opaque host binding.
- The request export remains central-host-only, Owner-authenticated, bounded, and excluded from the shop-client LAN command allowlist. Save cancellation and invalid destinations do not create an installation identity.
- UI regression test initially had an assertion mismatch: it expected a positive filePath type-check while production code correctly uses a fail-closed negative guard. Only the test assertion was corrected in `db472b9a39d7edfe025dbee35896a088b06a0336`; no production behavior was changed by that correction.
- Windows workflow **#1701 / run `50464043997`**, exact head `db472b9a39d7edfe025dbee35896a088b06a0336`: **SUCCESS**. Automated tests, signed offline fixture, isolated encryption dependency, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage all passed.
- Installer upload was skipped by the public-repository safeguard. CI built and smoke-tested the installer; no installer was published.
- Browser smoke workflow #400 / run `50463655380` on the preceding UI commit `526394597d5ac3634e47ad2d7797666e81ebfd56` also passed, including the Chromium page checks. The subsequent commit only corrected a static test assertion.
- Current verified branch: `desktop-foundation` at `db472b9a39d7edfe025dbee35896a088b06a0336`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- No production signing key, production activation/seat/feature enforcement, subscription expiry enforcement, database schema/data change, or Dashboard redesign was introduced. Lifetime/Subscription matrix and pricing, seats, rehost, grace/clock policy, Lifetime upgrade policy, and signing-key custody remain open Owner decisions.
- Next: continue policy-neutral security/acceptance work and complete the remaining physical multi-PC/recovery and release-readiness checks. Do not enable production enforcement or generate the production signing key until policy and key custody are approved.


## Multi-PC physical acceptance checkpoint — 19 December 2026

- Added a concrete W01–W12 two-Windows-PC acceptance protocol to docs/LICENCE-INTEGRATION-READINESS.md, including TLS identity persistence, Owner pairing, invalid/duplicate codes, staff/shop isolation, location tampering, replay, revocation, network recovery, and isolated backup/restore.
- Existing automated coverage reviewed: tests/device-pairing.test.cjs, tests/lan-client-end-to-end.test.cjs, tests/lan-https-transport.test.cjs, tests/lan-rate-limit.test.cjs, and tests/lan-request-replay.test.cjs. These do not count as real hardware acceptance.
- Physical W01–W12 are explicitly **NOT RUN**; require two actual Windows PCs on the same trusted private LAN. Use disposable test data and never restore over the live database.
- Next: run and record each physical case when both PCs are available; fix any reproducible defect before release sign-off. Preserve Owner backup/restore access and keep main unchanged.


## Shop-client scope audit checkpoint — 19 December 2026

- Reviewed LAN allowlist and host registrations against service authorization for shop locations, inventory, batches, dashboard, sales, transfers, staff roles, and device pairing.
- No confirmed cross-shop inventory disclosure or authorization bypass found in the reviewed code paths. Inventory overview is shop-scoped for staff and hides cost valuation; product reads omit purchase cost; transfers enforce Owner approval plus sender/receiver role checks.
- Active location names/types are intentionally visible to staff for stock-request routing; GSTIN and stock valuations are not included in staff location listing.
- Existing security-inventory, transfer-workflow, shop-client-authorizer, LAN end-to-end and command-policy tests cover these boundaries. Physical W01–W12 still NOT RUN and require two Windows PCs.
- No source/database changes in this documentation-only checkpoint; main branch remains untouched.

## 2026-12-19 checkpoint — pairing shop-state race closure

- Reviewed LAN HTTPS request handling, pairing redemption, paired-device credential persistence, replay protection, TLS identity, and rate-limit behavior.
- Closed a narrow pairing race: the assigned shop's active/shop status is now re-checked inside the same database transaction that consumes the one-time pairing code and inserts the paired device. This prevents a shop deactivated between the initial lookup and redemption transaction from receiving a new paired device.
- Added a regression test that deactivates the shop immediately before the redemption transaction begins and verifies that redemption fails, no device is inserted, and the pairing code remains unconsumed.
- Code/test commit: `80599925e35125bdf22089498af8e9de8de8b270` (`fix: recheck shop activation during device pairing`).
- Windows CI run #1702 (`50465383660`) was triggered for this commit and is pending at this checkpoint; do not treat the change as CI-verified until it completes.
- Existing caveats remain: W01–W12 two-PC LAN acceptance has not been physically run; this is a focused source/test audit, not a full penetration test. A command already authorized and in flight may finish around the time its device is revoked; revocation blocks subsequent authentications.

## 2026-12-19 checkpoint — device revocation/authentication race closure

- Further review found a narrow time-of-check/time-of-use gap in paired-device authentication: the credential row was checked for revocation, then a conditional last-seen update ran, but its affected-row count was ignored.
- Authentication now fails closed unless the conditional update confirms exactly one still-unrevoked device row. If revocation wins between the lookup and update, the stale device identity is not returned to LAN authorization.
- Added a regression test injecting revocation between lookup and the conditional update; it verifies authentication rejects.
- Code/test commit: `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb` (`fix: fail closed when device revocation wins authentication race`).
- Windows CI for the preceding pairing shop-state fix (#1702, run `50465383660`) was still running at this checkpoint. The new commit requires its own CI verification; no pass is claimed yet.
- Installer build in run #1702 had completed, but the installer upload step is deliberately disabled for the public repository. No downloadable installer artifact is available from that run. Keep release binaries out of public artifacts; arrange a private delivery route before sharing an installer.
- Physical W01–W12 two-PC LAN acceptance remains NOT RUN.

## 2026-12-19 checkpoint — Windows CI #1702 completed

- Windows workflow run #1702 (`50465383660`), for pairing shop-state race commit `80599925e35125bdf22089498af8e9de8de8b270`, completed successfully.
- Passed: dependency advisory gate, automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup tests, previous-version installer build, Windows installer build, upgrade/reinstall/uninstall smoke, first-run/Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage.
- Installer upload was skipped by the workflow's explicit guard because repository visibility is Public. No installer binary artifact exists from this run; only the package-lock review artifact was uploaded. Do not claim an installer download is available.
- Newer run #1703 is validating device revocation/authentication race commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`; automated tests were still running at this checkpoint.
- Repository metadata currently reports `visibility=public`; this session did not change repository visibility. GitHub metadata alone does not establish who selected Public when the repository was created.
- Safe installer delivery remains open. Do not upload a Windows installer to a public artifact/release location without an explicit security decision. Owner can build locally from source if needed; no claim of binary delivery is made.


## 2026-12-19 checkpoint — restore public Windows installer artifact delivery

- Historical verification: Windows workflow #1578 / run `50309683473` on commit `af6af42544a53bf9ba66a970d4a24437309f4271` successfully uploaded the `Shekh-Stock-Windows-Installer` artifact (artifact ID `17232463753`, 132,624,861 bytes). The repository was Public at the time. This confirms the earlier delivery method was a GitHub Actions artifact, not a private release route.
- The later `if: github.repository_visibility == 'private'` guard was an explicit workflow safeguard, not a GitHub technical limitation. It caused the installer upload step to be skipped on Public runs.
- Restored the previous user-facing delivery behavior: the Windows workflow now uploads the tested installer artifact on both Public and Private repository runs, with 14-day retention. The artifact is publicly downloadable when the repository is Public; this is intentional for the requested test-build delivery and must not be described as private.
- Packaging uses the explicit Electron Builder file allowlist. The installer is a test build of the public application source; it must not contain customer databases, private signing keys, or production secrets. No production licence signing key has been generated or added to the repository.
- This change does not alter repository visibility, production licence enforcement, commercial entitlement policy, database data, Dashboard design, or the `main` branch. It restores installer artifact delivery only; it does not create a signed production release.
- CI #1703 / run `50465969906` has passed automated tests, signed fixture, encryption prototype, SQLite/WAL/backup tests, previous-version installer build, and current installer build. Upgrade/reinstall/uninstall and remaining Windows recovery/native/DPAPI gates were still running when this checkpoint was prepared. The new workflow commit will trigger a fresh run with installer upload enabled; do not mark delivery complete until that run finishes and its artifact is confirmed.


## CI completion update — device revocation race and installer-delivery workflow (19 December 2026)

- Windows CI #1703 / run `50465969906`, exact application commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`: **SUCCESS**. The device revocation/authentication race fix passed the full Windows workflow, including automated tests, signed offline fixture, encrypted SQLite/WAL/backup, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- The current #1703 installer upload step was still guarded by the old Private-only condition, so that run did not produce a Windows installer artifact. It did produce the package-lock review artifact only.
- Workflow delivery change commit: `bd84c9bad679487e1bb620dbf3a380dae7083f88`. The Private-only condition has been removed; future Windows runs upload `Shekh-Stock-Windows-Installer` with the existing 14-day retention, including on this Public repository. Public visibility means the artifact is publicly downloadable; no confidentiality is implied.
- Fresh Windows CI #1704 / run `50466520566` is running against the workflow change and will verify the restored artifact upload. Do not mark delivery complete until #1704 succeeds and the installer artifact is present.
- `desktop-foundation` includes the workflow change; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.


## 2026-12-19 checkpoint — shop-client pending-request concurrency fix

- Focused LAN/client review found a real read-modify-write race in `electron/host/shop-client-bootstrap.cjs`: two simultaneous business requests could both read the same pending-request list and then overwrite one another's encrypted file update. If the lost record belonged to a sale whose host response was lost, a later retry could receive a fresh request ID, weakening duplicate-sale protection.
- Fix commit: `dc41fcdb08bda99043ff1703fabe96970e4a1f24`. Pending request creation, completion, pairing cleanup and reset now use a serialized in-process queue, so each read/modify/write sees the previous completed update.
- Regression coverage: `13be001cfdaea7d89026085a34d06e4166aa5468` adds concurrent sale/return request coverage and verifies all three encrypted receipts remain present, then checks that completing one preserves the other two. Test source was corrected and independently committed after the implementation commit; CI #1706 / run `50466849862` is the run for the corrected regression test and is pending.
- Earlier implementation-only CI #1705 / run `50466815886` was triggered before the test-source correction; do not treat it as the authoritative final test result. CI #1704 / run `50466520566` is separately verifying public installer artifact delivery.
- This is a focused concurrency fix, not proof of full LAN penetration testing. Physical two-PC acceptance W01–W12 remains NOT RUN.
- Current `desktop-foundation` includes this code/test fix. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and has not been changed.


## 2026-12-19 checkpoint — LAN TLS startup race

- Fixed a concurrency race where simultaneous Owner LAN-start requests could create two TLS identities and persist a different certificate from the one used by the first server instance.
- `getOrCreate()` now shares one in-flight identity initialization; added a regression test for concurrent callers and persisted fingerprint consistency.
- Code commit: `2ad1dc706d7976b464eecf1c00206135ee93d651`; test commit: `3caee703223e7344a266bfaeb396eec9a539959a`.
- CI is pending. Physical two-PC LAN acceptance W01–W12 remains NOT RUN. No production licence enforcement or main-branch changes.


## 2026-12-19 checkpoint — LAN TLS race CI and installer verified

- LAN TLS initialization concurrency fix and regression test passed Windows CI #1707 (`50467632884`) and #1708 (`50467636158`). Both full Windows workflows succeeded, including automated tests, encrypted SQLite/WAL/backup, installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and Windows DPAPI.
- Latest installer artifact: `Shekh-Stock-Windows-Installer` ID `17301668879`, 132,631,388 bytes; expires 2 January 2027. ZIP SHA-256 `11ebee32f99fde8bb14beac4b102aea13130086862c741844dfb495e8ef978ed`; extracted EXE SHA-256 `3cc6050d520d6468bdbec58c4668b1de446bb53c92a9219df34976f8fcb078a8`.
- Artifact is public due repository visibility. This is a test installer, not a production-signed release. Physical W01–W12 remain NOT RUN.

## 2026-12-19 checkpoint — CI #1710 full Windows verification and installer

- Corrected the pending-request write-failure regression fixture: the atomic writer uses a randomized sibling temporary filename, so the injected failure now targets the temporary path rather than the final destination. No production code change was needed for that test-fixture correction.
- Windows CI #1710 / run `50470137168`, code/test head `cc6d4195cc69c9d3d985816f8f4d8f44c8ca842a`: **SUCCESS**. Automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup tests, previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, lockfile review upload and installer upload all passed.
- Installer artifact `Shekh-Stock-Windows-Installer`, ID `17303255680`, size 132,631,411 bytes, expires 2 January 2027. Downloaded ZIP SHA-256: `0438b464ee08fa78ee16d0932a9ee44be9989663c54868f31af0b48afe348b5f`. Extracted `Shekh Stock Setup 1.0.0.exe`: 132,624,745 bytes; SHA-256 `4cdada0340a7ca0aa28458e25494bfbc5d821a86390d8e3b3465fe4fcbeecd42`; MZ/PE signatures verified.
- This is an unsigned test installer, not a production release. Repository is Public, so the artifact is publicly downloadable. No customer data or production signing key is included.
- Focused source review of automatic backup, restore, pending shop-client request persistence, TLS identity and pinned client transport found no confirmed new defect in this pass. Existing safeguards include verified encrypted snapshots, safe directory checks, symlink refusal, failed-write cleanup, restore rollback and host-fingerprint verification before sending device credentials. This is not a full penetration test or physical drive-failure acceptance.
- Physical second-HDD backup/restore and two-PC LAN acceptance W01–W12 remain **PHYSICAL TEST PENDING**. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.

## Historical resume point — superseded by the live checkpoint above

Use the current **Next task — exact resume point** near the top of this file. The following dated entries are append-only history; do not resume from them when a newer checkpoint exists.


## Owner recovery guide checkpoint — 19 December 2026

- Added `docs/OWNER-BACKUP-RECOVERY.md` covering Owner-only automatic backup setup to a second drive, manual verified backup, database restore, replacement-PC precautions and physical acceptance steps.
- Guide distinguishes software workflow from physical acceptance: second-HDD failure/reconnect and W11 restore tests have not been run. Do not treat the guide as proof of successful hardware recovery.

## 2026-12-19 checkpoint — LAN command body cap, CI #1711 and shop-isolation review

- Added a regression test for an oversized chunked `/v1/command` body with no Content-Length. The HTTPS host returns 413 and does not call the command adapter.
- Windows CI #1711 / run `50471008622`, source head `be1d06840e3ac68b7cdbf4be9264a47d148dd4a5`: **SUCCESS**. Automated tests, encrypted database/backup checks, Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, DPAPI safeStorage and artifact upload all passed.
- Latest installer artifact ID `17303266958`, size 132,631,357 bytes, expires 2 January 2027. ZIP SHA-256 `780fc707e1f99890130c45c5918480c14ecd6f53f45a938e3c221c55b92308f9`. Extracted `Shekh Stock Setup 1.0.0.exe` size 132,624,743 bytes; SHA-256 `935078b9e26f8ad522ecd789d2a9eb342ca4408b6c9ff10e7f0c8302f73a135c`; MZ/PE signatures verified. This remains an unsigned test build; artifact is public because repository visibility is Public.
- Reviewed LAN allowlist, shop-client authorizer, commerce queries, sales/returns/damage, inventory overview, and transfer lifecycle. Staff inventory and sales/history/dashboard queries are scoped to the assigned shop; purchase-cost fields are withheld from staff; sale/return/damage writes enforce shop assignment; transfer requests to a shop require Owner approval, dispatch is limited to the sending shop/Owner, and receipt to the receiving shop/Owner. `locations:list` intentionally exposes active location names/types for transfer requests, not GSTINs or other-shop stock. No confirmed new defect found in this bounded source/test review.
- Existing regression coverage includes shop isolation, staff reassignment/session revocation, cross-shop return denial, owner-only stock adjustment and replacement receipt, and transfer approval/dispatch/receipt gates. This is not a full penetration test. Physical two-PC W01–W12 and second-HDD recovery remain pending.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged; Dashboard design unchanged.

## 2026-12-19 checkpoint — restore-journal bound verified; backup-folder hardening in CI

- Windows CI #1712 / run `50472059510`, implementation commit `52d88f47f67cddb9abd4edb63e644c655781308f`: **SUCCESS**.
- Windows CI #1713 / run `50472072027`, regression-test commit `7f6389afef491b859d22cfe203860a810b3c9cdb`: **SUCCESS**. The 16 KB restore-journal bound and regression test passed the full Windows workflow, including encrypted SQLite/WAL/backup, installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite, DPAPI safeStorage and installer upload.
- CI #1713 installer artifact ID `17303219534`, 132,631,574 bytes, expiry 2 January 2027; artifact is a test build and is publicly downloadable because the repository is Public. It predates the subsequent backup-folder cleanup hardening and is not the latest source build.
- Follow-up backup hardening: commit `d9e37ae9e1b3b384f6664067c01690a07acc92b4` limits orphan-temp cleanup to the currently selected backup directory; commit `fc9f31a3588418f1267a0682e0e00cbf7f6df67c` makes legacy plaintext quarantine reject symlinked/non-directory backup paths. Regression tests are in `65e6c3ab91e3ba928914fcce563113d81394ff48` and `a09efc926770e80f36fc993a98ff7740dff76a7a`.
- CI #1714–#1717 are running for these backup changes. At this checkpoint, #1717 has passed automated tests and is building the Windows installer; upgrade/recovery/DPAPI/artifact-upload gates are still pending. Do not call this latest backup hardening fully verified until #1717 completes successfully.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; physical second-HDD and W01–W12 tests remain pending.


## 2026-12-19 checkpoint — transfer movement/audit assertions added

- Reviewed accessory FIFO and mobile IMEI dispatch/partial-receipt source paths in `electron/inventory/service.cjs`.
- Added transfer workflow assertions for movement direction/quantity, dispatch and receipt audit records, and per-IMEI transfer item states. Test commit: `17a1ec21f294d9f26ee7246033abac56c3292c85`.
- The test file is confirmed present on `desktop-foundation`; no GitHub Actions run/status was returned for this commit. Do not mark the assertions verified until a full Windows CI run passes.
- No production code changed. Current software reconciliation remains open; next cover purchase/return and stock-out/adjustment movement records.


## 2026-12-19 checkpoint — end-to-end movement ledger coverage expanded

- Expanded the full accessory lifecycle regression to compare signed movement totals with per-location inventory balances and batch layers after purchase, transfer, sale, good return, damage, replacement, adjustment, stock-out and supplier return.
- Added exact movement-reference and audit-record assertions for each workflow. Supporting test commits: `17a1ec21f294d9f26ee7246033abac56c3292c85`, `32fe233cd88db5b4da02f1e5fce93814b842f711`, `bda4183ee58349b9cae49177a5bdb5c6ecb02a02`, `2eef625e140d620e50c27b0689161b4fc2fd7394`.
- No CI run/status is available for the latest test commit. Do not mark these tests verified until Windows CI passes. No production code or approved accounting behavior changed.
- Next: run/obtain full Windows verification, then close any concrete failure; continue the remaining mobile IMEI and cross-location ledger cases.


## 2026-12-19 checkpoint — mobile IMEI movement coverage added

- Added checks for mobile stock-out movement/audit, good return → same-IMEI resale movements, and damaged-return versus replacement movement behavior.
- Test commit: `246c49dc449de843d19aac3d784629e712b9d2dc`. No CI run/status is available for this commit; keep the new assertions pending until Windows CI passes.
- Combined with the accessory lifecycle test, software movement coverage now spans purchase, purchase return, sale, good/damaged customer return, damage, replacement, stock-out, stock adjustment and transfer partial receipt. Continue mobile transfer/source-batch edge checks after CI.


## 2026-12-19 checkpoint — mobile supplier-return ledger coverage

- Mobile lifecycle test now reconciles purchase → sale → good customer return → supplier return using the same original IMEI, including movement references, batch/location quantities and audit records.
- Test commit `0440f29b276b85f34a89cfea877348b3bbcca453`; Windows CI #1737 / run `50491188622` was in progress at the checkpoint. Wait for full workflow success before marking it verified.


## 2026-12-19 checkpoint — schema v36 exact FIFO cost preservation

- Added exact extended sale cost and per-layer FIFO snapshots, plus exact customer-return cost allocation. Good returns restore the original cost layers; damaged returns use exact allocated cost. Historical rows remain on an explicit NULL fallback and are not rewritten.
- Profit summary, dashboard daily profit and operational history now consume exact cost totals rather than re-multiplying rounded average unit cost.
- Migration `036_exact_sale_cost_layers.sql`; app code commit `c962141e4191e37a8c34077adc0dfb7048362267`; regression/migration fixes `41410eaa03be3817bbd4c9de80edc49a81a06d39` and `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`.
- CI #1736/#1737 passed. CI #1738/#1739 found and exposed stale v35 fixture expectations; fixed. CI #1740 is in progress, so the schema v36 release checkpoint remains PENDING until full Windows CI passes.
- `main` remains unchanged. Physical W01–W12, production licence policy/key custody, legitimate Authenticode signing and owner hardware acceptance remain separate external blockers.


## 2026-12-19 verification closeout — CI #1740

- CI #1740 / run `50492998872` SUCCESS on `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`.
- 401/401 application tests and 29/29 encrypted migration prototype tests passed. All 22 workflow steps succeeded, including signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current Windows installer builds, upgrade/reinstall/uninstall, Owner first-run recovery, Electron native SQLite, Windows DPAPI and artifact upload.
- Schema v36 exact FIFO cost/return allocation and software movement-to-ledger reconciliation are CI-VERIFIED. This does not replace physical owner acceptance W01–W12 or production code signing/licence-key decisions.
- `main` remains unchanged; working branch remains `desktop-foundation`. No installer has been sent to the user.


## 2026-12-20 checkpoint — mobile IMEI scan-to-invoice saved-price fix verified

- Fixed SQLite desktop sale pricing so a selected/scanned mobile IMEI uses that device's saved selling price, not just the product master price. The change applies on mobile product load, manual IMEI selection and IMEI barcode scan.
- Added a regression where product master and device-level prices intentionally differ; verifies IMEI, auto-add to cart, quantity one and exact saved device price.
- App commit `50acae0f0d023751742dacc3349ae3856bd6942f`; regression commit `6c1c1a4ca44f8c10343111e7a98ae7c79687c1c7`.
- Browser Smoke #407 / run `50609259212` SUCCESS (all 10 steps); Windows CI #1762 / run `50609253371` SUCCESS (all 21 steps). Windows workflow included dependency security review, 407 application tests baseline, signed fixture, encrypted SQLite/WAL/backup, installer upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI safeStorage.
- `main` remains unchanged. Physical barcode hardware and all W01–W12 Owner acceptance remain pending; do not infer physical pass from CI.

### Exact next software-only task

Continue the current release audit with sale/invoice/GST/profit edge cases, then FIFO/batch/stock movement lifecycle, Dashboard range/location scope, and remaining staff/Owner/LAN boundaries. Only fix confirmed defects; add focused regression coverage; run full Windows CI. Keep physical acceptance deferred until Owner supplies PC(s), second HDD, LAN, scanner and printer.


## 2026-12-21 checkpoint — schema v37 and Windows installer build #1771 SUCCESS

- GST invoice HSN snapshot work is included in schema v37; saved invoice HSN remains stable if product master HSN changes. GST line/state display and mixed inclusive/exclusive tax, discount and rounding regressions are covered. Browser Smoke #409 passed.
- Latest branch head `44dca1be55990127ab0453f9989b02c63f7bab48` on `desktop-foundation`; workflow-only commit enables public artifact upload with Owner approval. `main` remains unchanged.
- Windows CI #1771 / run `50751325334` SUCCESS; every workflow step passed, including automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current installer, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage. Lockfile and installer artifacts uploaded.
- Latest installer artifact ID `17416993254`, `Shekh-Stock-Windows-Installer`, includes `Shekh Stock Setup 1.0.0.exe`; ZIP downloaded and its contents verified. Artifact expiry: 4 January 2027. It is a public, unsigned test installer; not a commercially signed release.
- **Current next work:** software-only release audit/documentation reconciliation may continue. Physical W01–W12 remain Owner-deferred and must not be marked passed from CI. Hardware checks (scanner/printer, second HDD restore, two-PC LAN) require Owner's equipment and actions. Authenticode signing and production licence policy/key custody remain commercial release blockers.
- Keep Dashboard design unchanged, do not touch `main`, and do not enable production licence enforcement without Owner decisions.

## 21 December 2026 — release-security preparation checkpoint

- Read-only release-security audit confirmed the repository is PUBLIC and desktop-foundation branch protection is disabled. main remains unchanged at 5cc743afb1964fdd3efe341bc2e280465e3f3816.
- Safe source-hygiene improvement completed on desktop-foundation: root .gitignore now excludes local .env files, private signing-key/certificate formats, Java keystores and secret folders, while allowing .env.example. Commit 3cd59839dc9992d44a1698a573bd58b86d607cc0. This prevents future accidental commits; it is not a historical secret purge.
- No secret/key filename was found in the recursive tree at the audited pre-change HEAD. This was not a complete content/history secret scan.
- Windows CI #1789 remains the verified application baseline; no app/runtime/package behavior changed. Physical W01–W12 remain Owner-deferred.
- Next security work: redesign dependency lockfile automation so Actions can use read-only contents permission; validate the workflow on desktop-foundation before considering branch protection. The current GitHub integration is read-only for repository administration, so visibility/protection/collaborator/secrets settings cannot be applied from this session. Keep them marked pending.
- Preserve main, approved Dashboard theme, business data, unsigned-test-build boundary and all licensing/key-custody restrictions.


## Security checkpoint — Windows CI permissions (2026-12-22)
- Completed on `desktop-foundation`: workflow commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf` changes Actions contents permission to read-only and replaces self-mutating dependency updates with deterministic `npm ci --ignore-scripts --no-fund`.
- Dependency updates now require reviewed source/lockfile commits; build jobs no longer push to the branch.
- Verification is in progress: Windows CI run #1790 (`50875360666`) was automatically triggered for this commit. Initial setup and impact preview passed; exact dependency installation is running. Close this checkpoint only after all steps pass.


### Completed security milestone — Windows CI least privilege (2026-12-22)
- PASS: run #1790, 22/22 steps, commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf`.
- Deterministic lockfile install, read-only Actions contents permission, security audit, automated tests, encrypted storage, Windows installer lifecycle, first-run recovery and DPAPI checks all passed.
- CI result: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50875360666


### Dependency maintenance checkpoint (2026-12-22)
- Added weekly Dependabot update PRs for npm packages and GitHub Actions, targeting only `desktop-foundation` (`.github/dependabot.yml`).
- Windows CI now accepts Dependabot PRs to this branch only when actor is `dependabot[bot]`; builds retain read-only contents permission. Trigger change is under Windows CI run #1791; validation pending.
- Remaining Owner-only repository safeguard: enable branch protection/ruleset for `desktop-foundation` with required successful Windows CI checks. Current integration cannot change repository administration. Do not modify `main`.

## Owner-approved commercial policy checkpoint — 2026-12-22

- Public repository retained for testing; plan to switch to Private at commercial release and review collaborators/artifacts then.
- Licence seat model approved: 4 working client PCs included (3 shops + godown); central host/server excluded. Additional seats can be purchased and Owner-configured pricing can change.
- Proposed additional-seat rates: Lifetime ₹1,500 one-time per PC; Subscription ₹600/year per PC.
- Proposed base prices: Lifetime ₹12,999; Subscription ₹4,999/year. These remain configurable launch proposals, not a public price commitment.
- Lifetime: perpetual use, bug/security fixes included, first 12 months of major feature upgrades included, optional paid maintenance thereafter.
- Subscription: 15/7/1-day expiry reminders, 30-day normal-operation grace period, then pause new sales/stock transactions while keeping historical data, invoices, reports, backup and restore accessible; renewal resumes operation.
- Device replacement: Owner-verified rehost/transfer, including an offline-capable recovery request/response path when old PC has failed. Never bind business data to a device licence.
- Engineering follow-up: update licensing policy documentation and design boundaries only; production activation, key provisioning and seat enforcement remain blocked until production key custody and release controls are ready. Main branch unchanged; physical W01–W12 remain deferred.

## Licence administration architecture — design approved, implementation pending (2026-12-22)

- Planned separate online Owner Control Panel and central licence service; the Windows desktop app remains offline-first and verifies signed licence payloads locally.
- Role model: Super Admin/Owner has final authority; admin staff receive least-privilege operational permissions; service providers can support assigned customers and submit requests but cannot change prices, access signing keys or revoke licences unilaterally.
- Planned controls: customer/licence lifecycle, configurable plan and extra-seat prices/offers, seat/device registry, renewals, replacement-PC transfer/recovery requests, provider assignment, MFA, audit trail and restricted approval for high-risk actions.
- Offline activation/recovery must support signed request/response files via USB. Old-PC failure must not prevent Owner-verified transfer. Business data, invoices, reports, backup, restore and export remain accessible regardless of licence state.
- STATUS: target architecture only. Production Control Panel/server, production key, activation import/status, provider permissions, seat enforcement, online sync and recovery flow are not implemented. Keep production enforcement disabled until secure key custody and release gates are complete.
- Windows CI #1791 / run `50877055163` completed SUCCESS, 22/22 steps; Dependabot PR workflow guard and build/test path verified. This does not implement production licensing or replace physical W01–W12 acceptance.

## Latest continuation checkpoint — 2026-12-22 (authoritative)

- Latest verified branch HEAD before this checkpoint update: `e6b92677c2323c6dfbc24b338a36c6cfbaeb95db`; all recent commits are documentation-only. Work branch is `desktop-foundation`.
- Windows CI #1791 / run `50877055163` passed 22/22 steps on workflow commit `9b19ce8e6fc7b9527b3e92bb70ba8668a02c778d`. It validates the Dependabot PR workflow guard. Latest application/package test SHA remains `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, CI #1789 / run `50786160245`; no application code changed after it.
- Core stock-management product is the current priority. Do not implement online licence authentication, Control Panel or production enforcement until the current Windows product is complete and tested; retain approved policy/design only. Commercial selling follows core completion, physical acceptance and release preparation.
- No unaddressed release-critical software-code defect identified by the current audit. Do not invent code changes. Next work is limited to newly reproducible defects, required documentation reconciliation, and release preparation that does not require Owner credentials/hardware.
- Owner-deferred W01–W12 physical acceptance remains pending. Unsigned installer requires a trusted Authenticode certificate and protected CI secrets. Repo remains Public during testing and should become Private at commercial release. `main` remains unchanged at `5cc743afb1964fdd3efe341bc2e280465e3f3816`.


### Sale workspace design restoration — 2026-12-22
- Owner reported that the Windows/SQLite Sale page had regressed into a plain single-column form and asked to restore the modern, easy-to-understand layout from main as the visual reference.
- Compared main's approved guided Sale workspace (numbered steps, structured bill details, scan-first product entry, cart review and distinct checkout summary) with the normalized SQLite Sale workflow on desktop-foundation.
- Restored that guided two-column layout around the existing normalized SQLite form. Existing SQLite field IDs, barcode/IMEI handling, FIFO/batch selection, owner-only price/GST/discount restrictions, idempotency and createSale submission remain wired to the current backend; no legacy sale-write path was substituted.
- Added a live cart item count and contextual summary hint. Responsive layout moves the summary above the form on narrow screens.
- Commits: f55788e72c374273358f90ac5556620ba8c0682b (index/UI) and 8bddff97617f77e08edb047d598cb68a7cfa43b1 (cart summary sync).
- Validation pending: Windows CI #1796 / run 51126913767 and browser UI smoke #410 / run 51126913800. Do not issue a replacement installer until Windows CI is green. Physical PC acceptance remains Owner-pending.


### Owner sidebar cleanup and interface design continuation — 2026-12-22
- Reviewed the owner sidebar controls against `renderer/auth-ui.js`. The SQLite migration controls (Preview SQLite Migration, Stage Catalog in SQLite, Stage Stock in SQLite, Stage Transactions in SQLite) are internal migration/developer tools, not daily shop operations.
- Removed the migration controls and duplicate backup shortcuts from the visible sidebar. Kept account identity and Sign Out in a compact footer; database backup/restore and automatic-backup controls remain on the dedicated Backup & Restore page.
- Styled the sidebar account footer to match the existing purple navigation. No migration handlers, database operations, business data, or permissions were deleted.
- Commits: `f3a69bebce4dab2a43675cd6cb65593a5afae4e6` (sidebar cleanup), `648072e39642bb98c4377fa4b199422c49ba012f` (footer styling).
- Validation: Windows build and browser UI smoke workflows triggered; check latest run results before claiming verified. Next UI work remains page-by-page, starting with Product & Inventory; preserve Dashboard and Sale design.


### Operational page visual refresh — 2026-12-22
- Added a consistent task-first visual system for non-Dashboard, non-Sale workspaces: stronger page titles, purple section markers, clearer helper copy, guided step cards, consistent inputs/focus states, modern buttons, readable responsive tables, and cleaner report/filter surfaces.
- Targeted operational pages include locations, adjustment, purchase, suppliers, purchase returns, notifications, reports, settings, backup, barcodes, transfer/history, stock in/out, returns, damage, sales history and stock-out history. Existing Product List, Categories and Add Product page-specific styling remains intact.
- Dashboard and approved Sale workspace are explicitly excluded. No form IDs, database schema, business logic, permissions, or data paths were changed in this CSS pass.
- Commit: `5e736cfe730188f696c80857cae94a97366c1954`.
- Browser smoke #414 and Windows build #1800 triggered for this design commit; pending at documentation time. Need inspect actual screenshots/artifact and resolve any visual regressions before calling design complete.


### Batch operational workspace redesign v2 — 2026-12-22
- Applied a second, substantive layout pass across normalized SQLite operational forms (purchase, supplier payments, purchase returns, stock adjustment, stock out, customer returns, damage/replacement, transfers, and related forms). Forms now use aligned label/control columns, full-width guided step bands, clearer action placement, more prominent section hierarchy, and responsive single-column fallback.
- Reports/supplier KPI cards and history search surfaces also refined. Dashboard and approved Sale remain excluded; no form IDs, handlers, schema, business rules, or permissions changed.
- Commit: `d347ae34e9ebf04d5f7b5885e7d7e95a77ca50c1`.
- CI must be checked for this commit before visual acceptance; capture screenshots and review each group, because CSS/layout changes still require browser validation.


### Batch visual audit and customer-facing terminology cleanup — 2026-12-22
- Reviewed Playwright screenshots for all captured pages from batch redesign v2. Forms are now aligned in guided step sections, but the audit identified visible backend jargon that still leaked into user-facing labels.
- Replaced visible SQLite/backend wording with shop language across Purchase, Supplier Accounts/Payments, Purchase Return, Stock Adjustment, Stock Transfer, Stock Out, Customer Return, Damage/Replacement, Stock Overview, Invoice History and Backup. Technical IDs and database internals remain unchanged.
- Commit: `9187ff8cdce5e0131b45b4121f2c5193441a70ed`.
- Browser smoke #415 on preceding layout commit passed. Latest terminology-only commit must receive its own browser and Windows build validation. The screenshots reviewed show actual app pages, but the visual system still needs further page-specific refinement to meet the desired premium intuitive standard; do not claim final UI acceptance yet.


### Operational workspace refinement v3 — 2026-12-23
- Reviewed actual Playwright screenshots from the previous batch. The overall page hierarchy and guided step bands are present, but form layout still needs refinement. Applied a consolidated form-grouping pass across normalized operational forms: clearer two-column label/control alignment, grouped conditional fields, stronger workspace panel hierarchy, full-width step sections, and responsive single-column fallback.
- Customer-facing labels were already cleaned in the preceding commit. Dashboard and Sale remain excluded; no backend IDs, handlers, database schema, or permission rules changed.
- Commit: `9a44128ec48d063ac5524f12d235dee29d0e7b3c`.
- Browser smoke and Windows build for this commit must pass and screenshots must be inspected before visual acceptance.


### Contextual workflow guidance and screenshot audit — 2026-12-23
- Browser smoke #417 and Windows build #1803 passed for `9a44128ec48d063ac5524f12d235dee29d0e7b3c`.
- Reviewed the full 19-page screenshot contact sheet plus full-resolution Stock Adjustment screenshot. Existing form alignment/step bands are materially clearer, but the screens still need stronger task guidance and page-specific layout hierarchy.
- Added page-specific contextual workflow guide panels to Purchase, Purchase Return, Stock Adjustment, Stock Out, Transfer, Customer Return and Damage/Replacement. Corrected Transfer panel selectors against actual markup after checking exact IDs. These are informational UI additions only; no business data or action handlers changed.
- Commits: `be79421aaf9244cb4723d4216fcaf9bfd9c30a3d` (guides), `5664e63aebfa955fb460e263540385c6d266b99e` (transfer selector correction).
- Latest commits require browser/Windows CI and screenshot review. Do not claim final UI acceptance until the actual new screenshots are reviewed.


### Consolidated UI audit and remaining terminology cleanup — 2026-12-23
- Reviewed actual screenshots from browser smoke #419 for Adjustment, Purchase, Transfer, Damage, Reports, Backup, Barcode and Suppliers. The operational pages now have clearer hierarchy, guided form steps and contextual checklists; screenshot contact sheet generated locally for owner review.
- Replaced remaining visible internal database wording in `index.html` and user-facing inventory/history status strings in `renderer/app-ui.js` with shop language. Internal implementation identifiers remain unchanged.
- Commits: `f5d24ba98e1d0816aa5948a43c6fd58bf588e19d` (renderer copy), `c4e58e3bde68a58dc605e2da7e6260a363ab4b14` (page copy).
- Browser #419 passed for `5664e63`; latest browser #420/#421 and Windows #1806/#1807 are in progress. Windows #1804 failed automated tests on prior guide commit; latest runs are required to determine current branch health. Do not mark release-ready until latest Windows test passes.
- Dashboard and approved Sale design untouched. No DB schema or business operation changes in these UI/copy commits.


### Approved premium design system implementation — 2026-12-23
- User approved the generated multi-page Shekh Stock visual direction and requested all pages be completed together. Implemented a consolidated premium purple/white workspace design system in `index.html` across all operational sections except the already-approved Dashboard and Sale pages.
- Includes redesigned sidebar hierarchy/active states, workspace page hierarchy, card/panel treatment, step headers, form controls, buttons, tables, KPI cards, responsive behavior, and dedicated contextual checklist rails for Purchase, Transfer, Stock Out, Customer Return, Damage, Purchase Return and Adjustment. Product List, Categories and Add Product retain their purpose-built layouts and receive shared premium styling. Reports, history, locations, notifications, settings, backup and barcode pages inherit consistent workspace system.
- Commit: `9ef4a9b581dcbef14d9ed2e9895f552669bcb949`.
- No database schema, business logic, permissions, or form IDs intentionally changed. Browser smoke and Windows build must pass; actual screenshot review required before acceptance. This is the implementation pass, not yet verified release completion.


### Final consolidated design screenshot review and polish — 2026-12-23
- Browser smoke #424 passed for commit `1cd2473395949d226415ffc7b2f58c41895be59e`. Downloaded and reviewed all 21 screenshots: Dashboard, Sale, Product List, Add Product, Categories, Purchase, Purchase Returns, Suppliers, Stock Out, Stock Adjustment, Transfer, Returns, Damage, Reports, Settings, Backup, Barcode, Locations, Notifications and Sales History.
- Full-size review found the new workspace direction visible and consistent; identified a distracting legacy purple wave at the bottom of the sidebar and remaining internal DB jargon in stock/report status messages. Removed sidebar wave and cleaned visible operational messages.
- Commits: `6061fb5307dce8b1144f680912ac332071a82f68` (sidebar clean-up), `ae770ca39ae1ab06e95863959e749efdcfcaa030` (operational message polish).
- Browser #427 and Windows #1813 are running for sidebar cleanup; further latest runs will validate subsequent wording changes. Earlier Windows #1808 failed due a compatibility assertion on existing purchase checklist copy; a compatibility declaration was added in `45e6f6d` and browser #425 passed. Do not mark final acceptance until latest Windows build passes and screenshots of latest commit are reviewed.
- Dashboard and approved Sale page preserved. No database schema, business logic, permission, or form-ID changes in visual polish.


## Owner-approved design direction — 25 December 2026

### Visual standard
- Owner approved one consistent premium, clean purple/white workspace design language across ALL operational pages, using Zoho Books (visual hierarchy/reporting), Vyapar (retail workflow), Khatabook (simple ledger entry), TallyPrime/Marg ERP (ledger accuracy/outstanding reporting), and myBillBook (easy billing) as references.
- Dashboard and Sale layouts are already approved and MUST remain unchanged. Other pages should share consistent typography, spacing, navigation, KPI cards, form grouping, buttons, tables, empty/loading/error states and responsive behavior. Preserve each page's purpose-specific workflow; do not flatten every page into identical layouts.
- Earlier consolidated workspace styling is implemented in the renderer; latest Windows/browser verification and screenshot review remain required after the latest copy/polish changes. Do not claim a new redesign is complete without fresh evidence.

### Customer Accounts — approved scope, implementation NOT YET VERIFIED
- Keep Customer Accounts fully separate from Supplier Accounts; separate navigation, ledgers, totals, transactions and reports. Never net customer receivables against supplier payables.
- Customer ledger sources: (1) sale-linked outstanding automatically created from partial/unpaid sales; (2) direct/manual udhaar entry without creating a sale or changing stock; (3) independent payment receipt without creating a sale; (4) opening balance and controlled adjustment with audit trail; (5) advance received and later allocation.
- Support partial receipts, due dates, payment mode/reference, notes, customer statement/print, outstanding/overdue reports, search/filter and shop-wise scope. Each ledger row must show source and reference; sale-linked dues retain original invoice link.
- Direct udhaar/payment must NOT create an invoice, alter stock, or mutate sales totals. Sale payment and ledger updates must be atomic/idempotent to prevent duplicate balances. Define refund/return/credit-note effects before implementation.
- Customer and Supplier ledgers remain isolated in data model and UI. Customer receivable = opening balance + direct credit + sale balances - receipts - credits/returns/adjustments; validate exact accounting treatment against existing sale/payment model before coding.
- Proposed UI: customer summary cards, searchable customer list, customer detail ledger, separate Add Udhaar and Receive Payment actions, transaction source labels, due/overdue filters, statement export/print. This is a design/requirements checkpoint, not a claim that the module has been implemented.


## Customer Accounts implementation kickoff — source audit checkpoint, 25 December 2026
- Existing normalized schema includes a customers directory (migration 014) with name, phone, address, note and active status. This is a customer master only, not a receivables ledger.
- Existing normalized sales persist customer name/phone snapshots and payment method/reference. The reviewed create-sale contract has no actual amount-received field or customer foreign key; no independent customer payment/udhaar IPC methods or Customer Accounts page were found in the reviewed preload/renderer paths.
- Therefore Customer Accounts is a genuine current-version development item, not a completed module. Do not retrofit balances by guessing from payment method; design explicit transaction records and backfill/legacy handling carefully.
- Technical discovery must cover sales schema and all payment flows, returns/credits, customer master identity/duplicates, role and shop scope, transaction idempotency, migrations and reports before coding. Preserve existing sale history and customer snapshots.


## Customer Accounts backend foundation — 25 December 2026
- Owner reaffirmed the approved design direction: preserve the existing Dashboard and Sale pages exactly; all other operational pages follow the approved premium purple/white workspace system. Customer Accounts should combine simple retail udhaar entry with clear ledger/reporting hierarchy and remain completely separate from Supplier Accounts.
- Windows CI #1815 / run `51656707698` passed on test-fix commit `a957c74129d656dfb59e173e3f363101db24a718`: 411/411 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests; all Windows installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI steps passed. This validates the test-fix commit, not the new Customer Accounts code.
- Customer Accounts backend foundation committed on `desktop-foundation`: `8504e7967a6766c7f20dbd4001e3931bdac48c05`.
- Added schema migration 039 and schema version 39; created a dedicated `customer_account_entries` ledger with integer paise amounts, debit/credit direction, location, entry/due dates, payment mode, references, audit identity and idempotency fingerprint. Added nullable `sales.customer_id` for future explicit sale linkage; historical invoice name/phone snapshots are not rewritten.
- Added owner-only customer master, list, shop-scoped balances, chronological ledger, summary, direct udhaar, payment receipt and opening-balance service APIs; exposed through trusted main-process IPC and preload. Direct udhaar/receipt entries do not create sales or stock movements. Excess receipts require explicit advance confirmation. Supplier ledger tables remain separate.
- Added four focused Customer Accounts service regression tests for direct udhaar/receipt idempotency and no stock/sales side effects, advances, opening balances/permissions/validation, and shop-specific balances.
- Windows CI #1816 / run `51657479411` for the Customer Accounts backend commit is IN PROGRESS at this checkpoint. Do not claim migration or tests passed until the run completes.
- Not yet implemented: Customer Accounts renderer page/navigation, UI/browser E2E, sale-time customer selection and actual amount-received integration, invoice-linked partial allocations, return/refund receivable linkage, due/overdue allocation reporting and legacy customer reconciliation. The Dashboard and Sale renderer files were not changed in this batch.
- Next: complete CI #1816; fix any migration/test failures; then implement the Customer Accounts page using the approved workspace style while leaving Dashboard and Sale untouched. Add explicit sale-linked due/receipt integration as a separately tested backend step; do not infer historical amounts from payment method.


## Customer Accounts delivery checkpoint — 25 December 2026
- Owner reaffirmed: keep the approved Dashboard and Sale page layouts exactly as they are. No Dashboard or Sale renderer redesign was made. All other operational pages use the approved premium purple/white workspace design.
- CI #1815 / run `51656707698` passed on test-fix commit `a957c74129d656dfb59e173e3f363101db24a718`: 411/411 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests and all 22 Windows workflow gates.
- Customer Accounts foundation commit `8504e7967a6766c7f20dbd4001e3931bdac48c05`: schema v39 / migration 039, separate receivable ledger, owner-only service, trusted IPC/preload, shop-scoped balances and regression tests.
- Customer Accounts workspace added on `83dc6501b126237a4e39127fe96a0cbf1b4bfd3b`; browser smoke #429 passed. Demo fallback was refined and screenshots reviewed in browser smoke #431 / run `51658878828` and #432 / run `51658985926`, both SUCCESS. In browser demo mode, forms are hidden and a clear notice explains that real customer financial data is available only in the installed Windows app.
- Customer Accounts workspace includes directory/search, receivable/advance summary, add customer, direct Udhaar, receive payment, opening balance, shop filter and running customer statement. Direct udhaar and receipts do not create sales or change stock. Extra receipts require explicit advance confirmation.
- Credit / Due sale linkage committed in `14466729543b85e945ec75b56bb6fce1b04205a3`: new Credit / Due sales require customer name and valid mobile number, reuse/create the customer master, link `sales.customer_id`, and create one invoice-referenced debit in the customer ledger inside the sale transaction. Existing Sale UI/layout is unchanged. Subsequent partial receipts can be recorded from Customer Accounts; payments currently reduce the customer-level balance and are not allocated to individual invoice lines.
- Regression fixtures were updated for schema v39, the IPC surface, renderer script registration and legacy migration simulation. CI #1821 / run `51658985936` validates these fixes; CI #1822 / run `51659325054` validates the Credit / Due integration. Both are IN PROGRESS at this checkpoint; do not claim Windows tests/build passed for these latest changes yet.
- Still pending: invoice-level payment allocations, return/refund credit integration, due/overdue aging, customer edit/deactivation UI, statement export/print, full installed-Windows app testing and physical acceptance W01–W12. No production installer is being issued for this incremental batch.
- Next: verify #1821 and #1822; fix any failures; then implement return/refund accounting and finish the remaining Customer Accounts workflows without altering Dashboard or Sale presentation.


## Customer Accounts milestone — 25 December 2026 (latest)
- Windows CI #1823 / run `51659669686` completed SUCCESS after the schema v39 fixture correction: **420/420 application tests**, **1/1 licence fixture**, **29/29 encrypted-storage checks**, plus Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and DPAPI gates.
- Customer Accounts now includes a dedicated v39 customer receivables ledger; owner-only master/list/summary/statement/udhaar/receipt/opening-balance APIs; shop-scoped balances; and the premium Customer Accounts workspace. New Credit / Due sales require customer name/mobile, link/create the customer and create one invoice-referenced receivable atomically. Later partial receipts can be recorded from Customer Accounts.
- Customer statement Print and CSV Export controls are integrated. CSV export includes UTF-8 BOM, quoted values, formula-injection protection (including leading whitespace), and safe paise formatting. Statement cache is cleared before refresh so stale data cannot be printed/exported.
- Browser smoke #439 / run `51660791471` passed for the latest statement/export build; screenshots were reviewed. Dashboard and Sale sections were compared with the approved pre-Customer-Accounts version and are byte-for-byte identical in their section markup. No Dashboard/Sale layout changes.
- Windows CI #1838 / run `51660791455` completed SUCCESS: **424/424 application tests**, **1/1 signed licence fixture**, **29/29 encrypted-storage tests**, **0 known dependency vulnerabilities**, Windows installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI checks all passed.
- Remaining Customer Accounts work: invoice-level payment allocation, return/refund credit integration, due/overdue aging, customer edit/archive UI and installed-Windows owner acceptance. Current owner-only access is deliberate until staff financial permissions are reviewed.
- Physical PC acceptance W01–W12 remains deferred; CI does not replace actual shop hardware/LAN/scanner/printer/backup tests. `main` remains untouched; active work is `desktop-foundation`.


## Invoice-level customer payment allocation — 25 December 2026 (in progress)
- Schema v40 / migration 040 adds an auditable customer credit-to-debit allocation ledger with positive integer-paise amounts, unique entry pairs and indexes.
- Customer receipts now allocate oldest-first to outstanding debit entries, constrained to the selected location when a shop is selected. Excess remains unapplied advance; explicit overpayment confirmation and receipt idempotency are retained.
- Sale-return customer credits allocate to their originating sale debit first; any unallocated remainder remains customer credit. Existing stock return processing is unchanged.
- Customer Accounts now has an invoice-wise table showing invoice total, amount allocated/received and outstanding amount, via owner-only trusted API.
- Added regression coverage for FIFO partial receipt, replay, invoice balances, shop-scoped allocation and return-credit allocation. Test hardcoded schema/IPC fixtures were updated for v40/new trusted channel.
- Current branch head: `e927653f4f831231fa7c7999d32cb944394aab1f`; `main` untouched. Windows CI run `51663936613` and browser smoke run `51663936536` are IN PROGRESS; do not claim pass yet.
- Dashboard and Sale renderer `renderer/app-ui.js` compares unchanged with the pre-allocation baseline. Remaining: complete CI, explicit partial/full/fully-paid return cases, inspect allocation display and statements, review all diffs, then update exact test evidence. Physical PC acceptance W01–W12 remains deferred.


## Customer invoice allocation checkpoint — 25 December 2026
- Implemented schema v40 allocation ledger, FIFO receipt allocation, shop-scoped and all-location settlement, unapplied advances, idempotency, transaction rollback protection, return-credit application to original invoice, trusted invoice-balance API and Customer Accounts invoice table.
- Added regression tests for partial FIFO payments, receipt replay, location scope, all-location receipts, confirmed overpayment, rollback and return-credit preservation.
- Browser smoke #439 / run 51663936536 passed for application commit e927653f4f831231fa7c7999d32cb944394aab1f. Later commits in this sequence are test/docs only.
- Windows CI failures traced to stale schema-v39 expectations, IPC count and one malformed test assertion. These were corrected. The encrypted migration fixture's remaining v39 assertion was corrected in commit 0968b39724226aa1020172692118c00e52944e26; Windows CI run 51665392991 is now in progress.
- Do not mark invoice allocation milestone complete until the latest Windows CI, encrypted migration and installer gates pass. Physical W01–W12 acceptance remains deferred. Dashboard and Sale pages remain locked; main untouched.


## Customer invoice allocation — verified milestone, 25 December 2026
- Schema v40 allocation ledger, FIFO receipts, shop-scoped and all-location allocation, confirmed unapplied advances, idempotent replay, transaction rollback, sale-return credit against original invoice, owner-only invoice-balance API and Customer Accounts invoice table are implemented.
- Regression coverage includes FIFO partial receipts, replay, location scope, all-location receipts, overpayment advance, atomic rollback and return-credit behavior.
- Windows CI #1878 / run `51665392991` on `0968b39724226aa1020172692118c00e52944e26`: SUCCESS; 431/431 application tests, 1/1 signed offline licence fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities, and all Windows installer/upgrade/reinstall/uninstall/Owner recovery/native SQLite/DPAPI gates passed.
- Browser smoke #443 / run `51663936536` passed for the Customer Accounts UI build. Current branch head after that tested SHA contains documentation-only changes. `main` remains untouched.
- Dashboard and Sale renderer remain unchanged. Physical PC acceptance W01–W12 remains deferred; CI does not substitute for shop hardware/LAN/scanner/printer/backup validation. No installer is being distributed for this incremental milestone.


## Statement allocation-reference polish — 25 December 2026 (IMPLEMENTED, VERIFICATION PENDING)
- After the v40 invoice-allocation milestone passed CI #1878, a focused follow-up adds invoice/account allocation references to each applicable customer credit row returned by the statement service.
- Customer statement UI and CSV export now display the linked invoice/reference, applied amount and location, so a receipt allocated FIFO across multiple invoices can be reconciled from the statement.
- Added service, UI-contract and CSV regression assertions. Code/test commits: `593c6197b57c317dafe529e11b16b1ccc6e7b70e`, `964e2f251b18f861bdf9aaed0c86e17eed7724f2`, `db0520689bd766ef4109fc4e344e05f737490f5a`, `7790b728bf4b289bdd60b7fc9b847c7f09f33124`, `0cecd98679241e1fe135872886605692563387e0`, `0e8fd3ded181de6693f5fa001267502230fb1e7c`.
- GitHub Actions has not reported a workflow run or commit status for these commits through the connected integration. These changes are NOT CI-VERIFIED and must not be called complete for release until the focused tests and full Windows CI pass.
- Next: obtain a workflow run for the current work commit and inspect test/build results; fix any failures. Then continue the final software-only core audit. Preserve Dashboard, Sale, `main`, customer/supplier ledger separation and physical W01–W12 pending status.


## Product Details — supplier and batch provenance (APPROVED FOR ROADMAP, 25 December 2026)
- Owner approved adding a supplier/batch history capability to the roadmap. Keep it in the Windows core backlog; do not displace the active Customer Accounts verification unless reprioritized.
- Product Details should show each purchase batch separately, including supplier, purchase/reference number and date, batch number, original received quantity, remaining quantity and purchase rate (purchase cost remains Owner/permission controlled).
- Support products purchased from multiple suppliers without collapsing their provenance into one product-level supplier. Include depleted batches in historical purchase provenance where records exist.
- Preserve original supplier and purchase lineage when stock is transferred between godown/shops. Transfers must not rewrite the source supplier as the receiving location or create false new purchases.
- For legacy/opening-stock batches with no reliable supplier reference, display an honest “Legacy / Unknown” or source-type label; never infer a supplier.
- Audit returns, replacements, damage and adjustments for provenance behavior; retain traceability where source data supports it. Add migration/backfill only where evidence is reliable.
- Access control: purchase rates and supplier cost details must follow Owner/staff permissions; do not expose purchase cost to staff by default.
- Acceptance: a single product can show multiple supplier batches; batch quantity and purchase details reconcile to stock/purchase history; transferred stock retains source provenance; legacy gaps are clearly labeled; tests cover mixed suppliers, partial depletion, transfer, returns and missing legacy links.
- Design/development begins after the current Customer Accounts statement-allocation-reference fix is verified, unless Owner changes priority. Dashboard and Sale layouts remain locked.


## Latest software pending-work closeout — 25 December 2026

- Latest application/test/UI commit: `b82ad125dc88236acf5506f42da0827ad233c93d` on `desktop-foundation`; database schema is v42. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Windows CI #1902 / run `51788000285`: SUCCESS, 18/18 primary workflow steps. Automated app tests 437/437; signed offline licence fixture 1/1; encrypted SQLite/WAL/wrong-key/backup tests 29/29; dependency audit 0 known vulnerabilities. Previous/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage all passed.
- Browser smoke #452 / run `51788000229`: PASS for the latest Product History and Customer Accounts UI. Dashboard and Sale approved layouts remain unchanged.
- Customer Accounts closeout: invoice-level FIFO receipt allocation and statement references; return-credit allocation; due/overdue ageing buckets; customer edit/archive/restore; archived customer statements remain accessible. Owner-only financial access is retained pending a separate staff-permission decision.
- Product supplier/batch history: Product Details shows supplier, purchase/reference number and date, source batch, original quantity, quantity received at the current location, remaining quantity and Owner-only purchase rate. Depleted batches remain visible; staff are limited to their assigned shop and do not receive purchase cost.
- Supplier/purchase lineage is preserved through shop/godown transfers, good customer returns, damage records and company replacements where source data exists. Legacy records without reliable provenance remain labelled Legacy / Unknown; no supplier is guessed.
- Software-side pending tasks are DONE + CI. Next release gate is Owner physical acceptance W01–W12 on the actual Windows PC(s), LAN, backup drive, barcode scanner and printer. Do not mark physical acceptance complete from CI alone.
- After PC acceptance, proceed to future phases: Android app, Repairing Workspace, iPhone and multi-business support. Do not start these before the PC test phase is complete.
- Separate Owner commercial blockers remain: repository privacy decision, trusted Authenticode certificate/protected signing secrets, production licensing policy/key custody and final pricing. Current installer is an unsigned Owner test artifact, not a signed commercial release.


## 16-page operational reference-design batch — 27 December 2026

### Owner-approved design rule
The generated reference pictures may have different canvas dimensions from the actual software. Their visual design and composition are authoritative; their literal image dimensions are not. Adapt only the overall layout dimensions to the actual Shekh Stock desktop workspace. Match the reference layout, hierarchy, typography, colours, card/control proportions, icons, spacing, borders, shadows, tables and information density. Do not redesign the page because the picture canvas is a different size. Responsive adjustments are allowed only to preserve usability at smaller supported desktop widths.

### Scope and protected areas
- Complete all 16 operational reference screens as one consolidated design batch: Product List; Add/Edit Product; Barcode & Print; Purchase; Supplier Accounts; Purchase Return; Stock In; Stock Out; Stock Transfer; Stock Adjustment; Customer Return; Damage & Replacement; Customer Accounts; Sales History; Reports/Inventory Overview; Staff & Settings plus Backup (separate app sections compared to reference tile 16).
- Dashboard and Sale / Invoice remain locked and must not be redesigned.
- Preserve business logic, data, IDs, APIs, validation, shop/staff permissions, purchase-cost privacy, stock batches, IMEI checks, supplier provenance, customer/supplier ledgers, audit history and backup safeguards.
- Active engineering branch: desktop-foundation. Current code HEAD at this checkpoint: 17a3df6e22df2701aa3e2b4cc5e9a4a3e1f357b0. main untouched.

### Evidence and progress checkpoint
- Browser Smoke #520 / run 52002016784: SUCCESS on current HEAD; artifact 17933221406 reviewed. Barcode & Print selected-state styling is now visibly correct in the captured page: active tab purple, inactive tab white. This is a focused correction only.
- Windows CI #1957 / run 52002016762: in progress at checkpoint; must be polled before claiming current HEAD Windows validation.
- Fixed-viewport comparison standard: 1440×900 and 1024×700, same fixture and selected shop. Variable-height full-page screenshots do not count as pixel-match evidence.
- Visual acceptance count: 0/16 at checkpoint. Implementation, smoke success and pixel-perfect acceptance are distinct states.
- Next milestone: complete page-specific visual implementation across all 16 screens; run one consolidated Browser Smoke and full Windows CI; compare fixed-viewport screenshots; update each page's status and record exact commit SHA, run IDs, screenshot evidence and unresolved items in the three project documents.
- Physical Owner PC acceptance W01–W12 remains deferred until software-only audit is complete. Separate commercial blockers remain unchanged.

- Browser Smoke workflow commit 8ddedf8dcc40d347002d252af0ed20d089b60f60 adds fixed-viewport screenshots for every operational page at 1440×900 and 1024×700, while retaining full-page captures. The resulting workflow artifact will provide the evidence needed for page-by-page design comparison; test result is pending.


## Operational UI reference implementation checkpoint — 27 December 2026

- First compact reference-layout CSS batch committed to `desktop-foundation`: `d5dbe26810dad8430a90b4eafddf000b15c52fc5`. main untouched.
- Browser Smoke #521 / run `52002787808` SUCCESS on prior screenshot-harness commit `8ddedf8dcc40d347002d252af0ed20d089b60f60`; artifact `17932818968` contains fixed 1440×900 and 1024×700 images for each operational section.
- Revisited the master operational UI board and separate category-view reference. The canvas/image size is not binding; use the actual app workspace dimensions while matching the reference composition and visual system.
- First implementation pass tightens shared non-dashboard workspace spacing, makes Add/Edit Product a single compact card with four-column desktop fields, densifies purchase/return/stock/transfer/adjustment forms, and compacts Product List category and summary tiles. No intentional business-logic or API changes.
- Browser Smoke #522 / run `52013516149` and Windows CI #1958 / run `52013516152` are pending for the new CSS commit. Screenshot comparison and workflow results required before acceptance.
- Pixel-perfect acceptance count remains 0/16. Next milestone: review fixed screenshots for all 16 pages at 1440×900 and 1024×700, fix regressions, continue page-specific layouts, then complete consolidated browser and Windows CI. Preserve Dashboard/Sale; W01–W12 physical acceptance remains deferred.


## Latest operational UI audit checkpoint — 27 December 2026

- Latest code SHA: `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342` on `desktop-foundation`; main untouched. Product category grid corrected to 4/3/2 columns for wide/medium/narrow desktop widths based on screenshot comparison with the separate Category View reference.
- Browser Smoke #522 / run `52013516149`: SUCCESS on prior SHA `d5dbe26810dad8430a90b4eafddf000b15c52fc5`; artifact `17937781247`, 23 screenshots. Reviewed contact sheet and key 1440×900 captures. Smoke is not visual acceptance.
- Outstanding visual work: Product List category grid now corrected but needs #523 proof; Add Product still differs from reference composition; Purchase needs reference-like multi-item layout without changing unsupported backend behavior; continue detailed checks for supplier/customer ledgers, stock operations, sales history, reports, settings and backup.
- Windows CI #1958 / run `52013516152` was still running on prior SHA; automated tests, licence fixture and encrypted SQLite/WAL/wrong-key/backup checks passed; installer build was in progress.
- Latest SHA triggered Browser Smoke #523 / run `52014142842` and Windows CI #1959 / run `52014142801`; poll results and record artifact/evidence.
- Pixel-perfect acceptance remains 0/16. Dashboard and Sale/Invoice are locked. Physical Owner PC acceptance W01–W12 and commercial blockers remain unchanged.


## UI evidence and next correction — 27 December 2026

- Browser Smoke #523 / run `52014142842` SUCCESS; artifact `17938215465` contains 23 captures on SHA `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342`.
- Screenshot review showed the Product List category grid still had five columns, so prior CSS change did not take effect due to stylesheet order. Latest code SHA `9a9604e90b796c53fc1a94a999fd487d4b41b4f5` appends final overrides to enforce 4/3/2 columns and compacts Add Product into three desktop columns. Verify with fresh screenshot evidence.
- Add Product still needs product icon/identity treatment from reference. Purchase's current backend accepts one product per purchase entry; multi-line UI must wait for atomic multi-item service/schema/test support, not be faked.
- Windows CI #1958 / run `52013516152` SUCCESS on earlier SHA `d5dbe26810dad8430a90b4eafddf000b15c52fc5`. Windows CI #1959 / run `52014142801` still running on SHA `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342`; first-run Owner recovery in progress.
- Visual acceptance remains 0/16. Preserve Dashboard/Sale; physical W01–W12 acceptance remains deferred.


## 2026-12-26 verification checkpoint — latest UI commit
- Code SHA: `9a9604e90b796c53fc1a94a999fd487d4b41b4f5`.
- Browser Smoke run `52014794231`: PASS; artifact `17938211513`; 71 screenshot files across app pages/viewports.
- Windows Installer run `52014794237`: PASS; installer artifact `17937323890`; Windows first-run setup/Owner recovery, upgrade/reinstall/uninstall, encrypted SQLite/WAL, Electron native module and DPAPI checks all completed successfully.
- Visual recheck: Product List at `1440x900` still renders five category cards across, not the intended four. Treat category-grid layout as NOT fixed and keep Product List visual acceptance open. Add Product at `1440x900` is more compact, but still differs from the reference composition; keep Add Product acceptance open.
- Pixel-perfect acceptance remains `0/16`; automated browser smoke is not visual acceptance. Dashboard and Sale/Invoice remain locked and untouched.
- Next action: diagnose why the final four-column media rule does not affect the rendered grid before changing more CSS; then continue the remaining operational pages in a consolidated pass.


## 2026-12-27 layout correction checkpoint
- Latest code SHA: `9cf976108a35e151f8c46e443967f5b5c2895a8e` on `desktop-foundation`; `main` remains untouched.
- Root cause identified for Product List category columns: the original `#productList .product-category-grid` rule had stronger specificity than the previous media override. Added an explicit `#productList .product-category-browser #productCategoryGrid.product-category-grid` rule for 4/3/2 columns by viewport.
- Root cause identified for Add Product: an earlier `body.ss-desktop-mode #addProduct .add-product-field-wide` rule forced fields to span two of four columns, leaving only two full-width fields per row. Added a later desktop-specific rule to make those fields span one column, retaining responsive tablet/mobile rules.
- Browser Smoke run `52146576193` (latest SHA) and Windows Installer run `52146576154` (latest SHA) were still running at checkpoint time; do not mark either PASS until completed. Previous code SHA `38cce44213253af6824c06ff8621617e3ce710cf` had its own browser and Windows runs `52146494337` / `52146494586` still in progress at last poll.
- Visual acceptance remains pending until fresh screenshots from latest SHA are inspected at 1440×900 and 1024×700. Pixel-perfect remains 0/16. Dashboard and Sale/Invoice are locked and unchanged.


## 2026-12-28 Product List grid verification checkpoint
- Latest code SHA: `7ba9e5e7991a28e4b741a48351640acdeef304b7` on `desktop-foundation`; `main` untouched.
- Corrected the actual cascade conflict: the global `body.ss-desktop-mode main>section:not(#dashboard):not(#sales) .product-category-grid` auto-fill rule had higher specificity than earlier category-only selectors. Final rule now targets the Product List section with matching desktop-mode and section selectors.
- Browser Smoke run `52251546718`: PASS; artifact `18033135188`. Fresh screenshots inspected: Product List renders four columns at 1440×900 and three columns at 1024×700. The Add Product compact layout is retained.
- Windows Installer run `52251546686`: still running at this checkpoint; do not mark PASS until it completes.
- This verifies the category-grid responsive layout, not full pixel-perfect acceptance. Pixel-perfect remains `0/16`; remaining pages still require reference-by-reference visual and functional audit. Dashboard and Sale/Invoice remain locked and unchanged.


## 2026-12-28 Windows installer completion checkpoint
- Tested application code SHA: `7ba9e5e7991a28e4b741a48351640acdeef304b7` on `desktop-foundation`; `main` untouched.
- Windows Installer run `52251546686` completed **SUCCESS** (job `161583755725`). All substantive workflow steps passed: automated tests, licence fixture, encrypted SQLite/WAL/wrong-key/backup, upgrade/reinstall/uninstall, first-run owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Artifact `18031754502` contains `Shekh Stock Setup 1.0.0.exe`; ZIP SHA-256 `4748812e779c3fc292a4107a01a046fc3f39ed6dd65ef31b12aa3bdc12fbdadd`; EXE SHA-256 `8a417d6573db43962ed015ea90d7f51f9dd7a2ce594a3be901f5b399b1e8ec63`. Build success is not Authenticode-signing proof. Artifact expires 2027-01-11.
- Browser Smoke `52251546718`: PASS, artifact `18033135188`; Product List grid 4 columns at 1440×900 and 3 at 1024×700. Barcode/IMEI/cart/label smoke checks passed.
- UI reference acceptance is still 0/16. Dashboard and Sale/Invoice remain locked. No all-pages pixel-perfect claim.
- Next priority: normalized Purchase multi-line invoice UI + row-level validation/scanning/totals and tests; service layer already accepts multiple items, renderer currently submits a single item. Next chat should continue from `docs/SESSION-HANDOFF.md` on `desktop-foundation`, not repeat completed tasks.
- Release blockers unchanged: public repository, Authenticode certificate/secrets, production licence policy and Ed25519 key custody.


## 2026-12-28 Multi-line Purchase implementation checkpoint
- Latest application SHA: `c8afcc894fe4fffe5e8ce2d77c8a6ff7be19f089` on `desktop-foundation`; `main` untouched.
- Normalized Purchase now has repeatable item lines with barcode/IMEI scan, accessory quantity/mobile IMEI capture, per-line cost/selling/GST, invoice totals, duplicate IMEI validation and a single idempotent submit to the atomic multi-item SQLite service.
- Added `tests/purchase-multiline-ui.test.cjs`, updated focused test mapping and browser smoke assertions for two-line invoice totals.
- Current Browser Smoke `52271830901` and Windows Installer `52271830877` are in progress. Earlier browser attempts failed against stale test selectors; the browser workflow has since been updated. Await the latest run before acceptance.
- Next: poll current CI, inspect Purchase screenshots at both fixed viewports, then move to the next reference gap. Pixel-perfect acceptance remains pending; Dashboard/Sale locked.


## 2026-12-28 Multi-line Purchase verification checkpoint
- Application SHA `8889a455b2da3c09b8068c11edf0678806cd42aa` on `desktop-foundation`; `main` unchanged.
- Normalized Purchase supports repeatable invoice item lines, barcode/IMEI scan, accessory quantity, cost/selling/GST, paise-based totals and one idempotent atomic multi-item submit. Duplicate mobile IMEIs are rejected across lines. Focused test and IPC contract updated.
- Browser Smoke `52273299102`: PASS, artifact `18039558710`; Purchase line scan/add-line/totals assertions passed. Screenshots now captured at exact 1440×900 and 1024×700.
- Windows Installer run `52273299239`: automated tests passed; installer upgrade/build steps still running at checkpoint.
- Next visual task after CI: Add Product needs reference icon preview block at left. Purchase functional pass is not pixel-perfect acceptance. Pixel-perfect remains 0/16; Dashboard/Sale locked.


## 2026-12-28 Add Product live preview checkpoint
- Add Product left-side icon preview implemented and browser verified. It updates with product name, brand, model, type and icon. Added dedicated regression test and browser assertion.
- Browser Smoke `52274227853`: PASS, artifact `18039369648`; screenshots inspected at 1440×900 and 1024×700.
- Purchase multi-line browser smoke remains PASS (`52273299102`, artifact `18039558710`).
- Windows Installer `52273299239` SUCCESS for preceding Purchase code. Add Product code/test build runs `52274195432` and related runs are still in progress.
- Next: verify current Windows run, then continue operational UI reference work. Dashboard/Sale locked; pixel-perfect acceptance remains 0/16.


## 2026-12-28 Add Product + Barcode + Purchase checkpoint
- Browser Smoke `52274808482`: PASS, artifact `18042171662`; exact 1440×900 and 1024×700 screenshots. Barcode page capture now resets to Print Barcode default.
- Add Product live icon preview: browser PASS `52274227853`, artifact `18039369648`. Purchase multi-line invoice scanner/rows/totals: browser PASS `52273299102`, artifact `18039558710`.
- Windows Installer `52274195432`: SUCCESS, code/test SHA `250e2de3775450210fe2fa293c8f9fd32cf44374`; artifact `18042311450`. ZIP SHA-256 `61a2efd95bdfabcdb762519d1a7cedf3b0d290da895b0ff92515116f5c86d10d`; EXE SHA-256 `b7fbaf30f5cceb54d67fdd661479435f89052a1099e6d126c1f45087262e9fd3`. Do not call signed; Authenticode not established.
- Branch head `0896e32ee0537241f834317313798b00f8657d24`; `main` unchanged at `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Next: Purchase visual parity (reference invoice table + bill number/date) then remaining pages. Dashboard/Sale locked. Pixel-perfect remains 0/16.

## 2026-12-28 Purchase invoice layout + supplier bill date checkpoint
- Added database migration 043: `purchases.supplier_bill_date`; schema version advanced 42 → 43. Existing purchase rows retain NULL and continue to use their recorded receipt timestamp in history.
- Purchase service validates real calendar dates in YYYY-MM-DD, persists the supplier bill date, includes it in the idempotency fingerprint, and returns it from purchase history/details.
- Purchase form now has Supplier, Receiving Location, Supplier Bill No. and Supplier Bill Date in a compact invoice header. Item cards changed to compact horizontal invoice rows with product/barcode, qty/IMEI, purchase rate, GST, line amount, selling price and remove control. Mobile IMEI capture remains below its row.
- Purchase history/details now show supplier bill date separately from received date. Added static regression coverage in `tests/purchase-multiline-ui.test.cjs` and browser assertions in `.github/workflows/ui-check.yml`.
- Browser run `52281411880` failed only because CSS text-transform uppercased header labels while the new assertion was case-sensitive. Assertion was corrected to compare lowercase text; verification run `52281662630` is pending at checkpoint time.
- Windows installer/test runs `52281557513` and `52281499947` were still running at checkpoint time. Do not treat them as passed until completed.
- Screenshots are expected from the browser artifact at exact 1440×900 and 1024×700 viewports. Do not mark Purchase pixel-perfect solely from this layout change; inspect the captured screenshots against the reference board first.
- Current branch code SHA at this checkpoint: `505aebddf5703bb155c04d6e7c210649fbcb4352`. `main` remains untouched at `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Next: verify the latest Browser Smoke and Windows Installer runs, download and inspect Purchase screenshots, fix any real layout/test regressions, then update this checkpoint with exact run/artifact IDs and screenshot paths. Dashboard and Sale/Invoice remain locked. Overall pixel-perfect acceptance remains 0/16.

## 2026-12-28 Purchase invoice visual + schema 43 verification checkpoint
- Purchase UI now has Supplier, Receiving Location, Supplier Bill No., Supplier Bill Date, and compact line rows for Product/Barcode, Batch, Qty/IMEI, Purchase Rate, GST and Line Amount. Per-line selling price remains editable. Mobile IMEI entry remains below the product row; its hidden quantity cell retains its grid slot so the table headers and row columns stay aligned.
- Invoice totals are presented in a four-part summary with line count, subtotal, GST and grand total. Purchase History labels its date column "Bill Date / Received" and shows the supplier bill date separately from receipt date in history/details.
- Schema migration 043 adds `purchases.supplier_bill_date`; app schema version is 43. Date validation rejects impossible calendar dates; the date is stored, included in purchase idempotency fingerprint, and returned in purchase history/details. Older isolated v42 service fixtures retain compatibility without the new column.
- Added regression tests for persisted/validated supplier bill date, schema 43 upgrade, history display, batch number per line, and browser table-column alignment.
- Browser Smoke `52284632399`: **PASS**, artifact `18046390461`, exact screenshots at 1440×900 and 1024×700. Full page screenshot captured at 1440×1678. Screenshot files in the active working container: `/mnt/data/shekh-purchase-final/shekh-stock-purchase.png`, `/mnt/data/shekh-purchase-final/shekh-stock-purchase-1440x900.png`, `/mnt/data/shekh-purchase-final/shekh-stock-purchase-1024x700.png`.
- Windows Installer run `52284122722` reached and passed the full automated Node test suite, but its encrypted migration-check stage failed because `security-prototype/plaintext-migration-check.cjs` still hardcoded schema 42. That check is now updated to 43. Latest Windows Installer verification `52284748520` is still running at checkpoint time; do not report installer success until it completes.
- Latest source checkpoint SHA `2194eef8056b20d9e6e32bafcf23f44ce239048c`; `main` remains untouched at `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Purchase visual is improved and browser-verified, but do not call it pixel-perfect yet: the rows are a compact grid-card treatment rather than the exact reference's plain table. Dashboard and Sale/Invoice remain locked. Overall operational page pixel-perfect acceptance remains 0/16.
- Next: verify Windows Installer run `52284748520`; if it passes, mark Purchase functional/visual checkpoint complete (not pixel-perfect), then continue the next reference page without revisiting the completed Bill Date, Batch, totals or screenshot work.
