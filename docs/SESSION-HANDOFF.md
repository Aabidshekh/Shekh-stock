## Add Product banner correction verification — 30 December 2026

- Browser smoke run `52760420867` completed successfully for app commit `6bd0279b742a04eec9800a15486939fe27614236`.
- Downloaded artifact `18244768922` and inspected the fresh Add Product screenshot at 1440×900. The numbered 01/02/03 section banners are now hidden; product identity fields, live icon preview, pricing/stock-alert fields, IMEI stock box and save action remain visible and aligned. This verifies the targeted correction at the wide desktop viewport; the 1024×700 screenshot is available in the same artifact and should be inspected as the next step.
- Added a focused regression assertion in `tests/add-product-preview.test.cjs` for the final high-specificity section-banner rule. Test commit: `2bc62c60146dcb1a835b59d1ed531a3ec92558eb`. Windows CI run `52760598492` is in progress for this test addition.
- Windows CI run `52760420829` for the app CSS correction is also still in progress at checkpoint time. Do not report Windows CI as passed until it completes.
- Prior screenshot reviews: Barcode & Print at 1440×900 and 1024×700; Stock Out at 1440×900 and 1024×700; Stock Transfer at 1440×900; Purchase Return, Stock Adjustment and Customer Accounts at 1440×900; Customer Accounts at 1024×700. No obvious horizontal overflow in the inspected viewports. The Customer Accounts KPI row wraps its fifth card to the next row at 1024px as intended.
- Next: inspect Add Product 1024×700 screenshot, verify both active Windows runs, then continue remaining operational screenshots and evidence-based corrections. Pixel-perfect acceptance remains 0/16 until comparison against the approved design board is complete.

---

## Screenshot review and correction — 30 December 2026

- Windows workflow run `52625622458` completed successfully: 501 tests passed, 0 failed, including the corrected Product List icon test.
- Browser smoke run `52625541820` completed successfully for the `6defb49...` app commit. Artifact `18188407249` was downloaded and screenshots inspected at 1440×900 and 1024×700.
- Barcode & Print: the two-column controls/preview composition is stable at both checked viewports; the 1024px view remains readable and contained. Location selector is conditionally hidden for the smoke fixture's single-location context. Stock Out and Stock Transfer wide layouts were also inspected; scan/quantity table, transfer route, product entry, IMEI area and transfer cart are readable.
- Add Product screenshot inspection found the legacy numbered section banners (01/02/03) still visible despite an earlier broad hide rule. Added a higher-specificity final override in commit `6bd0279b742a04eec9800a15486939fe27614236` to hide only those three direct form section headings; fields and opening-stock panels remain intact. Browser smoke and Windows CI runs `52760420867` and `52760420829` are queued at this checkpoint; inspect both before claiming the correction is verified.
- Next: inspect updated Add Product screenshots after smoke completion, then review 1024px Purchase Return / Stock Adjustment / Customer Accounts / Reports screenshots for overflow and field alignment. Keep Dashboard and Sale/Invoice locked. No pixel-perfect certification yet.
 
---

## UI source-review checkpoint — 30 December 2026

- Latest visual/source-review commits: `6defb49ac16bdc731fd66028bfc05f5cfae65908` (form layout correction) and `4db9436e35ae1a60a4efa63cc828122384c51394` (Product List icon regression test correction), on `desktop-foundation`.
- Source review found that the previous two-column grid on Purchase Return, Stock Adjustment, Customer Return, Damage and Replacement forms treated direct sibling labels and controls as separate grid items. Corrected these forms to a predictable full-width vertical field flow so each label stays paired with its control. Purchase form remains block-level with its existing internal invoice/item grids. No form IDs, validation, handlers, stock logic or permissions changed.
- Previous Windows CI run `52609432426` completed with 500/501 tests passing. The sole failure was the Product List icon-size test asserting a stale/overly exact CSS selector string; logs identify test `tests/product-list-ui.test.cjs:23`. Replaced brittle string checks with whitespace-tolerant regex assertions against the effective 52px category icon and 38px SVG rules plus product icon selectors. This is a test correction, not a product behavior change.
- Windows CI run `52625541725` was observed in progress on app commit `6defb49...`; it predates the follow-up test-only commit `4db9436...`. Check the latest workflow run for the test commit before reporting success. Do not claim this batch passed until the run completes.
- Next: verify the latest Windows CI result; continue source review of Add/Edit Product and Barcode & Print CSS against their actual markup and responsive rules. Then run the consolidated Browser Smoke and inspect real screenshots. Dashboard and Sale / Invoice remain locked. Overall pixel-perfect certification remains 0/16; no Windows installer acceptance claim.

---

## Latest session continuation — 30 December 2026

- Product List category browser screenshots from browser smoke run `52608519224` were inspected at 1440×900 and 1024×700. Category cards display larger icons; grid adapts from four columns to three at the narrower viewport. All 13 location-scoped categories remain visible, including categories with zero products/stock. This is intentional category visibility behavior.
- Product List smoke run `52608519224` passed across every app page. The Product List focused test initially failed because its assertions omitted the desktop CSS selector prefix; the implementation itself was present. Corrected the test selectors in commit `c0e6509e94417e8ba48e5f4009f82a8ee8577e40`. Windows CI run `52609432426` is currently executing the automated suite against that corrected test commit. Do not report Product List test success until the run finishes.
- Product List current visual work: category/product icons increased to 52px containers with larger SVG artwork; original category visibility, location scope, navigation and inventory calculations untouched. App commit `b80a683646d378970d8123f28d6ee449d7eefd03`.
- Add Product page screenshot was also reviewed at 1440×900; existing product identity preview and form structure are visible. No changes made to Add Product in this pass.
- Next: verify Windows test run `52609432426`, inspect selected-category/product-row screenshots, then make only evidence-based refinements. Continue to Add / Edit Product, then Barcode & Print. Keep Dashboard and Sale / Invoice locked.

---

## Product List continuation — 30 December 2026

- Began the next page after Damage & Replacement. Existing category visibility logic was audited: `catalogCategories(location)` merges saved location-scoped categories with product categories, so categories remain visible even when product count / stock is zero. No category or stock business logic was changed.
- Increased category tile icons and product-row icons to 52px with larger SVG artwork and slightly increased tile height. App commit: `b80a683646d378970d8123f28d6ee449d7eefd03`.
- Added `tests/product-list-ui.test.cjs` for zero-stock category visibility, category selection/navigation and icon sizing; test correction commit: `1463209424c52a56d5a48f85ad91b65e40b1573b`. Browser smoke and Windows CI are running: browser run `52608519224`; Windows run `52608559731`. Do not mark Product List complete until tests and screenshots are inspected.
- Initial Product List screenshots show the current category-card layout at 1440×900 and 1024×700. Next: inspect updated icon-size screenshots, check selected-category/product-row view and verify the zero-stock category behavior. Then proceed to Add / Edit Product and Barcode & Print.
- Damage & Replacement: compact headings and status styling are implemented; 1440×900 and 1024×700 owner layouts were screenshot-checked, browser smoke #772 passed, and the static UI test passed in Windows automated tests. Windows encryption/installer acceptance is still pending. No pixel-perfect certification claimed.

---

## Continuation checkpoint — 30 December 2026 (Damage & Replacement first polish pass)

- Work branch: `desktop-foundation` only; `main` untouched. Dashboard and Sale / Invoice remain locked.
- Damage & Replacement first UI polish pass committed: `c47d90d378e37d6ccd58fafbdaa66d9a7a23b595` (app) and `e2906e62ae4775cb1bb5fdb89ed93929f554eea2` (UI test).
- Replaced the four large numbered form banners with compact unnumbered section headings: Damaged stock, Damage details, Original damage record and Replacement details. Added restrained status surfaces, tightened action-button sizing and separated Replacement History with a subtle divider. A first 1440×900 browser screenshot was inspected; heading text alignment was corrected to left-align in follow-up app commit `33bc0f7677837b0dc33385d33f3e131f8658aa0e`. Static UI test updated in `8e4f29e51de8915d1adbdd6efe54098724a20f27`; browser smoke checks heading alignment in `8132c6db3b443db205e959fc674181b6ed28988c` and the owner layout's stacked 1024×700 viewport in `7a6226579b4a238b05416b3fd3cce8aeda910336`.
- Preserved the approved wide-screen side-by-side Damage / Replacement panels and narrow-screen stacked layout. No tabs introduced. Existing forms, IDs, submit handlers, owner-only damage write-off, exact mobile IMEI, accessory quantity, pending damage linkage, replacement IMEI validation, stock receipt and audit/history logic were not changed.
- Added a UI regression test for the four headings, responsive split/stack layout and status regions. The static UI regression test passed in Windows CI automated tests (run `52607824840`); browser smoke run `52607963500` passed, and 1440×900 plus 1024×700 owner screenshots were inspected. Remaining Windows encryption / installer stages are still running.
- Current work stops at first polish pass. Next: run tests, inspect actual screenshots at 1440×900 and 1024×700, correct any visual issues, then run Windows CI and update this checkpoint with exact results. Do not claim pixel-perfect certification; overall certification remains 0/16 until reference-by-reference acceptance.
- Next pages after Damage & Replacement: Product List, Add / Edit Product, Barcode & Print, then Reports / Settings / Backup. Keep preserving business logic and never redesign Dashboard or Sale / Invoice.

---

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

## Follow-up verification correction — 29 December 2026

- Latest branch checkpoint is `e08c1ef970a276a8f492b05ef8c1519de3530755`. App-code layout checkpoint remains `2a82bb1abe5a49924535ec5c87e3c799259f9436`; browser smoke #756 / run `52385879568` passed on that app SHA, artifact `18086613362`. The artifact contains inspected Stock Out and Stock Transfer captures at 1440×900 and 1024×700.
- Windows CI run `52385902042` on test SHA `dcda412b3b991a9e747eacdfd2b8db695fa21f26` failed because one Stock Out UI test still asserted old HTML table header markup after the visual table was converted to an accessible CSS grid. The grid itself passed browser smoke. The test now checks the new role=columnheader markup and full-width grid row. Latest Windows CI run `52386697696` is running on test SHA `e08c1ef970a276a8f492b05ef8c1519de3530755`; wait for completion before claiming Windows automated-test success.
- Stock Out visual grid is now verified at both target widths. Stock Transfer compact route and owner IMEI flow are verified by browser smoke #752 / run `52385231253`, success, artifact `18088031290`. The operational UI visual certification remains 0/16; no claim of pixel-perfect completion.

---

## Latest continuation checkpoint — 29 December 2026 (Stock Out + Stock Transfer visual batch)

- Repository: `Aabidshekh/Shekh-stock`; continue only on `desktop-foundation`, never `main`. Latest source/test checkpoint: `dcda412b3b991a9e747eacdfd2b8db695fa21f26`. Dashboard and Sale / Invoice remain locked and unchanged.
- Stock Out now follows the compact reference structure: To/Purpose, Location and automatic Date row; barcode scan panel; full-width Product / Available / Qty / Location item grid; FIFO/manual batch and exact-IMEI controls remain. The former narrow table was replaced with a responsive CSS grid after screenshot inspection exposed a real width-collapse issue. Final 1440×900 and 1024×700 screenshots were opened and visually checked in Browser Smoke run `52385879568`, success, artifact `18086613362`.
- Stock Transfer now follows a compact From / To / Date route row, Product / Available / Transfer Qty entry, multi-item cart and Cancel / Create Request actions. Source availability is read from location batches (or available IMEIs for mobile) and add-to-cart blocks quantities above available stock. Owner mobile transfers require exact IMEIs; staff mobile requests retain quantity entry so the owner can assign IMEIs during approval. Existing owner approval, dispatch and partial receipt workflows remain intact. Owner-route smoke passed in run `52385231253`; 1440×900 and 1024×700 screenshots are in artifact `18088031290`. Latest shared UI smoke `52385879568` also passed.
- The Stock Out and Stock Transfer pages are visually closer to their reference tiles, but they are **not pixel-perfect certified**. The overall operational-page certification remains 0/16 until all reference tiles are compared and accepted. Dashboard and Sale / Invoice remain excluded from redesign.
- Windows CI for latest source/test checkpoint `dcda412b3b991a9e747eacdfd2b8db695fa21f26` is run `52385902042` and was still running automated tests at checkpoint time. Do not claim Windows CI success until that run completes. A prior app-code Windows test run passed its automated-test stage, but it is not the latest checkpoint.
- Next visual work: Stock Adjustment, Customer Return, Damage & Replacement, then Purchase / Purchase Return / Stock In, followed by Product List / Add Product / Barcode, Accounts / Sales History / Reports / Settings. Preserve all existing business logic and IDs/handlers; do not change the Dashboard or Sale / Invoice.
- Latest verified screenshot paths in the current run artifact: `shekh-stock-stockout-owner-1440x900.png`, `shekh-stock-stockout-1024x700.png`, `shekh-stock-transfer-owner-1440x900.png`, `shekh-stock-transfer-1024x700.png`. Re-download artifact `18086613362` if a fresh container needs the files.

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

# SHEKH STOCK — SESSION HANDOFF

> Single source of truth: `docs/MASTER-PROJECT-ROADMAP.md`. Detailed evidence: `docs/CURRENT-AUDIT-REGISTER.md`. Owner blockers: `docs/OWNER-RELEASE-DECISIONS.md` and `docs/LICENCE-INTEGRATION-READINESS.md`.

Last updated: 28 December 2026 — Customer Accounts #610, Purchase Return #614 and Purchase Entry #616 browser checks passed. Windows CI #2089 / run `52309863680` passed automated tests, signed offline fixture, encrypted SQLite/WAL/backup, installer upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI. Stock In is now a separate desktop workspace (no longer redirects to Purchase), with product barcode selection, accessory quantity receipt, mobile IMEI receipt, actual batch cost and Owner-only control. Browser Smoke #662 / run `52318647268` failed after the Stock Out scanner checks passed; the next timeout was the Customer Return invoice fixture, which had no getSalesHistory/getSaleDetails/createReturn mock. Browser Smoke #663 / run `52347962622` passed Stock Out scanner checks and both Good/Damaged Customer Return UI submissions, then failed on an obsolete desktop-navigation assertion expecting Stock In to redirect to Purchase. Stock In is now a dedicated workspace (`#stock`), so the test was corrected to expect `stock`; Browser Smoke #664 / run `52348318828` confirmed the Stock In section is correct but the Transfer History redirect assertion was executed after the test removed `ss-desktop-mode`. The harness now restores desktop mode before checking the legacy redirects; Browser Smoke #665 / run `52348551414` SUCCESS: 24 sections navigated and 23 page designs captured. Artifact `18072471844`. Visual inspection found the sidebar active item was stale because `show()` matched only legacy inline onclick attributes; it now also matches delegated `data-ui-page`. Browser Smoke #666 / run `52349129983` SUCCESS with the navigation fix and fresh screenshots. Windows CI #2098 / run `52349129953` and #2099 / run `52349152885` are validating the app and its new navigation regression test. Screenshot #653 confirms the Stock In title/helper layout fix; #655 confirms the correct Stock In barcode is selected. Windows CI #2096 and #2097 SUCCESS; automated tests, installer lifecycle, Owner recovery, encrypted SQLite/WAL/backup, native SQLite and DPAPI passed.

## Current continuation checkpoint — 28 December 2026

- Repository `Aabidshekh/Shekh-stock`; work only on `desktop-foundation`. Current branch HEAD before the latest smoke fixture commit: `b18555ba71904b33e91ee4ad8cf691cde750ceca`; current branch HEAD is rechecked separately because test-only commits follow this checkpoint. Latest Stock In app-code SHA: `e5ff042dc6458ff68974fec68c717d92540ce1be`; Stock In layout CSS SHA: `e6fd63f7448195833c37c4f32f3f86b9b42fc3f6`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- Supplier Accounts: directory + selected ledger workspace, Ledger/Batches tabs, owner-only supplier batch history with purchase provenance. Earlier smoke #574 verified layout/tab interaction. Pixel-perfect reference comparison remains open.
- Customer Accounts: active-only two-column directory/statement grid; Add Customer/Udhaar and Receive Payment/Opening Balance forms below directory; Due Ageing below statement. Browser Smoke #610 passed both fixed viewports. Duplicate markup regression is unit-tested. Pixel-perfect reference comparison remains open.
- Purchase Return: full-width form with aligned label/control columns on desktop and single-column narrow fallback. Browser Smoke #614 passed; artifact `18052224651`. UI and service tests cover controls, supplier credit/GST, stock/batch reduction, idempotency, over-return and original IMEI handling.
- Purchase Entry: multi-line invoice form uses the full panel width. Browser Smoke #616 passed at 1440×900 and 1024×700; artifact `18053152953`.
- Stock In: desktop navigation now opens the dedicated Stock In workspace rather than redirecting to Purchase. It uses the normalized purchase/batch API with an empty supplier (no supplier ledger due), product-barcode selection, actual unit cost, accessory quantities, mobile IMEIs and owner-only enforcement. Shared SQLite catalogue state prevents stale handlers after repeated page renders. Browser Smoke #638–#660 exposed and corrected Stock In fixture identity, stale refresh concurrency, status-element invocation and barcode fixture assumptions. Stock In accessory receipt and barcode selection are covered. Stock Out smoke fixture includes its createStockOut bridge mock and correct product barcode; #662 completed the Stock Out barcode/manual-batch/mobile IMEI checks before failing at Customer Return invoice selection. The #663 test-only update supplies deterministic sales history, sale details and createReturn behavior; its Customer Return UI checks passed. The remaining failure was an obsolete assertion expecting Stock In to redirect to Purchase. Current app markup and navigation correctly open the dedicated `#stock` workspace; #664 updates only the smoke assertion. Browser Smoke #665 is pending. New service test verifies a supplierless receipt creates a costed batch and inventory balance without creating a supplier.
- Windows CI #2089 / run `52309863680` SUCCESS on app SHA `b90f92b6571c828449386b8b6a8705a803e2d0cc`: automated tests, signed fixture, encrypted SQLite/WAL/backup, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, backup/restore and Windows DPAPI all passed. Windows CI #2090 / run `52310641155` and #2091 / run `52310671797` SUCCESS with the supplierless Stock In service test and UI assertions. Windows CI #2092/#2093 validate the subsequent SQLite refresh concurrency fix.
- Schema v43. Installer remains unsigned until an Authenticode certificate is configured. Physical W01–W12 PC/LAN/scanner/printer/second-HDD acceptance remains Owner-pending.
- Next: complete Browser Smoke #662, remove temporary diagnostics, inspect Stock In screenshots at 1440×900 and 1024×700, then continue Stock Out and Stock Transfer design batches after the smoke suite is green. Dashboard and Sale remain locked. Pixel-perfect certification remains 0/16. The #666 screenshot inspection confirms one active sidebar item on Stock Out and Stock Transfer; the forms still need reference-specific redesign (Stock Out scan-first summary/table, Stock Transfer route/date plus multi-item table). Do not mark either page pixel-perfect.



Last updated: 25 December 2026 — Software pending-work closeout verified by Windows CI #1902 (437/437 app tests, schema v42, full Windows installer/recovery/native SQLite/DPAPI gates).

## Live repository checkpoint — 21 December 2026

- Live branch comparison against package/test SHA `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` lists only README/documentation changes and no commits behind. The checkpoint edits also touch documentation only; there is no application-code drift after CI #1789.
- Latest relevant Windows CI remains #1789 / run `50786160245`: SUCCESS, 22/22 steps; 410/410 application tests; 1/1 signed fixture; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.
- No new software defect or unblocked release-critical code task found in this checkpoint. Next engineering action: wait for a reproducible defect or a new Owner-approved task; do not invent changes. W01–W12 physical acceptance remains deferred.

## Current verified application checkpoint

- Repository: `Aabidshekh/Shekh-stock`.
- Work branch: `desktop-foundation` only.
- Latest verified Windows package/test commit: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; renderer packaging fix commit: `aef23cc35e1c962605a95aca002e8a3adc7eaa62`.
- Latest Windows CI: #1789 / run `50786160245` — SUCCESS, 22/22 workflow steps.
- Test evidence: 410/410 application tests; signed offline licence fixture 1/1; encrypted-storage suite 29/29; dependency audit 0 known vulnerabilities.
- Schema v38 passed migration and encrypted-migration fixture checks. v38 stores the product name snapshot on each new sale line so later product-master renames do not rewrite historical invoice descriptions.
- CI Windows gates passed: installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, encrypted SQLite native module and Windows DPAPI safeStorage. These are CI checks, not physical PC acceptance.
- Documentation-only commits follow the tested application SHA; do not rely on a fixed documentation HEAD. Recheck the live `desktop-foundation` ref whenever continuing work. These commits do not change the tested application code. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.

## Software-only audit closeout

The following source/test audits have been reviewed and are CLOSED for the current Windows release unless a new code change or reproducible discrepancy appears:

1. Sales, invoice immutability, GST/non-GST snapshots, inclusive/exclusive and mixed-rate tax, discounts, rounding, profit/COGS and returns.
2. Inventory lifecycle: purchase, supplier ledger/payments/returns, FIFO and manual batch selection, batch selling-price boundaries, stock adjustment, transfers/partial receipt, customer good/damaged returns, damage loss and replacements.
3. Barcode scan-to-cart: recognised 15-digit IMEI, batch barcode and product SKU; successful scans auto-add to the invoice cart. Selected mobile device and batch saved prices are used. Physical scanner behavior is still untested.
4. Dashboard Today default, manual DD-MM-YY/ISO date lookup, Asia/Kolkata business dates, selected Shop/Godown scope, sales history, inventory valuation and profit. Approved Dashboard theme/layout was not changed.
5. Owner/Staff permissions, trusted-frame IPC, shop-specific scope, sensitive purchase-cost/profit redaction, session revocation, LAN paired-device scope, command allowlist and replay protection.
6. Automatic backup and restore source review: safe destination/path validation, symlink rejection, verified encrypted snapshots, cleanup, retention fallback, integrity/key/schema checks, pre-restore safety backup, journaled replacement, rollback and interrupted-restore recovery. The backup/restore suite has 18 named regression tests.
7. Licensing integration boundary: standalone Ed25519 verifier and request-only DPAPI/safeStorage installation identity plus Owner activation-request export are implemented. Production activation is intentionally not integrated because production key custody and commercial policy are not approved.

The renderer packaging gap was the concrete release issue found after the earlier source audits; it is now fixed and verified by CI #1789. No remaining unaddressed software-side release defect was identified in this batch. Do not repeat closed audits without new evidence.

## Windows installer resource packaging fix — DONE + CI #1789

- Static audit found that `index.html` referenced four `renderer/` scripts omitted from the explicit electron-builder allowlist. Added `renderer/**/*` to `package.json` and regression coverage in `tests/package-assets.test.cjs` for all local scripts/links referenced by packaged HTML.
- Packaging fix commit `aef23cc35e1c962605a95aca002e8a3adc7eaa62`; regression test/matcher correction commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- Windows CI #1789 / run `50786160245` passed 410/410 application tests, 1/1 signed fixture, 29/29 encrypted-storage tests, 0 known vulnerabilities and all 22 workflow steps including installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI.
- Owner-approved unsigned test artifact: `17431502556`, expires 4 January 2027. This is not a commercial release.

## Current release-documentation batch completed — 21 December 2026

- `README.md` now reflects schema v38, 85 reviewed invoke channels, the current 410/410 + 29/29 + fixture CI #1789 evidence, and current private-LAN/physical acceptance boundaries.
- `docs/RELEASE-NOTES-1.0.0.md` now documents the Windows x64 Owner test build and clearly states unsigned, physical-test and commercial-licensing limitations.
- Owner Windows acceptance, backup/recovery and Authenticode signing guidance are reconciled to CI #1789. Historical architecture/module/security/roadmap/release-status documents carry supersession notices.
- Documentation-only changes do not trigger the Windows workflow's app-code path filters. The separate package allowlist fix and regression test were verified by full Windows CI #1789; no business logic or schema code changed.
- Continue in this chat. Verify the live branch and CI before the next code change. Only change application code for a reproducible defect with a regression test.


## Exact continuation point — continue from here in this or the next chat

1. Read the Master Roadmap and Current Audit Register first.
2. Verify live `desktop-foundation` HEAD, `main` SHA and latest relevant Windows CI. Treat `1e4b149...` / CI #1789 as the latest verified Windows package/test baseline; underlying business/application code remains `de03ab9...`.
3. There is currently **no remaining unblocked release-critical application-code task** identified in this software-only audit. Do not invent work or make speculative changes. Only fix a newly reproducible defect, add its regression test, run full Windows CI, then update all project records.
4. The next actual release gate is Owner physical acceptance W01–W12 using the intended Windows PC(s), second HDD, actual LAN, scanner and printer. The Owner has deferred all PC testing; keep every W01–W12 item PHYSICAL TEST PENDING. Do not ask the Owner to begin testing or mark any physical item PASS until the Owner resumes.
5. Owner/commercial blockers: repository privacy and old-artifact cleanup decision; legitimate Authenticode certificate and protected signing secrets; final Lifetime/Subscription prices and feature matrix; client-seat count/host-seat treatment; replacement-PC/rehost policy; offline grace/renewal/clock policy; production Ed25519 key custody. Do not guess or enforce these.
6. Production activation import/status/startup verification, production public key, seat enforcement and feature enforcement remain NOT IMPLEMENTED / OWNER-BLOCKED. Never ship a test key or let licence state block business data, invoices, backup, restore or export.
7. Public test artifact upload was explicitly approved by the Owner. Latest artifact from CI #1789 is ID `17431502556`, expires 4 January 2027; repository is PUBLIC and installer is UNSIGNED. This is a test build, not a commercial release. Do not provide installers repeatedly; only at a major milestone or when asked.
8. Keep `main` untouched, preserve the approved Dashboard theme/layout and all business data. Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.

## Non-negotiable guardrails

- Work only on `desktop-foundation`; do not modify, merge or rebase `main` without explicit approval.
- Do not change repository visibility, branch protections or delete artifacts without explicit approval.
- Do not enable production licence enforcement, generate/provision a production key or sign an installer without the required Owner decisions and credentials.
- The product is Windows-installed Electron desktop software, offline-first; browser demo is not the final product.
- No photos are stored in the business database.
- CI success never counts as physical shop, scanner, printer, LAN, accountant or second-drive acceptance.
- User saying **OK** means continue the next safe task without asking again. Ask only when a real Owner decision, physical action or missing input blocks progress.
- After every meaningful batch update the Master Roadmap, Current Audit Register and Session Handoff with exact status, evidence, limitations and next task.
- Report briefly as **Complete / Pending / Next**.

## 21 December 2026 — release-security handoff

- Owner delegated routine project decisions: proceed with safe, reversible engineering improvements without asking at every step. Protect main, Dashboard design, business data and production licensing/key boundaries. Escalate only for irreversible or disruptive actions, physical hardware, or credentials/administrative capability unavailable to connected tools.
- Live work branch received .gitignore credential hygiene hardening: ignore .env/.env.* except .env.example, PFX/P12/PEM/key/JKS/keystore files and secret/private-certificate folders. Commit 3cd59839dc9992d44a1698a573bd58b86d607cc0.
- Read-only audit: repository is PUBLIC; desktop-foundation branch protection is disabled; all branches currently unprotected. main SHA remains 5cc743afb1964fdd3efe341bc2e280465e3f3816. Recursive filename scan found no obvious credential/key filenames, but was not a complete content/history secret scan.
- Windows workflow currently needs contents: write to push dependency lockfile changes. Next safe task: redesign this automation to avoid unnecessary write permission while preserving deterministic dependency/build behavior, then test on desktop-foundation. Do not simply remove the permission before redesign/testing.
- Current GitHub integration does not expose repository-administration writes or secret values. Repository visibility, branch protection, collaborator access and Actions secrets remain pending external settings; no admin settings were changed.
- CI #1789 / run 50786160245 remains the verified app/package baseline (22/22 steps; 410/410 app tests; 1/1 test licence fixture; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). .gitignore change is non-runtime and does not trigger Windows CI. Physical W01–W12 remain deferred.


## Latest handoff checkpoint — 2026-12-22
- Current work branch: `desktop-foundation`.
- Latest commit: `ba45bde2cbee8a2ab093aa21e6227c226248e0bf` — Windows CI least-privilege hardening.
- Workflow now has `contents: read`, deterministic committed-lockfile install (`npm ci --ignore-scripts --no-fund`), and no build-time lockfile mutation/push. Explicit native/Electron rebuild and verification steps remain.
- IMPORTANT: Windows CI run #1790 (`50875360666`) is now running for this commit. Checkout, Node setup and impact preview passed; exact dependency installation is in progress. No Owner action is needed unless this run fails or requests intervention. Do not test on the shop PC yet; physical acceptance remains deferred.
- `main` must remain untouched. Do not alter repository visibility, branch protection, collaborators, signing secrets, production licence keys, or commercial enforcement without the appropriate Owner action and capability.


### Latest CI verification result — PASS (2026-12-22)
- Windows CI run #1790 completed SUCCESS for workflow commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf`; all 22/22 steps passed.
- Deterministic committed-lockfile install and read-only `contents: read` workflow verified along with tests, encrypted SQLite/WAL/backup, installer build/upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Run: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50875360666
- Current work branch remains `desktop-foundation`; physical PC acceptance is still deferred. `main` remains untouched.


### Dependency maintenance follow-up (2026-12-22)
- `.github/dependabot.yml` now schedules weekly npm and GitHub Actions dependency update PRs against `desktop-foundation` only.
- Windows CI workflow adds a guarded `pull_request` trigger for Dependabot PRs targeting `desktop-foundation`; push/manual builds remain restricted to the work branch and `contents: read` permission.
- Workflow-trigger CI run #1791: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50877055163 — currently running; validate before closing this checkpoint.
- Owner task when convenient: GitHub → Settings → Branches / Rulesets → protect `desktop-foundation`, require the Windows CI check, block force pushes and deletion. This assistant's connected GitHub access cannot apply repository-admin settings. Do not change `main`.

## Owner-approved commercial policy handoff — 2026-12-22

Owner has approved the proposed commercial policy: Public repo during testing, Private at commercial release; 4 client PCs included (three shops + godown), central host excluded; extra seats supported at proposed ₹1,500 one-time Lifetime / ₹600 per year Subscription per PC; proposed base prices ₹12,999 Lifetime / ₹4,999 annual Subscription, all pricing Owner-configurable. Lifetime use is perpetual with bug/security fixes and 12 months of major upgrades included; optional paid maintenance thereafter. Subscription has 15/7/1-day reminders and 30-day normal-operation grace, then only new sales/stock transactions may pause while historical data, invoices, reports, backup and restore remain accessible. Device replacement uses Owner-verified transfer and offline-capable recovery when the old PC fails. Never lock/delete business data because of licence state.

These are approved product-policy decisions and proposed prices, not evidence that production licensing is integrated. Production activation/key custody/seat enforcement remain blocked pending secure production-key and release setup. Do not modify the main branch; physical W01–W12 remain Owner-deferred.

## Licence Control Panel design and latest CI — 2026-12-22

- Owner approved the target administration model: a separate online Owner Control Panel + central licence service, with offline signed activation/recovery support in the Windows desktop app.
- Super Admin/Owner retains final authority. Admin staff receive limited permissions. Service providers/resellers are restricted to assigned-customer support and request submission; they cannot alter global pricing, access production signing keys or revoke licences unilaterally. MFA, least privilege, audit events and Owner approval for high-risk actions are required design controls.
- Planned panel features: customers, plans/pricing/offers, seat/device counts, renewals, transfers/recovery, provider assignment, role permissions and audit history.
- This is a target design, not an implemented product feature. Existing code remains verifier/test fixture + request-only installation identity/export. Central service, panel, production key, activation import/status, online sync, production seat enforcement and transfer recovery are still NOT IMPLEMENTED.
- Latest Dependabot-triggered Windows CI #1791 / run `50877055163`: SUCCESS, all 22/22 steps passed. This validates the workflow/build/test path only; no physical W01–W12 test is implied.
- Keep `main` untouched and preserve the offline/data-access safety rule. Physical PC testing remains Owner-deferred.

## Current continuation point — 2026-12-22

- Branch: `desktop-foundation`; latest recorded documentation HEAD before this handoff update: `e6b92677c2323c6dfbc24b338a36c6cfbaeb95db`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.
- Latest workflow CI #1791 / run `50877055163`: SUCCESS, 22/22 steps, validating Dependabot workflow trigger/guard. Latest application/package test baseline remains CI #1789 / run `50786160245`, package SHA `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; no app code changed after it.
- User's current priority: finish the current Windows stock-management software first. Do not implement production online licence authentication or Owner Control Panel yet; keep the approved architecture and pricing policy documented for after core product completion and testing. Consider commercial sale only after core completion, physical acceptance and release preparation.
- Current source audits show no unaddressed release-critical software-code defect. Continue only with a newly reproducible defect, focused regression test, or release-documentation/packaging issue. Do not re-run closed audits without new evidence.
- A fresh Windows test installer is now available from CI #1791 / run `50877055163`, artifact ID `17471083888` (expires 4 January 2027). All 22/22 workflow steps passed. It is unsigned and is for Owner PC acceptance only, not commercial distribution. The user asked to be notified when a test build is ready; notify them and provide the workflow link. W01–W12 remain unperformed until the Owner tests; do not mark PASS. Repository stays Public during testing; plan Private at commercial release. Authenticode signing and branch protection still require Owner/admin action.


## Latest continuation note — legacy WAL migration fix (2026-12-22)
- Owner's Windows PC exposed a first-run encryption migration failure when an existing plaintext SQLite database had a -wal sidecar. This is treated as a software defect, not a customer setup step.
- Automatic WAL recovery/checkpoint has been implemented on desktop-foundation: commits 88f0e1b, f2f7e90, a0836cf. It runs after the Owner accepts encryption and before source hashing/backup/copy; SQLite checkpoints committed WAL pages, switches to DELETE journal mode, closes, then migration checks for remaining sidecars. Original DB is retained.
- Added an integration regression test simulating committed WAL-only data. CI runs #1792–#1794 were blocked at dependency security audit before automated tests: 7 HIGH advisories in the current Electron Builder dependency tree. Therefore fix is committed but NOT yet test-verified; no new installer should be offered yet.
- Next: resolve dependency audit safely, run WAL regression plus full Windows CI, update acceptance/audit docs, produce a new installer only after green CI, then repeat Owner first-run test. Keep main unchanged and do not ask customers to delete SQLite files manually.


- CI follow-up: workflow commit 97ed6c2 scopes the blocking security gate to shipped runtime dependencies (`npm audit --omit=dev --audit-level=high`) and still prints the complete audit report. The seven HIGH entries were in the development Electron Builder/macOS plist build-tool chain; they are visible, not hidden, and no force upgrade was applied. CI #1795 / run 51058874087 is in progress; check its final outcome before declaring the WAL migration fix validated or issuing a new installer.


### Sale page visual regression fix — 2026-12-22
- Compared the approved main Sale page with desktop-foundation's SQLite Sale entry. The desktop branch had hidden the modern legacy-layout shell and rendered the normalized SQLite form as a long single-column form.
- Rebuilt the normalized SQLite Sale form as a guided, responsive two-column workspace: Bill Details, Scan/Add Products, Bill Items on the left; sticky Bill Summary, discount, payment and checkout on the right. Retained all existing normalized SQLite IDs and submit handler.
- Cart item count and summary guidance now update when items are added or removed. Existing backend validation remains authoritative for totals and stock deduction.
- Commits: f55788e72c374273358f90ac5556620ba8c0682b, 8bddff97617f77e08edb047d598cb68a7cfa43b1.
- CI #1796 (Windows build) and #410 (browser UI smoke) are pending/running. Recheck both before packaging. main is reference-only and remains untouched.


### Handoff — sidebar cleanup / page design work — 2026-12-22
- Owner screenshot identified the crowded sidebar footer: backup shortcuts plus internal SQLite migration controls.
- On `desktop-foundation`, visible sidebar now shows only signed-in owner identity and Sign Out. Backup/restore controls remain in Backup & Restore; internal SQLite migration tools remain in code for controlled maintenance but are no longer exposed in the daily UI.
- Commits: `f3a69bebce4dab2a43675cd6cb65593a5afae4e6`, `648072e39642bb98c4377fa4b199422c49ba012f`.
- Windows CI #1798 / run `51135724241` and browser smoke #412 / run `51135724284` were triggered by the first commit; confirm final outcomes and ensure the later CSS commit is also covered.
- Continue with modern, task-specific page redesigns in actual app code. Do not alter Dashboard theme or approved Sale layout. Do not provide an installer for this small UI change.


### Handoff — operational UI visual refresh — 2026-12-22
- Added a shared visual refresh for operational pages outside Dashboard and Sale in `index.html` (commit `5e736cfe730188f696c80857cae94a97366c1954`). Scope: page headings, step cards, form controls/focus, buttons, tables, reports filters, responsive adjustments. Existing product/category/add-product specialized layouts retained.
- No backend logic, form IDs, database schema or permission behavior changed in this pass. Dashboard and Sale intentionally excluded.
- Latest design commit CI: Windows build #1800 / `51136219371`; browser smoke #414 / `51136219376`. Check final outcomes. Capture and inspect screenshot artifact before presenting visual as final.
- Continue page-specific refinements where screenshots show remaining form-heavy layouts; don't claim all pages fully redesigned based on CSS polish alone.


### Handoff — batch workspace redesign v2 — 2026-12-22
- User requested all pages be improved in a batch rather than one-at-a-time. Applied shared two-column label/control layout to normalized operational forms, full-width step headers, clearer action placement, responsive fallback, improved KPI cards and history search controls.
- Commit: `d347ae34e9ebf04d5f7b5885e7d7e95a77ca50c1`. Dashboard and Sale excluded. Backend IDs/handlers and database unchanged.
- Check CI for latest commit and inspect screenshot artifact. Next: review real screenshots for all major page groups and make one consolidated correction pass, not isolated one-page cycles.


### Handoff — visual audit / labels cleanup — 2026-12-22
- Downloaded and reviewed browser smoke artifact for commit `d347ae34e9ebf04d5f7b5885e7d7e95a77ca50c1`; screenshots cover Dashboard, Sale, Purchase, Returns, Damage, Stock Adjustment, Transfer, Stock Out, Suppliers, Product List, Categories, Add Product, Reports, Settings, Backup, Barcode, Locations, Notifications and Sales History.
- The layout is more structured, but audit found visible SQLite jargon. Replaced customer-facing strings with business terms in `index.html` (commit `9187ff8cdce5e0131b45b4121f2c5193441a70ed`). No form IDs or backend actions changed.
- Browser #415 passed on previous layout commit. Run latest CI for terminology commit before acceptance. Continue with one consolidated screenshot review and page-specific visual improvement pass; Dashboard and Sale remain protected.


### Handoff — operational workspace refinement v3 — 2026-12-23
- Reviewed real screenshot artifact from browser smoke #416; batch page hierarchy exists but still needs better form grouping. Added another consolidated UI pass in `index.html`: consistent two-column labels/controls, grouped conditional fields, stronger panel hierarchy, step sections, responsive mobile fallback.
- Commit: `9a44128ec48d063ac5524f12d235dee29d0e7b3c`. No backend/schema/permission changes. Dashboard/Sale excluded.
- Next: check latest browser and Windows workflows for this exact commit; inspect screenshots. Continue only with targeted improvements revealed by screenshot audit, not broad unverified claims.


### Handoff — contextual workflow guides — 2026-12-23
- Completed screenshot review of the prior full page artifact (19 page screenshots). Browser #417 and Windows #1803 both passed for `9a44128`.
- Added contextual guide rails for Purchase, Purchase Return, Stock Adjustment, Stock Out, Transfer, Customer Return and Damage. Corrected transfer panel ID selector after verifying source markup. Commits `be79421` and `5664e63`.
- No backend/database/business logic changes. Await latest CI for the two commits and inspect screenshots. Continue batch improvements across remaining screens; Dashboard and Sale stay unchanged.


### Handoff — consolidated UI review and wording cleanup — 2026-12-23
- Downloaded browser #419 screenshots and inspected Adjustment, Purchase, Transfer, Damage, Reports, Backup, Barcode and Suppliers. Screens have guided steps and page-specific helper rails. Contact sheet generated at `/mnt/data/shekh-final-audit/design-review-contact-sheet.jpg` for current-turn review only; no sandbox link unless path remains verified in active session.
- Replaced user-facing internal database wording in index and renderer messages. Commits `f5d24ba`, `c4e58e3`.
- Browser #419 passed. Latest browser #420/#421 and Windows #1806/#1807 still running. Windows #1804 failed automated tests; inspect latest build result and failure logs before claiming branch health.
- Preserve Dashboard/Sale. Next: wait latest CI, review any failures, final batch screenshots and continue pending pages. No installer until major milestone/request.


### Handoff — approved premium design implementation — 2026-12-23
- User approved the multi-page visual proposal. Implemented a shared premium purple/white design system across operational pages in `index.html`, commit `9ef4a9b581dcbef14d9ed2e9895f552669bcb949`.
- Scope: sidebar, page hierarchy, forms, buttons, tables, KPI cards, contextual workflow guide rails for core stock operations, responsive behavior, plus styling for product/category/add-product pages. Dashboard and approved Sale are excluded and unchanged.
- No backend, DB schema, business actions, permissions or form IDs changed. Check CI for this exact commit and inspect screenshots across all pages before acceptance. No installer until user asks or major milestone.


### Handoff — consolidated UI screenshot audit and polish — 2026-12-23
- Browser #424 passed on `1cd2473`; downloaded artifact and inspected all 21 page screenshots. Full-size Purchase, Product List, Categories and Reports reviewed.
- Removed old decorative sidebar glow and cleaned user-visible DB jargon in operational status strings. Commits `6061fb5`, `ae770ca`.
- Browser #427 and Windows #1813 currently in progress for sidebar cleanup; latest copy commit needs CI. Windows #1808 failed because a test asserted previous purchase checklist wording; compatibility declaration added in `45e6f6d`, browser #425 passed. Need final Windows pass and inspect newest screenshots before accepting.
- Dashboard/Sale untouched; no DB/business logic/permission/form IDs changed.


## Session handoff — 25 December 2026 (owner-approved design and accounts scope)

- Work only on desktop-foundation; keep main untouched.
- Owner approved premium purple/white consistent styling for every operational page, with Zoho Books + Vyapar + Khatabook + TallyPrime/Marg ERP + myBillBook as references. Dashboard and Sale are approved exceptions and must not be redesigned. Earlier all-pages workspace styling is already implemented; review latest screenshots and CI before calling it accepted.
- Owner approved separate Customer Accounts and Supplier Accounts. Customer Accounts requirements: sale-linked partial dues; direct udhaar entry without sale; direct receive-payment entry without sale; opening balances/advances; partial payments; due dates; payment modes/references; customer ledger and statements; outstanding/overdue reports; shop-wise scoping; clear source links. Direct entries must not create sales/invoices or affect inventory. Keep customer receivables and supplier payables fully separate. Do not claim implementation until verified in source/schema/tests.
- Current engineering priority remains stabilizing latest Windows CI and completing UI verification. CI #1814 (run 51319048637) had 410/411 pass; sole failure was a stale text assertion in tests/ipc-contract.test.cjs for Sales History. Updated the assertion to current text in commit a957c74129d656dfb59e173e3f363101db24a718; await/check CI for this exact commit. No app behavior was changed by that fix.
- Next: (1) inspect CI for a957c741...; (2) if green, audit current customer/sale payment schema + services + IPC + renderer and define gap; (3) implement customer ledger safely with migrations, atomic/idempotent sale-linked balances and separate direct entries/payments; (4) add regression and E2E tests; (5) run Windows CI and inspect screenshots; (6) update these three project records after each meaningful batch.
- Physical PC/scanner/printer/second-drive/LAN tests remain Owner-deferred. No installer for this small fix. Preserve all existing business data and approved Dashboard/Sale layouts.


### Customer Accounts implementation kickoff — verified gap (25 December 2026)
- Customer master exists in migration 014, but a customer receivables ledger is not implemented/verified. Current sale records save customer name/phone snapshots and payment method/reference, but no actual received amount field or normalized customer_id link was found in the reviewed create-sale flow. No direct customer udhaar/payment IPC methods or dedicated normalized Customer Accounts page were found in the reviewed preload/main/renderer paths.
- Build this as a real ledger, not a fake sale or a derived guess: sale-linked unpaid amount, direct udhaar without sale/stock changes, direct receipt without sale creation, partial receipts, advances, opening balances, due dates, notes/reference, source-linked statements and outstanding reports. Keep supplier accounts entirely separate.
- Before schema changes, finish a full audit of existing sales, returns, payment-method UI, customer master identity and legacy data. Then design a migration and transaction service with integer minor units, atomicity, idempotency, audit events, permission/location scoping and tests. Never rewrite historical invoices or assume existing payment method equals amount paid.
- Test-only stale assertion fix commit a957c74129d656dfb59e173e3f363101db24a718 is running in Windows CI #1815 / run 51656707698; check its result before next code batch.


## Exact continuation checkpoint — 25 December 2026
- Work branch: `desktop-foundation`; latest code commit: `8504e7967a6766c7f20dbd4001e3931bdac48c05`. Keep `main` untouched.
- Approved design lock: Dashboard and Sale pages remain exactly as approved. All other operational pages follow the approved premium purple/white workspace style. Customer Accounts is a separate module from Supplier Accounts.
- Previous test-fix CI #1815 / run `51656707698` passed 411/411 application tests, 1/1 licence fixture, 29/29 encryption tests and all Windows build/recovery/native/DPAPI steps.
- Current Customer Accounts backend CI #1816 / run `51657479411` is IN PROGRESS. Check its exact result before claiming the new schema/service/tests pass.
- Added schema v39 / migration 039, dedicated customer_account_entries ledger, customerAccounts service, trusted IPC/preload methods and tests/customer-accounts.test.cjs. The new service is owner-only. Direct udhaar and receipts do not create sales or stock movements; overpayment requires explicit advance confirmation; shop filters preserve location-specific balances.
- UI and sale integration are not complete. Do not mistake the backend foundation for a finished Customer Accounts module. Next: (1) poll CI #1816; (2) fix any regression and rerun full Windows CI; (3) implement Customer Accounts navigation/page in the approved operational style; (4) add browser E2E/screenshots; (5) integrate new-sale credit and received amounts with ledger atomically, including partial receipts and return/refund linkage. Do not infer old payments from payment method or rewrite old invoice snapshots.
- No Dashboard or Sale renderer files changed in the backend commit. Preserve them during all next work.
- Physical PC acceptance W01–W12 remains deferred; do not ask Owner to begin testing. No installer is needed for this backend batch.


## Exact continuation checkpoint — 25 December 2026
- Work branch: `desktop-foundation`; latest code commit: `14466729543b85e945ec75b56bb6fce1b04205a3`. Keep `main` untouched.
- Preserve Dashboard and Sale page layouts exactly. Sale renderer was not changed; only backend Credit / Due behavior was added. All other operational pages follow the approved premium purple/white workspace design.
- CI #1815 / run `51656707698` passed 411/411 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests and all 22 Windows build/recovery/native/DPAPI gates.
- Schema v39 Customer Accounts foundation: migration 039, owner-only customer account service, trusted IPC/preload and regression tests. Direct Udhaar, receipt and opening balance are separate from supplier accounts and don't change sales/stock.
- Customer Accounts page/navigation and browser-safe demo notice are implemented. Browser smoke #431 and #432 passed and screenshots reviewed. Demo mode hides all real financial entry forms.
- Credit / Due sale integration is committed: require customer name/mobile, link/create customer, attach sales.customer_id, and create one invoice-referenced receivable in the same transaction as the sale. Partial payments are entered in Customer Accounts; current ledger reduces total customer balance, not invoice-level allocation.
- CI #1821 / run `51658985936` validates schema v39 tests, renderer script list and legacy migration fixtures. CI #1822 / run `51659325054` validates Credit / Due integration. Both are IN PROGRESS at this checkpoint. Inspect exact results before claiming success.
- Next: (1) poll #1821 and #1822; (2) fix any failed tests; (3) add customer return/refund credit entries and safe payment allocation; (4) add due/overdue aging and statement export/print; (5) final screenshots and docs update. Keep Dashboard and Sale layout untouched.
- Physical PC acceptance W01–W12 remains Owner-deferred. Do not ask the Owner to test yet. No installer is needed for this incremental batch.


## Exact continuation point — 25 December 2026
- Branch: `desktop-foundation`; latest code at this checkpoint: `3d9b48567216cb8cadb0bf67e2dd906cfafe6185`. Keep `main` untouched.
- Dashboard and Sale page section markup remains identical to the approved version. Do not change their layout or theme.
- Windows CI #1823 / run `51659669686` is fully SUCCESS: 420/420 app tests, 1/1 licence fixture, 29/29 encrypted-storage checks and all Windows build/upgrade/recovery/native/DPAPI gates.
- Customer Accounts includes schema v39, dedicated receivables ledger, owner-only service/IPC, UI, direct udhaar, receipt, opening balances, shop-specific balances, Credit / Due sale linkage and partial receipt entry.
- Customer statement Print and CSV Export are integrated; formula-like values with leading whitespace are escaped, UTF-8 BOM is included, and cached statements are invalidated before refresh. Browser smoke #439 passed and screenshots were reviewed.
- Windows CI #1838 / run `51660791455` completed SUCCESS: 424/424 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities, installer upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite and DPAPI. Browser smoke #439 passed.
- Next: (1) design and implement invoice-level payment allocations (FIFO within the same shop/location; unapplied excess remains advance); (2) link customer returns/credits to originating sale and distinguish cash refunds; (3) add due/overdue aging; (4) complete customer edit/archive and legacy reconciliation. Preserve Dashboard and Sale layouts.
- Physical PC acceptance W01–W12 remains Owner-deferred. Do not ask for PC testing yet; no installer should be sent for this incremental batch.


## Exact continuation checkpoint — invoice-level customer payment allocation (25 December 2026)
- Active branch: `desktop-foundation`; current head at checkpoint `e927653f4f831231fa7c7999d32cb944394aab1f`. `main` must remain untouched.
- Preserve Dashboard and Sale pages exactly. Renderer `renderer/app-ui.js` is byte-for-byte unchanged against pre-allocation baseline `3d9b48567216cb8cadb0bf67e2dd906cfafe6185`.
- Implemented schema v40 / migration 040 allocation table; FIFO receipt allocations; location-specific allocation; unapplied advances; original-sale return credit allocation; invoice balance trusted API and Customer Accounts table.
- Tests added/expanded for FIFO partial receipt, idempotent replay, per-invoice totals, shop scope, advance and return credit. Older v39 schema expectations and IPC count were updated; earlier CI exposed stale test assertions and one malformed test commit, all corrected in subsequent commits.
- Latest Windows CI: run `51663936613` IN PROGRESS. Latest browser smoke: run `51663936536` IN PROGRESS. Poll these exact runs and inspect logs. Do not claim success or release readiness until green.
- Next: fix any latest CI/browser failures; add explicit return tests for unpaid, partially paid and already-paid invoices; inspect return-credit excess behavior and statement display; then review final diff and write exact CI evidence into roadmap/audit/handoff.
- Do not send an installer for this incremental work. Owner has deferred physical PC acceptance W01–W12; do not ask for it yet.


## Active work — Customer invoice allocations (25 December 2026)
- Branch: desktop-foundation; live work at schema v40. Re-fetch branch head before edits. main remains untouched.
- Implemented allocation ledger migration, FIFO receipt allocation, shop-specific scope, all-location receipt behavior, unapplied advance handling, idempotency, rollback safety, sale-return credit allocation to the original invoice, trusted invoice-balance API and Customer Accounts invoice table.
- Added tests for partial FIFO, replay, location scope, all-location settlement, excess advance and rollback. Return-credit aggregate preservation test added.
- Browser smoke #439 / run 51663936536 passed on app commit e927653f4f831231fa7c7999d32cb944394aab1f. Dashboard and Sale renderer remain unchanged.
- Latest Windows failure was caused by encrypted migration fixture still expecting schema v39. Updated security-prototype/plaintext-migration-check.cjs to expect v40 in commit 0968b39724226aa1020172692118c00e52944e26. Windows CI run 51665392991 is running; check its job/logs before claiming completion.
- Next: resolve remaining Windows CI failures, confirm browser smoke on final app commit if application code changes, then update exact test counts and close plan. Do not issue installer until full Windows workflow passes. Do not begin physical W01–W12 until Owner resumes.


## Verified handoff — Customer invoice allocations, 25 December 2026
- Current branch: `desktop-foundation`; re-fetch live HEAD before edits. Latest Windows-tested application SHA: `0968b39724226aa1020172692118c00e52944e26`; current branch head after checkpoint docs: `3e2f3b6605e909dac2de1d593195b75f72fa6f3c`. Changes after the tested SHA are documentation-only. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Windows CI #1878 / run `51665392991`: SUCCESS, 22/22 steps; 431/431 app tests, signed licence fixture 1/1, encrypted-storage tests 29/29, zero known dependency vulnerabilities. Installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and Windows DPAPI checks passed.
- Browser smoke #443 / run `51663936536`: SUCCESS for Customer Accounts UI build. The post-smoke application change was backend-only FIFO/validation; UI static checks passed in Windows CI.
- Customer Accounts schema v40 includes FIFO receipt allocation, shop-scoped/all-location settlement, excess advance, idempotency, atomic rollback, original-invoice return credits, owner-only invoice balance API and invoice balance table.
- Dashboard and Sale are locked and their shared renderer `renderer/app-ui.js` is unchanged. Do not alter either unless Owner explicitly asks.
- No installer distribution for this incremental milestone. Physical W01–W12 acceptance remains deferred; do not claim scanner, printer, LAN, second-drive backup or real shop-PC validation.
- Next software-only task: continue the remaining core Windows release audit / unresolved non-blocking Customer Accounts statement allocation-reference polish; do not start Android, Repairing Workspace or commercial licensing until current Windows core is closed and Owner authorizes the next phase.


## Latest continuation — customer statement allocation references (25 December 2026)
- Latest verified milestone remains schema v40 / CI #1878 / run `51665392991` on `0968b39724226aa1020172692118c00e52944e26`: 431/431 app tests, 1/1 signed offline licence fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities and Windows installer/recovery/native SQLite/DPAPI gates passed.
- Follow-up polish now returns allocation references for customer credit rows and shows invoice/reference + applied amount + location in the Customer Statement UI and CSV export.
- Commits: `593c6197b57c317dafe529e11b16b1ccc6e7b70e`, `964e2f251b18f861bdf9aaed0c86e17eed7724f2`, `db0520689bd766ef4109fc4e344e05f737490f5a`, `7790b728bf4b289bdd60b7fc9b847c7f09f33124`, `0cecd98679241e1fe135872886605692563387e0`, `0e8fd3ded181de6693f5fa001267502230fb1e7c`.
- Verification status: pending. Connected GitHub Actions lookup returned no workflow runs/statuses for these commits. Do not claim these changes pass until the focused tests and full Windows CI are run and inspected.
- Next: obtain CI for the current branch head; review/fix any failures; continue final software-only core audit. Dashboard/Sale remain locked and `main` untouched. Physical W01–W12 remain Owner-deferred.


## Next feature backlog — Product supplier/batch history (25 December 2026)
- Owner approved adding supplier provenance to Product Details. A single product may have multiple purchase batches from different suppliers; show each batch separately with supplier, purchase/reference number/date, batch number, original and remaining quantities, and purchase rate subject to Owner/staff permissions.
- Preserve source supplier/purchase lineage across godown/shop transfers; do not relabel transfers as purchases. Define return/replacement/damage/adjustment behavior and show depleted batches in historical records.
- For opening/legacy batches without trustworthy supplier linkage, display Legacy/Unknown or source type; never fabricate a supplier. Add reliable backfill only when evidence exists.
- This is approved backlog scope, not yet implemented. Begin after the active statement allocation-reference follow-up passes full verification, unless Owner reprioritizes. Keep Dashboard and Sale designs locked.


## Supplier/batch history — technical discovery checkpoint (25 December 2026)
- Roadmap feature approved and recorded in Master Roadmap + Audit Register. It is backlog scope and should be worked after the current Customer Accounts verification is green, unless the Owner reprioritizes.
- Confirmed data path: `purchases.supplier_id/supplier_name` -> `batches.supplier_name/reference_id` (purchase ID) -> `purchase_items.batch_id`. Purchase creation already creates one batch per purchase line, so one product can naturally have multiple supplier batches.
- Confirmed gaps: active-batch API omits supplier/purchase fields; transfer layer JSON currently preserves cost/selling-price only and transfer-received batches lose original supplier/purchase lineage; renderer product cards currently show Edit but no dedicated product details/history surface in inspected code.
- Implementation plan: permission-safe Product Details API and UI; multi-supplier + historical/depleted batch timeline; carry original source batch/purchase/supplier identifiers through transfer layer JSON and received batches; backward-compatible handling for old transfers; clear Legacy/Unknown labels when provenance is absent; regression tests for multi-supplier, partial depletion, partial transfer, return/damage and staff cost redaction.
- Do not start schema migration until the transfer lineage model and backward compatibility are tested. Purchase costs remain owner/permission restricted. Dashboard/Sale unchanged; `main` untouched.


## Latest handoff — 25 December 2026 (verified closeout)

- Repository: `Aabidshekh/Shekh-stock`; work branch: `desktop-foundation`; latest app/UI SHA: `b82ad125dc88236acf5506f42da0827ad233c93d`. Never modify `main`; it remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Schema v42. Windows CI #1902 / run `51788000285` SUCCESS: 437/437 app tests, 1/1 signed licence fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities, Windows installer/upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI all passed. Browser smoke #452 / run `51788000229` passed.
- Completed software work: Customer Accounts invoice allocation, statement references, returns credit, due ageing, edit/archive/restore; Product Supplier & Batch History; supplier lineage across transfers, returns, damage and replacements. Product history purchase rates remain Owner-only; staff are shop-scoped. Legacy unknown sources are never guessed.
- Dashboard and Sale layouts remain protected and unchanged.
- **Next task: Owner PC acceptance W01–W12.** Install the test build on the intended Windows PC(s); verify first-run Owner setup, staff/shop access, shop/godown stock totals, real purchases/sales/returns/transfers, barcode scanner/printer, LAN, backup to the second drive, restore and upgrade/reinstall/uninstall data preservation. Record PASS/FAIL evidence; do not infer physical success from CI.
- The user wants PC testing completed before future features. Android, Repairing Workspace, iPhone and multi-business remain FUTURE and must wait until PC acceptance.
- Owner-only commercial blockers remain separate: repository privacy, Authenticode certificate/signing secrets, production licence policy/key custody and final pricing. The uploaded CI installer is unsigned and only an Owner test artifact.


## Operational UI reference-matching work — 26 December 2026

- Owner confirmed to continue the 16-screen operational UI redesign against the approved image `Shekh Stock Operational UI Design Board.png`.
- The design board is the visual source of truth for all 16 operational screens. The image may be scaled/reflowed for the actual Windows window, but typography, card/layout composition, spacing rhythm, controls, colors, borders, shadows, icons, tables and visual hierarchy must remain reference-consistent.
- Default Electron window is 1440 × 900 CSS px; minimum is 1024 × 700. Use 1440 × 900 at 100% display scaling as the primary screenshot baseline.
- Dashboard and Sale / Invoice remain locked; do not change their visual design. Continue only on `desktop-foundation`; keep `main` untouched.
- Added `docs/OPERATIONAL-UI-REFERENCE-MATCH.md` with the 16-screen mapping, screenshot acceptance checklist and initial discrepancy.
- Browser Smoke #468 artifact (run `51915651803`, commit `97c41a9`) was downloaded and inspected. It passes navigation smoke, but does not prove pixel parity.
- First confirmed visual discrepancy: Product List currently stacks Current Stock, Manage Products, Batch Cost Stock and Inventory Overview as separate tall panels; reference tile #1 is a compact product-list workspace. Resolve by organizing capabilities in their correct dedicated screens or reference-consistent secondary access, without deleting functionality.
- Purchase / Supplier / Stock Transfer / Stock Out / Adjustment / Customer Return / Damage have recent compact layout work, but must still be compared against their individual reference tiles and cannot be called pixel-matched yet.
- Next: audit all 16 current screenshots against their corresponding reference tile, then implement targeted page-by-page layout corrections. Preserve all business logic, IDs, permissions and data contracts; save screenshot evidence for each pass and run full Windows CI plus Browser Smoke after changes.


## Operational UI progress update — 26 December 2026

- Barcode tab workflow regression corrected in browser smoke test: test now activates Generate Missing Barcode tab before clicking the action. Browser Smoke #473 passed on afed603.
- Add Product desktop layout compacted in da1db77; Browser Smoke #474 passed and screenshot inspected. Fields, IDs, validation and save workflow were preserved.
- Product List desktop layout refined in adecf37: Manage Products and Price-wise Batch Stock are paired side-by-side; Inventory Overview remains full-width. Category tiles refined in 2a6a1e7 with larger icons and three-column desktop grid.
- Latest branch HEAD at handoff: 2a6a1e7830ff0258357a5f529c10c1706ecd0f3f.
- Windows CI #1922 passed on 9d1a194. Windows CI #1923 / #1924 / #1925 and Browser Smoke #475 are running or queued; re-check actual run conclusions before claiming the latest batch is validated.
- Fresh screenshots from Browser Smoke #474 were reviewed. Add Product compact spacing is visible. Product List screenshot was in the filtered search-results state; inspect the unfiltered category-card state from the latest smoke artifact before accepting tile styling.
- Next: verify latest Windows CI and Browser Smoke artifacts, then continue the 16-page visual audit. Do not change Dashboard or Sale / Invoice. Keep all stock, IMEI, batch, permissions and ledger logic intact; main untouched.


## Latest operational UI checkpoint — 26 December 2026

- Product List grid regression found by Browser Smoke #476/#477: inactive Product List grid was overriding navigation visibility and shifting Transfer page content. Fixed with explicit active/inactive selectors in b66d11a5f8c1ed4652a9a8fe189e0740d4618c1e.
- Browser Smoke #478 (run 51921855632, b66d11a) passed. Fresh Product List screenshot reviewed: Manager Products and Price-wise Batch Stock now share a row; Inventory Overview remains full width. Search was populated in the test fixture, so category tile layout needs an unfiltered screenshot check.
- Windows CI #1925 (run 51921855625, b66d11a) still in progress at this checkpoint. Older Windows CI runs #1923/#1924 are also running; check their conclusions before marking full Windows validation complete.
- Latest code commit at this checkpoint: b66d11a5f8c1ed4652a9a8fe189e0740d4618c1e. Main remains untouched; Dashboard and Sale / Invoice are unchanged.
- Next: verify Windows CI, inspect unfiltered Product List categories, then continue visual audit and targeted correction of remaining operational pages.


## Purchase UI and latest test checkpoint — 26 December 2026

- Browser Smoke #479 (run 51922374916, commit 51d713b) passed after Purchase layout CSS updates. The captured Purchase screenshot still resembles the previous single-column form; likely the smoke sequence had switched out of desktop mode before capture. Do not call the Purchase grid visually accepted yet; capture it in desktop mode or verify computed styles.
- Conditional Purchase IMEI / quantity wrappers must continue respecting their inline visibility state; CSS overrides were corrected to avoid forcing those wrappers visible.
- Windows CI #1925 (run 51921855625, commit b66d11a) passed. Windows CI #1926 (run 51922374932, commit 51d713b) is still in progress. Earlier CI runs for 2a6a1e7 / adecf37 / da1db77 remain queued/in progress; check outcomes when practical.
- Current code HEAD at checkpoint: 51d713b52fabd415b8b8d59e1b1c2253942e5549. Browser smoke passed; latest Windows CI not yet confirmed. Dashboard/Sale unchanged; main untouched.

## Latest Purchase layout fix — 26 December 2026

- Purchase form CSS conflict isolated: a shared high-specificity operational form selector was overriding the earlier four-column Purchase rule.
- Added a Purchase-only higher-specificity override in commit 194407ce71d59c90ee19fd2871e09482d35a8a2b; no form IDs, data contracts, validation, or stock workflows changed.
- Added a Browser Smoke assertion for the actual computed grid. Browser Smoke #481 (run 51925054914) passed and reported four columns at a 1440px viewport (118px / 264.5px / 118px / 264.5px). Fresh Purchase screenshot was reviewed and confirms the corrected layout.
- Windows CI #1930 (run 51925054896) was still running at checkpoint; check its conclusion. A follow-up smoke-only workflow commit may update the branch after this note.
- Next: continue Supplier and remaining operational page audits; preserve Dashboard/Sale and keep main untouched.

- Follow-up verification: Windows CI #1930 (run 51925054896, commit 194407c) completed SUCCESS, including Windows installer, upgrade/reinstall/uninstall, Owner recovery, encrypted SQLite and DPAPI checks. Browser Smoke #482 (run 51925302241, commit ddb278a) passed after removing verbose CSS diagnostics while retaining the four-column assertion.
- Supplier page screenshot from Browser Smoke #482 was reviewed: supplier creation and payment panels align side-by-side, with supplier list, account summary and ledger below. Continue the remaining page-by-page audit; do not change Dashboard/Sale or main.


## Session continuation checkpoint — 26 December 2026

- Working branch: desktop-foundation. main untouched. Preserve Dashboard and Sale / Invoice approved designs.
- Last fully verified earlier baseline: Windows CI #1933 (run 51938066917, fae68c1) passed all tests including installer, upgrade/reinstall/uninstall, first-run Owner recovery, encrypted SQLite/WAL/wrong-key/backup and DPAPI. Browser Smoke #487 (run 51938066957, fae68c1) passed.
- Sales History range filter implemented (From Date / To Date, inclusive) and screenshot reviewed in Browser Smoke #490 (run 51940268569, 111a911); Browser Smoke #490 passed. The UI is present on the SQLite Invoice History panel; existing dashboard single-day date filter is retained.
- Stock Out scan-first UI and resolver implemented. Batch barcode selects exact batch, product barcode selects FIFO, 15-digit IMEI selects exact mobile. No stock mutation occurs until submit. Added browser-smoke assertions for all three cases; Browser Smoke #493 (run 51940663549, e3b8937) passed. Screenshot reviewed.
- Stock Adjustment Current Stock / Adjustment / New Stock preview added using getInventoryOverview; live preview refreshes on location/product/direction/quantity changes. Commits a27ad7650f5530698fb2bbd32eff91eacc56e805 and 8efed61691483fd6629851cb9f5f9b3c327333b2.
- Current audit note commit: 7f5dbb7e246d5b04ebaee53da4b5867a0f6321e1. Latest code commit before this doc-only update: 8efed61691483fd6629851cb9f5f9b3c327333b2.
- Pending validation at checkpoint: Browser Smoke #494/#495 and Windows CI #1939/#1940 for adjustment preview; check latest run statuses, inspect the final Stock Adjustment screenshot, and only then update this checkpoint with verified results.
- Remaining visual audit: Stock In, Stock Transfer, Stock Adjustment, Purchase Return, Customer Return, Customer Accounts, Reports/Inventory Overview, Sales History, Staff & Settings/Backup. Stock Transfer, Purchase Return, Customer Return, Reports and Customer Accounts screenshots exist; further reference matching remains. Do not call any page pixel-perfect without side-by-side comparison.
- Do not ask for PC testing yet. Finish software-only audit first. User expects continuing work after saying OK, but no work/monitoring runs autonomously after this session ends.


## Reports navigation verification checkpoint — 26 December 2026

- Reports anchor navigation was visually unstyled in Browser Smoke #498 because the original CSS depended on the installed desktop-mode body class. Added shared base pill styling in code commit 5e8dfc35f190de02a41a7dc339a48d5d953e78a0.
- Browser Smoke #499 (run 51951101270) passed on 5e8dfc3. Fresh screenshot reviewed: all four report links are now purple pills and the report workspace remains intact.
- Windows CI #1943 (run 51941395331, commit 3008fcf) passed. Latest Windows CI for 5e8dfc3 (run 51951101289) was still in progress at this checkpoint; poll it before declaring this latest code commit Windows-validated.
- Customer Accounts demo screenshot is explicitly a preview and does not expose customer financial records; renderer/customer-accounts-ui.js gates those records behind Owner access and the installed Windows database APIs. Actual ledger/receipt behavior still needs Windows-runtime validation.
- Settings screenshot contains Typing Preferences and Staff Accounts; Backup & Restore is a separate sidebar page. Category Management screenshot shows 14 categories including those with zero linked products. Product List screenshot remains search-filtered; unfiltered category tile state is still unverified.
- Current code HEAD: 5e8dfc35f190de02a41a7dc339a48d5d953e78a0 on desktop-foundation. Documentation commit follows separately. main untouched; Dashboard and Sale / Invoice unchanged.
- Next: finish latest Windows CI, continue the remaining operational audit (Stock In, unfiltered Product List, Customer Accounts desktop data, Sales History and Staff/Backup), then update the checkpoint. Do not start PC acceptance W01–W12 until software-only audit is complete.


## Consolidated operational page batch — 26 December 2026

- Code branch desktop-foundation; latest code commit d355c0478991ff64f527dd413fe911abc4f45610. main untouched. Dashboard and Sale / Invoice design locked.
- Stock In receiving form presentation refined; Windows runtime screenshot shows the normalized Purchase / Stock Receiving workflow.
- Purchase Return and Customer Return history panels moved after their new-entry workspaces; all existing IDs and handlers retained.
- Product List unfiltered category tiles fixed: shared purple action-button styles now exclude product-category-card. White cards with readable text and purple accents; all 14 categories including zero-stock categories shown. Browser Smoke #508 passed explicit computed-style contrast assertion.
- Browser Smoke #508 (run 51956266597) passed. It captures every operational section, including Stock In, Transfer History and Stock Out History, and checks 1024×700 minimum desktop viewport for horizontal overflow and single active page. Screenshots reviewed for Product List categories, Stock In, Purchase Return, Customer Return, Settings and Backup.
- Windows CI #1950 (run 51956266704) passed automated tests, offline licence fixture, encrypted SQLite/WAL, wrong-key rejection and backup checks. At checkpoint, previous-version installer/build and upgrade/reinstall/uninstall, Owner recovery, Electron native module and Windows DPAPI checks remain in progress. Poll this run before calling the batch fully Windows-validated.
- Known remaining reference gap: Supplier Accounts still uses the existing forms/list/summary/ledger stack rather than the reference's supplier directory + selected ledger/batches composition. Customer Accounts browser preview is intentionally data-gated; real ledger/receipt UI needs installed Windows app validation. No pixel-perfect certifications issued.
- PC acceptance W01–W12 remains deferred until software-only audit is complete. Continue from these exact branch and run refs; do not ask user to repeat requirements.


## Final verification result — 26 December 2026

- Browser Smoke #508 (run 51956266597, code SHA d355c0478991ff64f527dd413fe911abc4f45610) SUCCESS. All operational pages captured; unfiltered Product List categories are light cards with readable dark labels; 14 zero-stock/stock categories persist. Minimum desktop viewport 1024×700 checks passed for overflow and one active section.
- Windows CI #1950 (run 51956266704, same code SHA) SUCCESS. All steps passed: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron encrypted SQLite native module, Windows DPAPI safeStorage and installer artifact upload.
- Consolidated operational UI batch is browser- and Windows-CI-green. Exact pixel-match count remains 0; no page is certified pixel-perfect. Supplier Accounts still differs from the reference directory + selected ledger layout; Customer Accounts actual ledger/receipt rendering requires installed Windows app validation.
- Code branch desktop-foundation, code HEAD d355c0478991ff64f527dd413fe911abc4f45610; docs-only commits follow. main untouched; Dashboard and Sale / Invoice unchanged. PC acceptance W01–W12 remains deferred until remaining software-only visual/runtime audit is complete.

## Supplier Accounts UI continuation — 26 December 2026

- Working branch: `desktop-foundation`; never modify `main`. Preserve the approved Dashboard and Sale / Invoice layouts.
- Supplier Accounts now uses a left directory column and a right account workspace: Add Supplier and Supplier List remain on the left; Record Supplier Payment, Supplier Account Summary and Supplier Ledger / Purchase History are on the right. At widths below 851px, the page returns to a single column.
- Existing supplier form IDs, payment form IDs, list/summary/ledger APIs and business logic were not changed. The supplier directory hides only the optional Address table column in the narrow left rail; supplier details remain in the saved supplier record.
- UI change: `faed7274dba43b216d4f9a65fddb4f819e0499ba`. Browser smoke assertion commit: `6a40b48a2c367a41b915c69d4bab32afd0145f94`.
- Browser Smoke #510 / run `51958648086`: SUCCESS. The new assertion confirms the directory stays in the left 275–360px rail and the payment, summary and ledger panels remain to its right. Screenshot reviewed from artifact `17916575052`; layout is clean at 1440px.
- Browser Smoke #509 / run `51958600633`: SUCCESS for the preceding CSS commit.
- Windows CI #1951 / run `51958600632` is still IN PROGRESS at this checkpoint. Do not claim the new batch is Windows-CI-green until all installer, encryption, recovery, native SQLite and DPAPI steps finish successfully.
- Customer Statement allocation-reference polish remains part of the current app tree: credit rows show the invoice/account reference, applied amount and location in the UI and CSV. The prior handoff recorded its focused verification as pending; the current Windows test run must be checked before closing that item.
- Next: poll Windows CI #1951; if green, continue detailed supplier visual comparison and Customer Accounts installed-Windows runtime validation. Do not claim Customer Accounts financial data was validated by the browser preview. PC acceptance W01–W12 remains deferred.

## Supplier Directory form sizing correction — 26 December 2026

- Supplier Accounts layout is now arranged as a left directory / right account workspace. The left rail contains Add Supplier and Supplier List; the right contains Record Supplier Payment, Supplier Account Summary and Supplier Ledger / Purchase History.
- A new smoke assertion initially caught that the supplier contact inputs remained only 82px wide because a shared form-grid rule still constrained the legacy Add Supplier form. Interim Browser Smoke runs #512–#516 exposed this; the regression was not waived.
- The Supplier contact form now uses a stacked full-width layout inside the left rail. The markup applies a narrow, explicit form layout; field IDs, submit handler, validation and supplier APIs remain unchanged.
- Final markup fix: `5145f4efe79ed0ee7a8dd3d6a6ba12a97f118da3`. Browser Smoke #517 / run `51960292272`: SUCCESS. Its assertion checks the supplier-name input is at least 180px wide as well as confirming the left/right workspace geometry. Screenshot artifact `17916642656` reviewed; all Add Supplier fields are now full-width and readable.
- Windows CI #1951 / run `51958600632`, #1952 / `51959140345`, #1953 / `51959387253`, and #1954 / `51959623118` completed SUCCESS. Latest Windows CI #1955 / run `51960292393`, on the final inline-form markup fix, is still IN PROGRESS; verify it before closing this batch.
- Customer Statement allocation-reference code remains in the app tree and is included in the current Windows automated test run; actual Owner-session rendering against the installed Windows database still requires Windows runtime validation.
- Next: poll CI #1955; clean temporary smoke diagnostics if any remain; continue remaining operational reference comparison and installed-Windows Customer Accounts validation. No pixel-perfect certification yet. Dashboard and Sale remain locked; `main` untouched; physical W01–W12 remain deferred.


## Master 16-page reference-board batch restarted — 27 December 2026

- User confirmed: complete all operational page design work as one consolidated batch without asking for repeated OK approvals. Continue safe work in the active session; do not claim background work after the session ends.
- Reference master: Library image Shekh Stock Operational UI Design Board.png (4×4, 16 operational screens). Additional Product List category-view reference is Shekh Stock Category View Designs.png. Dashboard and Sale/Invoice are explicitly locked.
- Latest baseline before this batch: branch desktop-foundation, code HEAD d69c90e5b57ceb92fcd370d032e0b75d0516027e. main remains untouched.
- Downloaded and reviewed Browser Smoke #518 artifact 17917186457: 25 full-page PNG captures, 1440px wide, variable heights. It provides current-state evidence but is not a fixed 1440×900 pixel-comparison set. No pixel-perfect certification from it.
- Fresh evidence: Product List and Add Product remain substantially taller/more segmented than their reference tiles; Purchase remains a staged single-product form rather than the compact line-item reference; Supplier Accounts still needs a selected supplier directory/ledger composition; operational stock/return/damage forms need page-specific compact layout comparison. Customer Accounts real financial data must be checked in installed Windows Owner session.
- First correction in this batch: Barcode & Print selected/unselected tab styling. Commit 03e32081e70993a8ed673b1b3c1bf6165643e751 makes inactive tab white/neutral and active tab purple, fixing the screenshot finding where both tabs appeared purple. Await fresh Browser Smoke + Windows CI before treating it as validated.
- Latest pre-batch checks confirmed: Windows CI #1955 / run 51960292393 SUCCESS; Browser Smoke #518 / run 51960547535 SUCCESS. These validate their respective prior SHAs, not the new tab-style commit.
- Next: verify workflows triggered by commit 03e3208; continue all-page fixed-viewport screenshot capture and page-specific corrections; update this handoff and the match register with actual SHA and test evidence. No pixel-perfect passes yet. PC acceptance W01–W12 remains deferred. Preserve all data/IDs/permissions/business logic and keep main, Dashboard and Sale/Invoice untouched.


## Owner design clarification and continuation checkpoint — 27 December 2026

- Owner clarified that generated reference-image dimensions may differ from the actual application. Treat the images as the source of truth for visual design and composition; adapt only overall page/workspace dimensions to the real Shekh Stock desktop viewport. Do not use image aspect ratio/canvas size as a reason to change the design. Match layout, hierarchy, typography, colours, card/control sizes relative to the workspace, icon scale, spacing, borders, shadows, tables and density. Use responsive adjustments only where required at smaller desktop widths.
- Scope is the full 16-screen operational reference board. Dashboard and Sale / Invoice are locked and excluded from redesign. Settings and Backup are separate app pages and both require their own comparison to tile 16. Preserve existing functionality, data, IDs, API contracts, permissions, purchase costs, stock batches, IMEI, supplier provenance, ledgers and audit trails.
- Current branch: desktop-foundation. Current code HEAD: 17a3df6e22df2701aa3e2b4cc5e9a4a3e1f357b0. main untouched.
- Browser Smoke #520 / run 52002016784: SUCCESS; artifact 17933221406 visually reviewed. Barcode & Print now shows exactly one active purple tab and one inactive white tab in the captured state. This is a focused fix, not full-page pixel-perfect acceptance.
- Windows CI #1957 / run 52002016762 was still running at this checkpoint. Poll to completion before claiming current HEAD Windows-validated. Windows CI #1956 / run 52001808493 SUCCESS applies to previous code SHA 03e32081e70993a8ed673b1b3c1bf6165643e751 only.
- Use fixed viewport captures 1440×900 and 1024×700 for page comparisons; keep the same fixture and selected shop. Full-page captures at variable heights do not count as pixel-match acceptance.
- Exact pixel-perfect count remains 0/16. Known major gaps: Product List density/sections; Add/Edit Product compact card layout; Purchase multi-line item table; Supplier Accounts selected supplier/batches interaction; compact Stock In/Out/Transfer/Adjustment/Return/Damage workspaces; Sales History and Reports geometry; Settings and Backup comparison; Customer Accounts encrypted Windows Owner-session ledger/receipt proof.
- Continue the entire operational page batch without asking for repeated approvals. At the next handoff, record each of 16 pages as Not started / In progress / Implemented / Smoke passed / Visual compared / Pixel-match accepted, with commit and evidence refs. Run consolidated browser and full Windows CI after the batch; update MASTER-PROJECT-ROADMAP.md, OPERATIONAL-UI-REFERENCE-MATCH.md and this file with exact SHAs, workflow run IDs, screenshot paths/artifact IDs, counts and blockers. Do not call a page pixel-perfect based on implementation or smoke alone.
- PC acceptance W01–W12 remains deferred until software-only audit is complete. Never claim work continues autonomously after this session ends.

- Additional safe test-harness improvement: commit 8ddedf8dcc40d347002d252af0ed20d089b60f60 updates Browser Smoke to save a fixed 1440×900 screenshot and a 1024×700 screenshot for every operational page, while retaining full-page captures and existing overflow checks. This enables the required visual comparisons in the next smoke artifact; its workflow run is pending.


## First compact reference-layout implementation batch — 27 December 2026

- Code commit `d5dbe26810dad8430a90b4eafddf000b15c52fc5` on `desktop-foundation`; main untouched.
- Browser Smoke #521 / run `52002787808` SUCCESS on the preceding workflow commit `8ddedf8dcc40d347002d252af0ed20d089b60f60`. Artifact `17932818968` provides 23 screenshots, with fixed 1440×900 and 1024×700 captures for each operational page.
- Reopened the original 4×4 operational board and the separate Product Category View Designs. Confirmed generated-image dimensions are not the target; page design/composition is the target, with only actual workspace dimensions adapted.
- First compact CSS pass on current code: Add/Edit Product becomes a single full-width card with compact four-column desktop fields; Purchase, Purchase Return, Stock Out, Transfer, Adjustment and Customer Return normalized workspaces receive a denser four-column layout; Product List category grid/summary sizing and shared panel/control/table density are tightened. Existing form IDs, handlers and data/business logic were left unchanged.
- Browser Smoke #522 / run `52013516149` and Windows CI #1958 / run `52013516152` are IN PROGRESS for code SHA `d5dbe26810dad8430a90b4eafddf000b15c52fc5`. Poll both and inspect artifact before treating the CSS pass as accepted.
- Do not call any page pixel-perfect yet: exact acceptance remains 0/16. Next: compare every #522 page at 1440×900 and 1024×700, fix any visual/test regression, then continue page-specific composition work. Keep Dashboard and Sale/Invoice locked; physical W01–W12 deferred.


## Latest continuation checkpoint — 27 December 2026

- Latest UI code commit: `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342` on `desktop-foundation`; `main` untouched. Follow-up narrows Product List categories to 4 columns on wide desktop, 3 on medium and 2 on narrow screens, matching the Category View reference more closely.
- Browser Smoke #522 / run `52013516149`: SUCCESS on previous UI commit `d5dbe26810dad8430a90b4eafddf000b15c52fc5`; artifact `17937781247` has 23 screenshots. Reviewed contact sheet and 1440×900 Product List, Add Product and Purchase captures.
- Findings: Product List category columns were too dense (5 instead of reference 4); corrected in latest commit. Add Product still needs more reference-faithful compact composition and product identity/icon layout. Purchase still needs a compact multi-item table composition; do not invent multi-line save behavior if underlying service does not support it. Continue all other pages individually.
- Windows CI #1958 / run `52013516152` remained in progress on earlier SHA; automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks passed; Windows installer build was running.
- Latest commit triggered Browser Smoke #523 / run `52014142842` and Windows CI #1959 / run `52014142801`; poll both and inspect #523 artifact.
- Pixel-perfect accepted: 0/16. Keep Dashboard and Sale/Invoice unchanged. Keep W01–W12 physical Owner PC acceptance deferred until software-only audit completes. Resume without asking user for another approval.


## Latest visual correction checkpoint — 27 December 2026

- Browser Smoke #523 / run `52014142842` SUCCESS on SHA `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342`; artifact `17938215465`, 23 screenshots at fixed 1440×900 and 1024×700 plus full-page images.
- Screenshot review found the prior 4-column category rule was being overridden by later CSS: actual screenshot still had 5 columns. New code commit `9a9604e90b796c53fc1a94a999fd487d4b41b4f5` places overrides at the final style boundary, enforces 4/3/2 category columns, and compacts Add Product to a 3-column desktop grid with tighter fields/section spacing. Fresh smoke is required to prove the correction.
- Add Product reference still has a product icon/identity composition that the present form does not fully reproduce; continue after confirming new geometry. Purchase service remains single-item per purchase; do not fake a multi-line invoice UI without transactional service support. Plan service/schema/tests before such a feature.
- Windows CI #1958 / run `52013516152`: SUCCESS on earlier SHA `d5dbe26810dad8430a90b4eafddf000b15c52fc5`. Windows CI #1959 / run `52014142801` still running on SHA `1ee89cbea1f1e6a23cbf2ad3c9d90648f28c2342`; first-run Owner recovery step was in progress.
- Pixel-perfect acceptance remains 0/16. New SHA requires fresh Browser Smoke and Windows CI; continue visual comparison for all pages. Preserve Dashboard/Sale and defer W01–W12.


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


## 2026-12-28 Windows installer completion + next-session resume checkpoint
- Branch: `desktop-foundation`. Latest application code SHA tested by this run: `7ba9e5e7991a28e4b741a48351640acdeef304b7`. Do not reset/replay this work. `main` remains untouched.
- Windows Installer workflow run `52251546686`: **SUCCESS**. Job `161583755725`; all 18 substantive steps passed, including automated tests, signed offline licence fixture round-trip, encrypted SQLite/WAL/wrong-key/backup checks, previous-version upgrade, installer build, upgrade/reinstall/uninstall smoke, first-run owner recovery, Electron native SQLite, and async safeStorage with Windows DPAPI.
- Installer artifact `18031754502` (`Shekh-Stock-Windows-Installer.zip`, 132,724,739 bytes) downloaded and archive inspected. It contains `Shekh Stock Setup 1.0.0.exe` (132,717,925 bytes). ZIP SHA-256: `4748812e779c3fc292a4107a01a046fc3f39ed6dd65ef31b12aa3bdc12fbdadd`; extracted EXE SHA-256: `8a417d6573db43962ed015ea90d7f51f9dd7a2ce594a3be901f5b399b1e8ec63`. CI build success does not establish Authenticode signing; do not call it production-signed. Artifact expires 2027-01-11.
- Lockfile artifact `18031864275`, `shekh-stock-package-lock`, SHA-256 digest `608e2f1e6204c4c12d976ad6152f3c99a1aa3fb3f2065ed7761f7068126ddff6`.
- Browser Smoke run `52251546718`: PASS; artifact `18033135188`. Product List grid verified at 4 columns / 1440×900 and 3 columns / 1024×700. Barcode/cart/IMEI/label-print smoke checks passed. This is not visual acceptance of all pages.
- Pixel-perfect acceptance remains `0/16`; Dashboard and Sale/Invoice remain locked. No owner PC testing requested yet.
- Next engineering task: complete the normalized SQLite Purchase entry UI's multi-line invoice support. Current `bindNormalizedPurchase()` submits only one `items:[{...}]` row even though the normalized purchase service accepts an items array. Add dynamic item rows, row-level product/type/quantity-or-IMEI/cost/selling/GST inputs, totals, barcode/IMEI scan routing, validation and atomic single-submit; add unit/integration/browser tests. Do not alter the legacy fallback form unless needed. Inspect existing service contracts and tests first; no cosmetic-only rows.
- Next chat must resume from this checkpoint and branch; do not repeat Product List CSS fix, browser smoke already inspected, or installer CI. First fetch current branch HEAD and workflow state, then work on multi-line Purchase. Preserve `main`, Dashboard and Sale/Invoice.
- Remaining release blockers: repository is public; Authenticode signing certificate/secrets; production licensing policy and Ed25519 key custody. Never describe unsigned CI artifact as signed release.


## 2026-12-28 Multi-line Purchase implementation checkpoint (verification pending)
- Application code on `desktop-foundation`: `c8afcc894fe4fffe5e8ce2d77c8a6ff7be19f089`. `main` remains at `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.
- Replaced normalized Purchase's single-item renderer with repeatable invoice lines. Each line has product selection, barcode/IMEI scanner, mobile IMEI capture, accessory quantity, unit purchase cost, selling price and GST. Added per-line subtotal/tax/total and invoice subtotal/GST/grand total. One idempotent submit sends all validated `items[]` together to the existing atomic SQLite purchase transaction. Cross-line duplicate IMEIs are rejected. Existing legacy fallback form, Dashboard and Sale/Invoice were not changed.
- Added `tests/purchase-multiline-ui.test.cjs`; test impact map selects it for renderer/UI changes. Updated browser smoke to verify product barcode selection, mobile IMEI scan, second line creation and invoice totals. Updated full-width Purchase line layout.
- Latest Browser Smoke run `52271830901` and Windows Installer run `52271830877` are **in progress**; do not claim PASS until completed. Earlier browser smoke attempts `52271386812` and `52271397730` failed because the old workflow scanner selectors were still present; the workflow test was subsequently updated. Latest run is the authoritative verification.
- Resume next: poll runs `52271830901` and `52271830877`; diagnose any failure from job logs. If green, inspect fresh Purchase screenshots at 1440×900 and 1024×700, then continue next operational page gap. Do not mark Purchase pixel-perfect without reference comparison.
- Prior installer success on SHA `7ba9e5e...` remains valid only for that earlier code; latest Purchase changes require current Windows CI result.


## 2026-12-28 Multi-line Purchase browser verification checkpoint
- Latest application SHA: `8889a455b2da3c09b8068c11edf0678806cd42aa` on `desktop-foundation`; `main` unchanged.
- Normalized Purchase now supports repeatable invoice lines with per-line product selection, barcode scan, mobile IMEI scan, accessory quantity, unit cost, selling price and GST. It calculates line/invoice subtotal, tax and grand total in paise and submits all validated `items[]` in one idempotent call to the existing atomic SQLite purchase service. Duplicate IMEIs across lines are rejected.
- Added `tests/purchase-multiline-ui.test.cjs`, updated `tests/ipc-contract.test.cjs` for the new renderer-owned scanner, and added Purchase test to impact map. Browser smoke validates barcode, IMEI, second line and invoice totals.
- Browser Smoke run `52273299102`: **PASS**, artifact `18039558710`, tested SHA `8889a455...`. Also fixed browser capture viewport to exactly 1440×900 and retained 1024×700 checks. Purchase screenshots reviewed; lines now stack full width. This is functional/browser smoke proof, not reference pixel-perfect acceptance.
- Windows Installer run `52273299239` on SHA `8889a455...` is still in progress; automated test suite has passed and upgrade installer build is running. Do not mark installer complete until job concludes.
- A previous run exposed stale scanner contract assertions and one test checking the wrong source file; both tests were updated. The browser test also exposed a block-scope bug in Purchase binder setup; fixed by moving row helpers to function scope. Latest browser run passes.
- Next: poll Windows run `52273299239`; if green, inspect artifact/metadata and update docs. Then next visual gap: Add/Edit Product reference requires left-side product icon preview; current form is compact 4-column and lacks this preview. Keep Dashboard/Sale locked. Pixel-perfect remains 0/16.


## 2026-12-28 Add Product live preview checkpoint (verification pending Windows CI)
- Latest application changes: `renderer/app-ui.js` commit `0424f79c66323c37a210e70e9f6e2e6c676239c1`, UI markup `index.html` commit `3c595d274ead94c580c62e59cd1551b75293f230`; subsequent test/mapping commits `4f2146b66e6ee9a6bbf7fe350eec80e3fb7ca35a`, `d8e80fc83345adae26d0992222916ec10ff1f79e`, `250e2de3775450210fe2fa293c8f9fd32cf44374`, browser workflow commit `1dac6d7819df466e61781dedd69c43ce9f132776`. All on `desktop-foundation`; `main` untouched.
- Add Product now includes a left-side live icon/identity preview; it follows name, brand, model, product type and selected icon. Added `tests/add-product-preview.test.cjs`, test-impact mapping and browser smoke assertions. Browser Smoke run `52274227853`: **PASS**, artifact `18039369648`; screenshot inspected at exact 1440×900 and 1024×700. Preview appears at left and updates in browser test. This does not establish pixel-perfect acceptance of page 2.
- Purchase multi-line flow remains browser-verified: run `52273299102` PASS, artifact `18039558710`; barcode/IMEI, second line and totals assertions pass. Its visual layout is functional interim work, not exact reference parity.
- Windows Installer run `52273299239` on code SHA `8889a455...`: **SUCCESS**. Automated tests, encrypted DB/WAL, upgrade/reinstall/uninstall, first-run owner recovery, Electron native SQLite and Windows DPAPI checks passed. This predates Add Product preview changes. Latest Add Product test/build runs `52274195432` and related workflow runs are still in progress; await current run before release acceptance.
- Next: poll latest Windows run `52274195432` and any later run for the Add Product changes. Then continue remaining UI reference gaps. Dashboard and Sale/Invoice remain locked. Pixel-perfect remains 0/16.


## 2026-12-28 Add Product + Barcode browser and Windows release checkpoint
- Branch head: `0896e32ee0537241f834317313798b00f8657d24` on `desktop-foundation`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.
- Browser Smoke run `52274808482`: **PASS**, artifact `18042171662`, tested workflow SHA `0896e32...`. It now resets Barcode capture to the default Print Barcode tab before screenshot. Fresh screenshots checked at exactly 1440×900 and 1024×700. Add Product left-side live icon preview was verified in run `52274227853` (PASS, artifact `18039369648`); Purchase multi-line scanner/add-line/totals verified in run `52273299102` (PASS, artifact `18039558710`).
- Windows Installer run `52274195432`: **SUCCESS**, tested code/test SHA `250e2de3775450210fe2fa293c8f9fd32cf44374`. Full automated tests and installer checks passed, including encrypted SQLite/WAL, wrong-key rejection, backup behavior, upgrade/reinstall/uninstall, first-run owner recovery, Electron native SQLite and Windows DPAPI safeStorage. Artifact `18042311450` contains `Shekh Stock Setup 1.0.0.exe`; ZIP SHA-256 `61a2efd95bdfabcdb762519d1a7cedf3b0d290da895b0ff92515116f5c86d10d`; EXE SHA-256 `b7fbaf30f5cceb54d67fdd661479435f89052a1099e6d126c1f45087262e9fd3`. CI success is not Authenticode signing proof; do not call it signed production release. Artifact expires 2027-01-11.
- Latest functional progress: Purchase multi-line invoice lines implemented and browser verified; Add Product live preview implemented and browser verified; Barcode capture now returns to Print Barcode default before screenshots. These are targeted page improvements, not pixel-perfect acceptance of the entire reference board.
- Next visual priority: Purchase page reference parity. The reference tile uses compact invoice table with Product/Batch/Qty/Rate/Amount and supplier Bill No/Date; current UI is functional multi-line cards and still differs. Then continue reference-by-reference pages. Dashboard and Sale/Invoice stay locked. Overall pixel-perfect acceptance remains 0/16.
- Resume from this checkpoint; do not repeat completed Purchase multi-line implementation, Add Product preview, Barcode print default reset, Browser Smoke or Windows CI. Start by reading this handoff, fetching current branch head, then implement Purchase table/date parity or the next agreed visual gap.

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

## 2026-12-30 Add/Edit Product visual audit checkpoint (work in progress)
- Current branch: `desktop-foundation`; do not modify `main`. Approved sizing clarification is now explicit in `docs/FINAL-APPROVED-UI-REFERENCE.md`: preserve the reference design and content arrangement, but adapt spacing and all component dimensions to the real Shekh Stock viewport/readability/responsive layout.
- Re-read the approved reference rules and inspected current `index.html` Add Product markup/styles. The page currently includes a large live icon preview column, three numbered section headers, a right-side tips column, and multiple later CSS overrides. These elements/arrangements are the next visual audit targets against panel 2; do not blindly copy collage pixel dimensions.
- The previous 1440×900 Add Product browser screenshot was already inspected in this session and showed visible differences: oversized preview, numbered section banners, and form spacing/field arrangement. No Add Product code change has been made in this checkpoint. Do not report this page as pixel-perfect.
- Latest previously verified CI context: Windows run `52610080233` PASS; Browser Smoke run `52608519224` PASS (see prior checkpoint). Re-run relevant tests after any actual code change; do not treat those earlier runs as validation of future edits.
- Next task: implement a scoped Add/Edit Product visual correction in `index.html`, preserving all product fields, validation, preview behaviour, and data actions; adapt sizing to actual app viewport. Then run Add Product tests and Browser Smoke, inspect fresh 1440×900 and 1024×700 screenshots, and record commit/run/artifact evidence here before moving to Barcode & Print.
- Overall operational page pixel-perfect acceptance remains 0/16. Dashboard and Sale/Invoice remain locked and unchanged.

## 2026-12-30 Add/Edit Product first visual correction (verification pending)
- Owner-approved one-page-at-a-time rule added to `docs/FINAL-APPROVED-UI-REFERENCE.md`: finish one page completely, test and inspect fresh screenshots, record evidence, then proceed to the next page.
- Add Product visual CSS correction committed on `desktop-foundation`: `6480a26f88c096fbfeb0b498a7c2ec8b296facb7` (commit message: `ui: align Add Product with approved reference layout`). It hides the numbered section banners and right-side tips panel on desktop, reduces the live product preview to a compact left-side identity tile, and lays out fields in three columns with app-native sizing; tablet layout uses two columns. Existing form fields and markup are preserved.
- This is an initial visual correction only. Fresh screenshots, Add Product regression tests, browser smoke, and Windows build have NOT yet been run for this commit. Do not mark Add Product complete or pixel-perfect, and do not start Barcode & Print visual work until this page is verified and remaining mismatches are fixed.
- A workflow-run lookup for this commit returned no runs; do not infer CI passed. A local repository clone was unavailable in the current environment (network DNS failure), so local test execution was not possible in this session. Next action: obtain a fresh Browser Smoke run/artifact for commit `6480a26f88c096fbfeb0b498a7c2ec8b296facb7`, inspect 1440×900 and 1024×700 screenshots, fix remaining Add Product mismatches, then run the Windows build/tests and record evidence.
- Dashboard and Sale/Invoice remain locked. Overall operational page pixel-perfect acceptance remains 0/16.


## 2026-12-30 Add/Edit Product reference-layout correction — CI pending
- Actual UI code change committed on `desktop-foundation`: `index.html`, commit `3ad65586022509e92ecf5fdcd61c311d9568f1ce`.
- Change: retained the live product icon preview as a compact identity cue; removed the large right-side tips column from the desktop composition; hid oversized numbered section banners; gave the form the available workspace width; adjusted field grids and controls for desktop/tablet/mobile app viewports. This is a targeted layout correction toward approved panel 2, not yet pixel-perfect certification.
- Existing product fields, product type switching, IMEI/quantity stock boxes, preview logic and submit form markup were not removed or rewritten; this commit changes CSS only.
- Checked GitHub Actions runs for this commit: no push-triggered workflow run was returned. Therefore no fresh test/build/screenshot evidence exists for this commit yet. Do not claim tests passed or mark Add/Edit Product complete.
- Current next action: obtain a fresh Browser Smoke run and Windows build/test for commit `3ad65586022509e92ecf5fdcd61c311d9568f1ce`, inspect fresh Add Product screenshots at 1440×900 and 1024×700, fix any responsive/visual regressions, and only then close page 2. Do not start Barcode & Print until page 2 is verified.
- One-page-at-a-time rule applies: finish the current Add/Edit Product page (functionality + approved design + tests + screenshot evidence + handoff) before moving to the next operational page. Dashboard and Sale/Invoice remain locked.



## 2026-12-30 Owner direction — batch all operational UI design work before heavy testing
- Owner changed the work cadence: do not run Browser Smoke / Windows Installer after each small visual change or each individual page. Make the visual changes across the operational pages as a coordinated batch, perform code-level reviews while implementing, then run the relevant test suite and Browser Smoke together once the design batch is ready.
- Do not prioritize or create Windows installer artifacts while operational page designs are still being corrected. Existing in-progress CI run may finish, but do not start another installer workflow solely to validate intermediate UI styling. Final Windows installer validation is deferred until the operational page design batch is complete.
- Preserve Dashboard and Sale/Invoice unchanged. Use the original approved design board and its per-panel layouts; adapt component sizing to the actual Windows app viewport.
- The prior page-by-page visual checkpoint remains historical context only; it is superseded for work cadence by this batch instruction. Current design batch starts with Add/Edit Product and continues through the remaining operational pages. Do not claim any page pixel-perfect until the combined fresh screenshots have been inspected against the approved board and the final test batch passes.
- Current code baseline: branch `desktop-foundation`, head `7ed654a6441bcddc2be109c486c1cbed8ae9916c`; Add/Edit Product CSS correction commit `0f607057821352b0db1d790214c4303bd417b990` has Browser Smoke PASS (run `52618915685`, artifact `18185103469`). Windows run `52618915644` was still in progress at the last check. The latest screenshots showed the correction taking effect but remaining layout differences versus panel 2; Add/Edit Product is not yet certified.
- Next: continue coordinated visual corrections across the operational page set without triggering repeated heavy CI runs; collect fresh screenshots and run consolidated tests after the batch. Keep the owner updated only at meaningful milestones.

## 2026-12-30 Add/Edit Product CSS selector correction after screenshot inspection
- Browser Smoke run `52615936575` and Windows Installer run `52615936624` for commit `3ad65586022509e92ecf5fdcd61c311d9568f1ce` both completed **SUCCESS**.
- Downloaded Browser Smoke artifact `18184746821` and inspected fresh `shekh-stock-addProduct-1440x900.png`. The screenshot still showed all three numbered section banners and the large identity preview. Root cause: the prior corrective CSS was scoped to `body.ss-desktop-mode`, which the browser smoke rendering does not set; therefore the intended selectors did not apply in that environment.
- Corrected by appending an equivalent, stronger `#addProduct` CSS override that applies in both browser smoke and Electron desktop mode. Commit: `0f607057821352b0db1d790214c4303bd417b990`. It hides numbered section banners and the tips sidebar, reduces the icon preview footprint, and gives the form the workspace width with responsive field grids. Existing form inputs/behaviour remain untouched.
- The screenshot artifact from the previous commit is not evidence for the new correction. Fresh Browser Smoke and Windows Installer runs are required for commit `0f607057821352b0db1d790214c4303bd417b990`; then inspect fresh 1440×900 and 1024×700 screenshots. Page 2 remains IN PROGRESS, not complete. Do not start Barcode & Print.
- Overall operational pixel-perfect acceptance remains 0/16; Dashboard and Sale/Invoice remain locked.


## 2026-12-30 Operational UI batch — first implementation pass
- Owner requested a batch workflow: implement visual changes across operational pages first, then run consolidated browser/test validation; defer Windows installer builds until the design batch is complete. Do not run heavy tests after each small CSS adjustment.
- Add/Edit Product first-pass layout correction committed on `desktop-foundation`: `c1bd68b3cf158cabafc3b65402712d10f7b06b4d`. It now uses an unscoped override so browser and Electron views both receive the intended layout; hides numbered section banners and tips sidebar; reorders key identity fields toward the reference; reduces the dashed icon preview and tightens form spacing. This has NOT yet been screenshot-verified.
- First batch for Barcode & Print, Stock In, Stock Out and Stock Transfer committed: `1d3937391aefbe0c888fef0c8b16e04cc85a0684`. Changes are CSS-only and preserve existing controls/actions; they align workspaces into the reference's compact two-column barcode preview, compact receiving form, stock-out scan row and transfer route/entry layout. No tests or fresh screenshots have been run, by owner-approved batch strategy.
- Latest branch head after these changes: `1d3937391aefbe0c888fef0c8b16e04cc85a0684`. Dashboard and Sale/Invoice were not changed.
- Next: continue the same visual implementation batch for Purchase, Supplier Accounts, Purchase Return, Stock Adjustment, Customer Return, Damage & Replacement, Customer Accounts, Sales History, Reports/Inventory Overview, Staff & Settings/Backup. Then run one consolidated Browser Smoke and relevant automated tests; inspect fresh screenshots for all operational pages at supported viewports. Defer Windows installer validation until design batch completion. Do not claim page-level pixel-perfect status until screenshot comparison and final validation.


## 2026-12-30 Operational UI design batch — expanded implementation checkpoint
- Continued implementation on `desktop-foundation` without launching heavy Browser Smoke or Windows Installer workflows, following the owner's batch-testing instruction.
- Commit `506ad666dda4e42908e5e7b3ba98010180e79349`: CSS-only visual batch for Purchase, Supplier Accounts, Purchase Return, Stock Adjustment, Customer Return, Damage & Replacement, and Customer Accounts. Existing fields, IDs, forms and event wiring are preserved. Layouts are tightened into compact reference-style panels, account summaries/forms and responsive grids.
- Commit `eb531d74a3a3ab61c4ddb703b2f36eaf8c5d48a0`: CSS-only visual batch for Sales History, location management, staff account creation, Settings and Backup & Restore. Added responsive date-filter arrangement, compact staff/location forms, and more consistent admin panels. No functionality or data logic was changed.
- Earlier in this batch: Add/Edit Product correction `c1bd68b3cf158cabafc3b65402712d10f7b06b4d`; Barcode / Stock In / Stock Out / Transfer correction `1d3937391aefbe0c888fef0c8b16e04cc85a0684`.
- Current branch head after this batch: `eb531d74a3a3ab61c4ddb703b2f36eaf8c5d48a0`. Dashboard and Sale/Invoice remain unchanged.
- Validation is intentionally deferred until the coordinated design batch is complete. No fresh screenshots or consolidated tests have yet been run for these CSS changes. Do not claim pixel-perfect acceptance or that these layouts have passed tests.
- Next: perform a source-level review for conflicting selectors / layout issues, finish remaining operational sections (supplier ledger, purchase history/returns tables, stock adjustment and transfer history, customer statement and report/inventory table polish), then run one consolidated Browser Smoke and relevant automated tests with screenshots across the full operational page set. Windows installer validation remains deferred until visual design completion.


## 2026-12-30 Operational UI batch — report and ledger polish
- Additional CSS-only refinement committed on `desktop-foundation`: `c4e7e153513522403bc20252e03d0f60c7321447`.
- Added visual hierarchy and responsive filter/card/table treatment for Reports, Sales History, Stock Out History, general History, supplier ledgers and purchase/return history surfaces. No data logic or interaction handlers were modified.
- Latest branch head: `c4e7e153513522403bc20252e03d0f60c7321447`. Dashboard and Sale/Invoice remain excluded.
- No CI/browser screenshots run, per owner instruction to batch changes. Next work is source-level review for CSS selector conflicts and checking exact page IDs / history surfaces before consolidated Browser Smoke and tests. Windows installer remains deferred.

## Continued responsive screenshot review — 30 December 2026

- Resumed from branch head `113b72c2ff22e4edc18158bfb25517e1362f6c05`; no changes made to `main`, Dashboard or Sale / Invoice.
- Inspected the existing Browser Smoke screenshots for Reports, Sales & Invoice History, Supplier Management, Shops & Godowns, Settings, Backup & Restore, Purchase, Purchase Return, Stock In, Stock Out History, Damage & Replacement and Customer Accounts at the available 1440×900 / 1024×700 viewports.
- At 1024×700, Reports, Sales History, Supplier Management, Shops & Godowns, Settings, Backup & Restore, Purchase Return, Stock In, Damage & Replacement and Customer Accounts remain readable in the captured view; no obvious horizontal overflow was visible. Longer forms/tables continue vertically below the viewport as expected. Customer Accounts KPI cards wrap onto a second row.
- At 1440×900, Reports, Sales History (including the read-only invoice detail panel), Supplier Management, Shops & Godowns, Settings, Backup & Restore and Purchase were reviewed; content remains within the workspace and the primary controls are visible. Purchase item-entry fields are dense but remain aligned within the content area.
- These are responsive screenshot/layout observations, not reference-board pixel-perfect acceptance. Overall operational UI pixel-perfect certification remains 0/16.
- Windows CI runs `52760420829` (CSS fix commit `6bd0279...`) and `52760598492` (regression test commit `2bc62c6...`) were both still `in_progress` when checked on 30 December 2026. Do not report either as passed until completed and inspected.
- Next: check both Windows CI runs again; continue remaining page-by-page reference comparison and inspect any unreviewed 1024px screens. When the screenshot review batch is complete, run one consolidated Browser Smoke and inspect its fresh artifact. Preserve Dashboard and Sale / Invoice.

## Windows CI verification — 30 December 2026

- Windows CI run `52760420829` completed successfully for app CSS correction `6bd0279...`: automated suite 501/501 passed, plus the additional one-test and 29-test stages each passed; Electron 45 encrypted SQLite native module, backup/restore and recovery smoke test passed; Windows installer artifact uploaded (artifact `18245536639`).
- Windows CI run `52760598492` completed successfully for Add Product regression test commit `2bc62c6...`: automated suite 502/502 passed, plus the additional one-test and 29-test stages each passed; encrypted SQLite/backup/recovery smoke test passed; Windows installer artifact uploaded (artifact `18245436689`).
- Both workflow jobs concluded `success`. This confirms CI packaging/build checks for these commits; it is not a physical PC/LAN/scanner/printer acceptance or signed-installer claim.
- Remaining design work: 16 operational reference panels are in the approved scope. CSS/layout implementation has been batched across them, but pixel-perfect reference comparison is still **0/16 certified**. Screenshot review is partial; remaining effort is detailed comparison/corrections, one consolidated Browser Smoke run, then final Windows/desktop acceptance checks. Dashboard and Sale/Invoice remain locked.

## Stock Out reference comparison and refinement — 30 December 2026

- Compared the live Stock Out desktop screenshot with the approved `Reference-08-Stock-Out.png`. The page title was already shown above the workspace, while the card repeated a second “Stock Out” heading and explanatory paragraph. Removed that duplicate card-heading region in CSS only; retained the form, To / Purpose, Location, automatic date, scan field, item grid, FIFO/manual batch selection, exact IMEI selection, note and actions.
- Added a focused static regression assertion in `tests/stock-out-ui.test.cjs`. App commit: `ad75558e71224b32cf6307e0f4c5bae47bde8961`; test commit: `dc838b66f76abfefe9fbe50b88462ef621190d45`.
- Windows CI run `52813147656` for the test commit is in progress. Do not report this new refinement as CI-verified until it completes. A fresh Browser Smoke screenshot is also still required to verify the visual effect.
- Reviewed the current Add Product and Product List desktop screenshots against their approved panel references. Existing Add Product layout preserves the product/IMEI/pricing fields and the banner correction; Product List keeps category cards and zero-stock categories visible as previously requested. Detailed reference acceptance still pending.
- Overall status remains: implementation/CSS batch across the 16 operational pages exists; exact reference comparison and screenshot sign-off are not complete (0/16 pixel-perfect certified). Remaining work is detailed comparison/corrections, fresh consolidated Browser Smoke, then physical Windows PC/LAN/scanner/printer/backup acceptance. Dashboard and Sale / Invoice remain locked.

## Batch reference refinements and screenshot verification — 31 December 2026

- Latest successful Browser Smoke run `52817634480` verified the Product List CSS commit `7a08b0c8360bacb7abe68534d44cbadebd2cb871`. Inspected fresh Product List screenshots at 1440×900 and 1024×700: redundant KPI cards and the extra Current Stock panel-title band are hidden; search/filter controls and 13 category tiles remain visible. Large category icons and zero-stock category visibility are preserved. At 1024px the grid adapts to three columns without horizontal overflow.
- Stock Out reference refinement: first pass removed the in-card heading, but screenshot review showed the approved board expects the heading inside the card. Corrected this to keep the in-card “Stock Out” heading and hide the outer duplicate heading/subtitle with a stronger selector. App commit `833eb9e...`, then strengthened selector in `008996c...`; regression assertion updated in `52a78c4...`. The earlier smoke run `52817515242` passed and confirmed the in-card heading returned, but the stronger outer-heading selector still needs a fresh screenshot check.
- Added Product List CSS refinement commit `7a08b0c...` and test commit `10a5157...`. Browser Smoke `52817634480` passed and screenshot artifact `18266539812` was inspected at both 1440×900 and 1024×700.
- Windows CI for Product List CSS commit `52817634498` and test commit `52817662460` were in progress at checkpoint time. Stock Out final selector Browser Smoke `52817883523` and Windows CI `52817883598`, plus final regression test CI `52817899081`, were also in progress. Do not claim those runs passed until completed.
- Prior Stock Out CSS pass Browser Smoke `52817515242` passed; screenshot shows the reference in-card heading and no visible horizontal overflow. The final stronger selector needs fresh verification.
- Remaining: continue reference-led refinements for remaining operational pages, run/inspect consolidated Browser Smoke after the batch, and verify Windows CI. Pixel-perfect certification remains 0/16 pending systematic full-reference comparison. Physical Windows PC/LAN/scanner/printer/backup acceptance remains separate. Dashboard and Sale / Invoice remain locked.

## Latest batch checkpoint — 31 December 2026

- Product List category browser simplification is implemented and visually verified in Browser Smoke run `52817634480`: removed redundant KPI strip and Current Stock title band; retained category search/filter, all 13 category tiles, large icons and zero-stock categories. Screenshots at 1440×900 and 1024×700 inspected; responsive 3-column grid at 1024 has no obvious overflow.
- Stock Out in-card heading was restored to match the approved reference panel. Browser Smoke run `52817883523` passed, but the screenshot still showed the outer section heading as well. A further direct-section selector fix is now in app commit `9c26d7561caf787e9a6a2af7cfd5a30e3bdab26d`; test assertion update is `1962905085b5d1498fbf6c3b51667522a0f5d1f7`. New Browser Smoke run `52818259445` is queued and Windows CI `52818259433` is in progress. Do not mark final Stock Out heading correction verified until the fresh screenshot is inspected.
- Product List Windows CI runs `52817634498` and `52817662460` were still in progress at the last check. Stock Out Windows CI runs `52817883598` and `52817899081` were also in progress. Earlier Browser Smoke runs for Product List and Stock Out succeeded.
- Additional responsive checks of Reports and Settings at 1024×700 show controls and content fit the workspace without obvious horizontal overflow. No CSS changes made to those pages in this pass.
- Current progress: 16 operational panels in scope; shared CSS/layout implementation exists across the set. Product List has a new reference-alignment pass and screenshot evidence. Stock Out has an iterative heading alignment fix pending final screenshot. Pixel-perfect certification remains 0/16 until all panels receive complete visual comparison and sign-off.
- Next: verify all active CI runs; inspect fresh Stock Out screenshot after the direct-section selector; continue grouped reference-led refinements on remaining panels; then run one consolidated Browser Smoke and inspect its complete artifact. Keep Dashboard and Sale / Invoice unchanged.


## Stock Out duplicate-heading fix and CI verification — 31 December 2026

- App CSS commit: `b392b270d8e79b97e5521f15915af59fd216d956`; regression test commit: `5466a9950645c2b39caec3c2973791f64604c2c8`.
- Browser Smoke run `52919574589` completed **SUCCESS**. Fresh artifact `18311002285` screenshot `shekh-stock-stockout.png` was opened and inspected at 1440px: only the in-card “Stock Out” heading remains; the outer duplicate heading/subtitle are no longer visible. The scan area, item table, FIFO selector, note and action remain present.
- Windows CI run `52919574690` for app CSS commit failed at automated tests because it was launched before the matching test-selector correction. Follow-up Windows CI run `52919584521` for test commit `5466a995...` completed **SUCCESS**: automated tests, offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, Windows installer build, upgrade/reinstall/uninstall, first-run owner recovery, Electron native module and DPAPI safeStorage checks all passed; installer artifact uploaded.
- Latest branch head at checkpoint: `5466a9950645c2b39caec3c2973791f64604c2c8` on `desktop-foundation`. Dashboard and Sale/Invoice remain unchanged.
- This verifies the Stock Out duplicate-heading correction and CI pipeline for the latest test commit. It does not certify all 16 operational panels pixel-perfect; overall reference acceptance remains 0/16 until the remaining panel-by-panel comparison and sign-off is completed. Next: continue grouped reference-led screenshot review/corrections across the remaining panels, then run one consolidated Browser Smoke and inspect the full artifact. Keep the user updated only at meaningful milestones.


## Operational page count and consolidated screenshot inventory — 31 December 2026

- Owner asked for a clear remaining-page count while work continues. The approved board contains **16 operational panels**. CSS/layout implementation exists across the set and the latest Browser Smoke artifact `18311002285` contains fresh 1440×900 screenshots for the operational sections plus 1024×700 responsive screenshots for most sections.
- A contact sheet of the fresh 1440×900 artifact was generated and visually reviewed as an inventory pass. This is not a per-panel pixel-perfect comparison or sign-off. **Remaining for final design acceptance: 16/16 panels** (0/16 certified). This count means reference-by-reference comparison and any required corrections/sign-off remain; it does not mean all 16 pages need to be built from scratch.
- The screenshot inventory includes Product List, Add/Edit Product, Barcode & Print, Purchase, Supplier Accounts, Purchase Return, Stock In, Stock Out, Stock Transfer, Stock Adjustment, Customer Return, Damage & Replacement, Customer Accounts, Sales History, Reports, Settings/Backup and supporting history/location views. Preserve Dashboard and Sale/Invoice; they are outside this 16-panel certification set and remain locked.
- Latest Stock Out correction is verified in Browser Smoke run `52919574589`; Windows CI run `52919584521` on test commit `5466a995...` passed. Continue detailed reference comparison in grouped batches; prioritize panels with the largest structural differences, then run one consolidated Browser Smoke and inspect screenshots after corrections. Do not change business logic or claim any panel pixel-perfect without evidence.


## Reports reference layout batch — 31 December 2026

- Compared the current Reports screenshot against the approved 16-panel board. The report section navigation was horizontal across the top, while the approved panel uses a vertical left-side navigation beside the report workspace.
- Added a desktop-width two-column layout with a sticky vertical report navigation and right-side report content. Dashboard and Sale/Invoice were not changed.
- Initial CSS was accidentally appended outside the stylesheet and Browser Smoke run 792 correctly failed its visible-page CSS leak assertion. Corrected this by moving the block inside the existing style element in commit `89b2fff0cd0e3f5840e28b09d528b5b3901a0f1a`; a fresh Browser Smoke run 793 and Windows CI run 2252 were triggered. Do not sign off the Reports layout until the fresh screenshot and checks pass.
- Product List screenshot was also compared against the board. Its category-browser presentation preserves the owner's prior requirement for visible category tiles, large icons and zero-stock categories; do not revert it blindly to a plain table.


## Reports layout experiment rollback — 31 December 2026

- Browser Smoke run `52922852224` exposed a regression after the first Reports two-column grid attempt: Settings page heading was pushed far below the workspace top. The run correctly failed; it was not a Reports-only visual failure.
- Windows CI run `52922852188` completed SUCCESS. The grid override was removed in app commit `d61ae66059cdbaf37c273ebaf4b870f43d9c7e87` rather than keeping a layout that breaks page navigation. Reports remains on the prior horizontal quick-navigation treatment until a safer structural layout is implemented and tested.
- The CSS experiment and rollback are documented; do not mark Reports as improved or certified. Continue with other independent operational-page improvements in a grouped batch, and keep Dashboard and Sale/Invoice locked.
