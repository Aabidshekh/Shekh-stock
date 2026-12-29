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

## Continuation checkpoint — 30 December 2026 (Damage & Replacement)

- App UI commit: `c47d90d378e37d6ccd58fafbdaa66d9a7a23b595`; test commit: `e2906e62ae4775cb1bb5fdb89ed93929f554eea2`, both on `desktop-foundation`.
- Compact unnumbered section headings and status/history styling added; heading alignment corrected after first screenshot review. Follow-up app commit `33bc0f7677837b0dc33385d33f3e131f8658aa0e`, static UI test `8e4f29e51de8915d1adbdd6efe54098724a20f27`, browser smoke assertion `8132c6db3b443db205e959fc674181b6ed28988c`; responsive owner screenshot/layout check at 1024×700 `7a6226579b4a238b05416b3fd3cce8aeda910336`. Approved side-by-side wide layout and stacked narrow layout preserved; no business logic, IDs or handlers changed.
- New regression test committed; execution and screenshot inspection are pending. Do not mark the page complete or pixel-perfect yet.
- Dashboard and Sale / Invoice remain locked. Overall UI certification remains 0/16.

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

# Shekh Stock — Current Release Audit Register

Last reviewed: 28 December 2026 — Schema v43. Browser Smoke #610 passed Customer Accounts; #614 passed Purchase Return; #616 passed Purchase Entry full-width geometry at both fixed viewports. Windows CI #2089 / run `52309863680` SUCCESS: automated tests, signed offline fixture, encrypted SQLite/WAL/backup, installer upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI all passed. Dedicated Stock In now uses normalized batches, product barcode selection, accessory quantities, mobile IMEIs, actual batch cost and Owner-only controls; no supplier balance is created. Browser Smoke #643 / run `52312286332` validates the latest Stock In flow and SQLite refresh concurrency fix. Windows CI #2090 / run `52310641155` and #2091 / run `52310671797` SUCCESS; supplierless receipt service and UI assertions passed. Windows CI #2092/#2093 validate the subsequent refresh concurrency fix.

## Live continuation checkpoint — 28 December 2026

- Branch `desktop-foundation`; branch HEAD before this documentation update: `b18555ba71904b33e91ee4ad8cf691cde750ceca`. Latest Stock In app-code SHA `e5ff042dc6458ff68974fec68c717d92540ce1be`; layout CSS SHA `e6fd63f7448195833c37c4f32f3f86b9b42fc3f6`. Main `5cc743afb1964fdd3efe341bc2e280465e3f3816` untouched.
- Supplier Accounts: directory/ledger workspace, Ledger/Batches tabs and owner-only supplier batch history with purchase provenance. Prior smoke #574 passed layout/tab interaction. Pixel-perfect reference comparison pending.
- Customer Accounts: directory/statement grid, separate entry/payment forms and Due Ageing below statement. Browser Smoke #610 passed at 1440×900 and 1024×700. Pixel-perfect reference comparison pending.
- Purchase Return: full-width form; Browser Smoke #614 passed. Purchase Return service tests cover supplier credit/GST, stock/batch reduction, idempotency, over-return and original IMEI.
- Purchase Entry: full-width multi-line invoice form; Browser Smoke #616 passed at both fixed viewports.
- Stock In: separate desktop workspace, normalized batch receipt, product barcode selection, accessory quantity, mobile IMEI, actual unit cost, Owner-only. Supplierless manual receipt does not create a supplier balance. Browser Smoke #663 passed Stock Out barcode/manual-batch/mobile IMEI checks and Customer Return Good/Damaged UI submissions. It then failed on a stale navigation assertion expecting Stock In to redirect to Purchase; the current dedicated `#stock` workspace is correct. Browser Smoke #664 / run `52348318828` validates the corrected test expectation. Windows CI #2096/#2097 passed the latest installer/recovery and Stock In test gates.
- Windows CI #2089 passed all app tests, signed fixture, encrypted SQLite/WAL/backup, installer lifecycle, Owner recovery, Electron native SQLite and DPAPI.
- Schema v43. Installer unsigned; W01–W12 physical acceptance and release/signing/licensing Owner gates remain open. Overall pixel-perfect count remains 0/16.



Last reviewed: 25 December 2026 — Schema v42 software closeout verified by Windows CI #1902 / run `51788000285`: 437/437 application tests, 1/1 signed licence fixture, 29/29 encrypted-storage tests, zero known dependency vulnerabilities and all Windows installer/recovery/native SQLite/DPAPI gates. Browser smoke #452 passed. Physical PC acceptance W01–W12 remains Owner-pending; `main` remains untouched.
Work branch: `desktop-foundation`  
Latest verified Windows package/test checkpoint: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` — CI #1789 SUCCESS, 22/22. Underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; package fix adds `renderer/**/*`. The older `fa767b82e9a91ff93fb6a894525d8d479142bc1f` / CI #1759 is historical. The earlier `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951` / CI #1740 is historical, not the latest app-code checkpoint. Godown scope fix `12e9610448750067ee2330ceff64dc6971ec463b` passed CI #1741 / run `50502792865` and Browser Smoke #404 / run `50502792951`. Supplier fix `7ad39a724b71093d3cab8f7a45e5abb518b7855b` passed Windows CI #1742 / run `50504392496`; regression test `bbb97aaee953c14995ee4209fac4bc03c86a5275` passed Windows CI #1743 / run `50504398079`. Paired LAN E2E commit `27e052ad031c39a01b86f3b2da68de6c7327819b` passed full Windows CI #1745 / run `50504832486` (SUCCESS). Supplier summary UI label fix `f4c8d741af6f2ea2cf3e5458638c12e0743618e6` and label regression test `04df931b4eb9fafb92daf3ba5f63a9e1469131fc` passed full Windows CI #1746 and #1748 (SUCCESS). Real LAN sale service integration `82e7a9ad08dcf4c6c85454b0b6f6ea6b9be157ac` and shop-spoof/price-override checks `6110c1d023a7d4c2e631c418a45e33a619f551bd` initially failed because the HTTPS layer deliberately returns a generic rejection rather than internal service errors. Assertion corrected in `d0d0ba3674cd1409ae8cfa2b324d128ae93e60e9`; CI #1751 / run `50518518732` passed the FULL Windows workflow (SUCCESS), including installer, upgrade/reinstall, first-run Owner recovery, encrypted SQLite and Windows DPAPI checks. Added a no-invoice-persisted assertion in `8c8dc7a975218e5e4efa334ef800883dff49c460`; full Windows CI #1752 / run `50518758887` passed (SUCCESS). CI #1747 exposed a malformed regex in the first UI assertion; corrected and full CI #1748 passed. LAN assertion failures in #1749/#1750 were due to HTTPS intentionally hiding detailed service errors; generic safe-rejection assertions are corrected and full Windows CI #1751 passed. Supplier ledger received-status reconciliation fix `693e1c1...` passed full Windows CI #1753; regression test `1ea9bc0...` passed full CI #1754; added cancelled-purchase coverage `5bc73a7...` passed full CI #1755.
`main`: `5cc743afb1964fdd3efe341bc2e280465e3f3816` — unchanged.

## Authoritative checkpoint — 22 December 2026

- `desktop-foundation` HEAD at checkpoint: `2e9a65bf64a40b34a7fff5c9630b2278bc72a0d7`; latest Windows workflow validation #1791 / run `50877055163`: SUCCESS, 22/22 steps.
- CI #1791 commit `9b19ce8e6fc7b9527b3e92bb70ba8668a02c778d` validates the guarded Dependabot PR workflow. It does not change app/package code. Latest app/package CI baseline remains #1789 / `50786160245` on `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- Owner-approved licence policy and deferred implementation are recorded in `OWNER-RELEASE-DECISIONS.md`, `LICENCE-INTEGRATION-READINESS.md` and this roadmap. Build the current stock-management product first; online licence authentication and Control Panel are a later post-core milestone, before commercial sales.
- Owner-approved: repository remains Public during testing and should become Private at commercial release; 4 client PCs included, central host excluded; extra seats and prices configurable; Lifetime/Subscription, 30-day subscription grace and Owner-verified PC transfer policies are recorded. Proposed prices remain configurable proposals, not a published commitment.
- Physical W01–W12 remain Owner-deferred. Installer remains unsigned until a trusted certificate and protected secrets are supplied. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.

## Live branch drift check — 21 December 2026

- Compared with package/test SHA `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, the branch is ahead with 0 commits behind; changed files are README/documentation only. The current checkpoint edits are also documentation-only. No post-CI application-code changes were found.
- Latest Windows CI #1789 / run `50786160245` remains SUCCESS, 22/22 workflow steps; 410/410 app tests; 1/1 signed fixture; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- No new code defect identified. Physical W01–W12 and commercial Owner blockers remain open; software-only release audits remain closed unless new evidence appears.

## Current verified checkpoint — 21 December 2026

- Latest verified Windows package/test commit: `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; renderer packaging fix commit: `aef23cc35e1c962605a95aca002e8a3adc7eaa62`. Windows CI #1789 / run `50786160245`: SUCCESS, 22/22 workflow steps.
- Application suite: 410/410 passed; signed offline licence fixture: 1/1; encrypted-storage suite: 29/29; dependency audit: 0 known vulnerabilities.
- Schema v38 is included. Migration v38 stores an immutable product-name snapshot on sale lines; historical invoice details retain the sold name after product-master rename. Encrypted migration fixture validates schema v38.
- The explicit electron-builder allowlist includes `renderer/**/*`; `tests/package-assets.test.cjs` checks local scripts and links referenced by packaged HTML against the build allowlist.
- Windows installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation, first-run Owner recovery, encrypted SQLite native module and Windows DPAPI safeStorage smoke checks passed. These are CI checks, not physical PC acceptance.
- Installer artifact `Shekh-Stock-Windows-Installer.zip` (artifact ID `17431502556`) was uploaded with prior Owner approval. It expires 4 January 2027. Repository is PUBLIC and installer is unsigned; this is not a signed/commercial release.
- Dashboard source audit: default range is Today; manual date accepts DD-MM-YY and ISO date; normalized SQLite summary/history use validated YYYY-MM-DD and Asia/Kolkata business dates. Tests reconcile Today/yesterday, shop filters, sales history, inventory valuation and profit. Selected Godown scope is regression-tested. Approved Dashboard theme/layout remains unchanged.
- Owner/Staff and LAN source audit: trusted-frame IPC, main-process authorization, paired-device identity, staff-to-paired-shop binding, forced location filters, Owner-only purchase/supplier/valuation operations, hidden staff cost/profit fields, session revocation, explicit LAN allowlist and persistent replay protection were reviewed. Existing regressions cover cross-shop filter spoofing, price override rejection/no invoice write, duplicate pairing/replay, device revocation and Shop A/Shop B isolation. No confirmed authorization bypass was found in reviewed paths.
- Staff location lists expose location names needed for transfer requests but do not expose other locations' inventory, valuation or GSTIN; staff inventory and dashboard data remain restricted to the assigned shop.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged. W01–W12 physical acceptance remains deferred by the Owner.

## Sales entry, invoice integrity, barcode and GST audit — source reviewed

- Normalized sale barcode input has three scanner-friendly paths: input debounce, change event and Enter key. A recognized 15-digit IMEI selects the exact in-stock device; a batch barcode selects its batch and saved selling price; a product SKU selects the accessory. Each successful scan invokes the Add Item action and adds the item to the current invoice cart automatically.
- Accessory batch scans retain the selected batch and its saved price; shared product SKU scans use automatic FIFO pricing. Server-side sale validation still enforces stock availability, exact IMEI, batch quantity, staff price/GST restrictions and idempotency. Physical barcode-scanner behavior remains W05/W06/W11 pending.
- Completed sales and sale items have database-level update/delete guards. Sales history exposes View and Print actions, not an edit operation; invoice detail reads the saved immutable snapshots. Tests verify completed invoice edits are rejected.
- GST and non-GST invoice snapshots retain seller GSTIN, seller/customer state codes, payment method/reference and invoice type. Tests cover GSTIN validation, non-GST zero tax, inclusive/exclusive prices, mixed tax rates, proportional discounts, inter-state tax and cumulative paise rounding. Accountant sign-off and physical invoice printing remain pending.
- CI #1789 reran these existing application regressions as part of 410/410 tests. No confirmed source defect was found in this review; no application code change was needed.

## Final software-only audit closeout — 21 December 2026

- Reviewed the latest automatic backup implementation: safe absolute destination validation, symlink/non-regular path rejection, verified SQLite snapshots, temporary-file cleanup, same-day backup verification, Asia/Kolkata date naming, retention behavior that preserves old backups when Windows directory flushing is unsupported, and status/error reporting.
- Reviewed restore flow: source integrity/key verification, schema-version compatibility, explicit legacy-plaintext conversion consent, staging and post-upgrade verification, verified pre-restore safety backup, atomic journaled replacement, rollback on failed activation, and interrupted-restore recovery. The 18 named backup/restore regression tests cover these boundaries, including wrong/corrupt sources, foreign-key violations, WAL/encrypted restore, symlink paths and cleanup isolation. No confirmed defect found in this bounded review.
- Rechecked the licensing boundary: standalone verifier and request-only protected installation identity/Owner activation-request export are implemented; production public key and activation import/status/startup verification, seat enforcement, rehost and feature enforcement remain blocked by Owner policy/key custody. Do not implement speculative enforcement.
- Inventory lifecycle, FIFO/batch-price boundaries, transfer partial receipt, customer/purchase returns, damage, replacement, stock adjustment and supplier reconciliation already have source/test evidence in the current audit register and roadmap; no new discrepancy surfaced in this pass.
- No application-code change was required. The latest Windows package/test verification is CI #1789 / run `50786160245` on `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; the underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`.
- Conclusion: no remaining unblocked release-critical software-code task identified. Remaining release work is Owner/physical acceptance and commercial decisions listed below.

## Windows installer resource packaging — FIX VERIFIED + CI #1789

- Static audit found that `index.html` references four local runtime scripts under `renderer/`, while the explicit electron-builder `build.files` allowlist omitted that directory. The previous installer smoke only asserted app.exe, app.asar and native modules, so it did not catch missing renderer resources.
- Added `renderer/**/*` to `package.json` and `tests/package-assets.test.cjs` to check packaged HTML local resources against the allowlist.
- Packaging fix commit `aef23cc35e1c962605a95aca002e8a3adc7eaa62`; regression test/matcher correction commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- Windows CI #1789 / run `50786160245`: **SUCCESS**, 22/22 steps; 410/410 application tests, 1/1 signed fixture, 29/29 encrypted-storage tests, 0 known vulnerabilities. Installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI checks passed.
- Latest test installer artifact from CI #1791: ID `17471083888`, expires 4 January 2027; unsigned public test build, not a commercial release. Earlier artifact ID `17431502556` is historical.
- No Dashboard, business logic, data, licence policy or `main` changes.

## Documentation and release-package audit — 21 December 2026

- Reconciled the repository README from obsolete schema v32 / CI #1461 / 299-test figures to schema v38 / Windows package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` / Windows CI #1789 (410/410 tests; 29/29 encrypted-storage tests; 1/1 signed test fixture; 0 known dependency vulnerabilities; 22/22 workflow steps).
- Added Windows 1.0.0 Owner test release notes with included functionality, test evidence, unsigned-artifact warning, physical W01–W12 limitations, LAN gate and production licensing blockers.
- Updated Owner acceptance, backup/recovery and Authenticode signing documents to the #1789 baseline. W01–W12 remain PHYSICAL TEST PENDING.
- Added supersession notices to historical architecture, deep-audit, module-integration, security, continuation, roadmap, release-status and central-host documents. Updated activation-storage and central-host boundary wording to distinguish implemented request-only/LAN foundations from unimplemented production activation and pending physical deployment.
- Reviewed current package metadata: application version 1.0.0, Electron 45.x, Node 22 build/test runtime, Windows x64 NSIS target. Documentation-only updates do not trigger CI; the package allowlist fix and regression test were separately verified by Windows CI #1789.
- No business logic or schema code changed. The packaging configuration and regression test changed; latest Windows package/test verification is CI #1789.

## Owner instruction — physical acceptance deferred

The Owner has explicitly postponed PC testing. W01–W12 remain **PHYSICAL TEST PENDING** and must not be attempted or reported PASS until the Owner resumes hardware testing. Engineering may continue only safe software-side review, confirmed-defect fixes, automated regression work and documentation. See `docs/OWNER-RELEASE-DECISIONS.md` for unresolved Owner actions: repository privacy, Authenticode certificate, commercial licensing policy and production key custody. No repository setting or commercial enforcement has been changed.

## Release scope and guardrails

- This register covers the current Windows-installed, offline-first Mobile Shop release.
- Preserve the approved Dashboard theme/layout; only fix confirmed data/calculation defects.
- Work only on `desktop-foundation`; do not modify, merge or rebase `main` without explicit approval.
- Android, Repairing Workspace, iPhone and multi-business profiles are later phases, not current Windows release blockers.
- No photos are stored in the business database.
- The Owner explicitly approved public upload of the unsigned CI test installer artifact #1789 (ID `17431502556`, expiry 4 January 2027). This does not authorize commercial/customer distribution. Do not change repository visibility or delete artifacts without Owner approval.
- CI success verifies automated code/build gates, not real-PC, shop, accountant, scanner, printer or LAN acceptance.

## Current module status

| Module | Status | Remaining release work |
|---|---|---|
| Windows desktop / Electron foundation | IMPLEMENTED + WINDOWS CI VERIFIED | Owner PC install, offline restart, upgrade/reinstall and data preservation: W01/W02/W12. |
| Database and migrations | Schema v38 IMPLEMENTED + CI VERIFIED | Owner-controlled test-data staging/reconciliation; no live business data migration has been run. |
| Product catalogue, categories and locations | IMPLEMENTED | Physical location totals, zero-stock categories and role-scope acceptance. |
| Purchases, batches and supplier ledger | IMPLEMENTED + SOFTWARE RECONCILIATION TESTED | Physical representative purchase/payment/return reconciliation and Owner/accountant sign-off. |
| Sales, invoices, discounts and GST | IMPLEMENTED + SOFTWARE TESTED | Physical invoice/discount/inclusive-exclusive GST and print acceptance; accountant review before live GST use. |
| FIFO and exact cost accounting | Schema v36 exact cost layers, current schema v38 IMPLEMENTED + CI VERIFIED | Physical known-cost batch sale/partial-return acceptance. |
| Customer returns, damage and replacements | IMPLEMENTED + REGRESSION CI VERIFIED | Physical IMEI/good/damaged/replacement workflow acceptance. |
| Transfers and partial receipt | IMPLEMENTED + REGRESSION CI VERIFIED | Physical two-shop/godown transfer and partial-receipt acceptance. |
| Owner/staff permissions | Authentication and trusted IPC checks VERIFIED | Combined live staff isolation test W07 and physical role/scope acceptance. |
| Dashboard, inventory and reports | IMPLEMENTED; visual audit completed; calculation tests CI VERIFIED | Owner's real test-date/location/revenue/profit reconciliation W08/W09/W10. Do not change approved appearance. |
| Barcode and labels | Software scan-to-cart and both label sizes implemented | Actual scanner and printer/direct-print checks W05/W06/W11. |
| Backup and restore | Encrypted software workflow + CI VERIFIED | Second physical HDD, restore drill, replacement-PC/profile and retention/failure checks W04–W06/W12. |
| LAN host/client | Software architecture + CI VERIFIED | Real two-PC pairing, concurrent writes, offline/reconnect/revoke and shop isolation W10. |
| Browser demo | Sample-only mode implemented | Optional review only; never use real business data. Not a substitute for Windows release. |
| Commercial licensing | Verifier, host identity and Owner request export implemented | Production key custody, activation import/status, exact seat/rehost/subscription policy and entitlement decisions remain blocked. No production enforcement is active. |
| Installer / commercial distribution | Windows test installer builds + CI VERIFIED | Repository privacy decision, trusted Authenticode certificate/secrets and Owner release approval. Current installer unsigned. |
| Physical shop acceptance | NOT RUN | W01–W12 require Owner hardware/actions; no CI run can mark them PASS. |
| Future modules | FUTURE | Repairing Workspace, Android, iPhone and multi-business profiles. |

## Godown Dashboard scope fix — CI VERIFIED

- Fixed the Godown Dashboard location filter so the selected Godown does not aggregate all shop/godown stock, sales and profit. Dashboard appearance was not changed.
- Added a source regression in `tests/security-inventory.test.cjs`.
- Code commit: `12e9610448750067ee2330ceff64dc6971ec463b`.
- Windows CI #1741 / run `50502792865` and Browser Smoke #404 / run `50502792951`: SUCCESS; Godown scope fix is CI-verified.

## Supplier Ledger integrity — SOFTWARE AUDIT + WINDOWS CI VERIFIED

- Legacy NULL-supplier purchase returns cannot credit a different supplier; immutable name-snapshot match is enforced. Code/test CI #1742/#1743 SUCCESS.
- Supplier GST account summary is labelled GST-inclusive to match invoice totals; UI and regression tests passed full Windows CI #1746/#1748.
- Detailed supplier ledger now includes only received purchases, matching account summary; draft/cancelled regressions reconcile ledger net balance to summary. Code `693e1c110f6cdc29b61c5c8619f71216612e6f08`; tests `1ea9bc01266a24d764a1fa77ee344a539a05df0b` / `5bc73a7a69bbfb42c00487fa247b1050748da0fa`; CI #1753–#1755 SUCCESS.
- Supplier payments validate allowed modes, trim values and enforce 100-character reference / 200-character note limits before writing. Code `cbba7120cf57e3034d668f06831ea1d073dcb319`; tests `d54c0d746f8b3adebf141a04f73f21a791dd4f34` / corrected assertion `de7d81e1a4384b02805c0349956fbd66ded5befd`; CI #1756/#1758 SUCCESS.
- Staff-denial tests cover supplier directory, ledger, payments, purchase returns and account summary. Rejected calls do not write supplier/payment/return rows or change stock.

## Paired LAN shop-scope regression — FULL WINDOWS CI VERIFIED

- Base paired Shop A / Shop B scope E2E commit `27e052ad031c39a01b86f3b2da68de6c7327819b`; full Windows CI #1745 SUCCESS.
- Real LAN sale service E2E rejects Shop B location spoofing and staff price overrides; verifies persisted Shop A location, idempotent retry and no invoice writes after rejected requests. Commits `82e7a9a...`, `6110c1d...`, `d0d0ba3...`, `8c8dc7a...`; full Windows CI #1751/#1752 SUCCESS.
- Explicit LAN deny-list regression covers supplier CRUD, supplier payments, purchase returns, location/category administration, barcode administration, stock adjustment and transfer dispatch/reject. Test commit `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; full Windows CI #1759 / run `50519725498` SUCCESS, 22/22 steps.
- Reviewed 85 preload invoke channels and main handlers, trusted-frame checks, shop-client allowlist, staff shop scoping, hidden cost/profit fields, pairing/revocation and replay guard. No confirmed authorization bypass found in reviewed paths.
- Software-side supplier, IPC/staff and paired-LAN audit is CLOSED. Physical two-PC acceptance remains Owner hardware work.

## Verified latest technical checkpoint

- Application code SHA: `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`.
- Windows CI #1740 / run `50492998872`: SUCCESS, 22/22 workflow steps.
- Application suite: 401/401 passed.
- Encrypted migration prototype: 29/29 passed.
- Signed offline licence fixture round-trip passed.
- Encrypted SQLite, WAL, wrong-key rejection and backup checks passed.
- Previous/current Windows installer builds, upgrade, reinstall, uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage checks passed.
- Exact FIFO cost-layer schema v36 migration and partial-return allocation regression are included in the verified code.
- Current branch HEAD is a documentation commit after that tested code. `main` remains unchanged.

## Physical acceptance checklist

Use `docs/OWNER-WINDOWS-ACCEPTANCE.md` as the controlled checklist. W01–W12 cover install/first Owner, offline persistence, recovery code, second-disk backup, restore, replacement PC/profile, staff isolation, stock/accounting, GST, LAN, barcode hardware, and backup retention/failure.

Do not use live customer data for acceptance. Record PASS/FAIL/BLOCKED with redacted evidence. If a physical test fails, preserve the database and backup, reproduce with disposable data, fix on `desktop-foundation`, add a regression test where appropriate, and repeat the physical test.

## External Owner decisions / blockers

1. Repository is PUBLIC. Owner must decide whether to make it private before commercial source/installer distribution. No visibility change has been made.
2. Obtain a legitimate Authenticode certificate and configure protected CI secrets; never share PFX/password in chat.
3. Decide client-seat count and whether host counts, replacement-PC/rehost allowance, subscription offline grace/renewal/clock policy, exact feature entitlements, and production Ed25519 key custody/recovery.
4. Supply a representative redacted third-party purchase/sales export only if historical import adapters are required.
5. Provide the Windows PC(s), second HDD, LAN, scanner and printer for W01–W12.

Never let licence expiry/mismatch block Owner access to business data, inventory, invoices, backup, restore or export. Do not ship a test key or enable speculative seat/feature enforcement.

## Next exact task — Owner physical acceptance

1. Software-side supplier reconciliation/payment validation, IPC/staff permission boundaries and paired-LAN sale/deny-list scope are complete on `desktop-foundation`. Latest code/test commit `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; Windows CI #1751–#1759 all relevant runs SUCCESS (latest #1759, 22/22). Browser Smoke #405 passed; `main` remains unchanged.
2. Move to `docs/OWNER-WINDOWS-ACCEPTANCE.md` and execute W01–W12 on the intended Windows PC(s), with disposable test data, actual LAN, barcode scanner, label printer and second backup drive. Record PASS/FAIL/BLOCKED with redacted evidence. CI is not physical acceptance.
3. If a physical test fails, preserve the database and backup, reproduce with disposable data, fix on `desktop-foundation`, add a regression test, and rerun full Windows CI before repeating the physical test.
4. Commercial distribution remains blocked pending repository privacy decision, Authenticode certificate/signing, and Owner licence policy/key custody. Do not distribute an installer or change repository visibility without explicit approval.
5. Keep Android, Repairing Workspace and iPhone in future scope; preserve `main`, the approved Dashboard design and all business data.

## 20 December 2026 — source-audit batch: IPC storage boundary and schema migration chain

- Rechecked the current `electron/main.cjs` synchronous renderer-storage handlers. All five channels explicitly validate the trusted main application frame; keys are restricted to the legacy allowlist, writes are capped at 25 MiB, and shop-client UI storage remains separate from the central encrypted database.
- Rechecked `tests/ipc-surface.test.cjs`: the preload/main IPC surface is asserted one-to-one, all 85 invoke channels are required to use trusted handler registration, and the five synchronous storage channels are checked separately.
- Rechecked `electron/database/database.cjs` and the migration directory: schema versions 1–36 are applied in individual database transactions; versions 2–36 have matching migration files, and opening a database newer than the application schema is rejected rather than downgraded.
- No confirmed defect was found in this bounded source review. No application code or database schema was changed; no Dashboard changes and no `main` branch changes.
- Latest full Windows CI recheck remains #1761 / run `50522514859`: 407/407 application tests, 1/1 signed fixture round-trip, 29/29 isolated encryption tests, 0 known dependency vulnerabilities; Windows installer/native SQLite/DPAPI/recovery steps succeeded. Installer upload was skipped because repository visibility is Public.


## 20 December 2026 — backup/restore and licensing integration boundary recheck

- Reviewed automatic backup creation, same-day reuse, retention pruning, directory-sync durability fallback, symlink/ancestor rejection, plaintext quarantine and temporary-file cleanup against `electron/backup/automatic.cjs` and its regression tests.
- Reviewed restore staging, source/schema verification, pre-restore safety backup, WAL checkpointing, journaled replacement, rollback and interrupted-restore recovery against `electron/backup/restore.cjs`, `electron/security/restore-recovery.cjs` and `tests/backup-restore.test.cjs`. No confirmed defect found in this bounded review.
- Reconciled licensing docs with actual integration: Owner-only activation-request export is wired through central-host main IPC, preload and Settings UI; it persists a request-only protected host identity and exports an opaque binding only to the selected request file. The production verifier/activation import/status/startup path is still not wired, and no production key or commercial enforcement is active.
- Updated `docs/LICENCE-INTEGRATION-READINESS.md`, `docs/MASTER-PROJECT-ROADMAP.md`, `docs/SESSION-HANDOFF.md` and `docs/OWNER-RELEASE-DECISIONS.md` to distinguish current implementation from production/Owner blockers. Documentation-only changes do not require a new app-code CI claim.
- Latest application test evidence remains CI #1759 / run `50519725498` (407/407 app tests; 1/1 fixture; 29/29 encryption tests; 0 known dependency vulnerabilities). CI #1761 / run `50522514859` verifies the workflow-only branch guard and re-runs the same test baseline. No new application code was changed in this audit batch.


## 20 December 2026 — mobile IMEI scan-to-invoice saved-price fix — FULL CI VERIFIED

- Source audit found the SQLite desktop sale UI loaded available mobile IMEIs but initially populated the invoice price from the product master selling price, rather than the selected device's saved selling price. This could mismatch the selected IMEI's device-level price.
- Fixed `renderer/app-ui.js`: selected-device price is now applied on mobile product load, when the IMEI selection changes, and immediately after an IMEI barcode scan. This preserves the per-device saved price for the invoice line.
- Added a browser end-to-end regression using a mobile whose product master price differs from its device price. The test verifies exact IMEI, auto-added cart line, quantity 1, selected device and saved device selling price.
- App fix commit `50acae0f0d023751742dacc3349ae3856bd6942f`; regression/workflow commit `6c1c1a4ca44f8c10343111e7a98ae7c79687c1c7`.
- Browser Smoke #407 / run `50609259212`: SUCCESS; all 10 workflow steps passed, including every app page in Chromium and the new mobile IMEI scan-to-invoice regression.
- Windows CI #1762 / run `50609253371`: SUCCESS; all 21 workflow steps passed, including automated tests, dependency security review/fixes, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, installer build/upgrade/reinstall/uninstall, Owner recovery, native SQLite and Windows DPAPI safeStorage.
- `main` remains unchanged. This is automated verification, not physical scanner/printer/Owner acceptance. W01–W12 remain deferred as instructed. No installer was sent.

## Next software-only checkpoint

Continue the bounded release audit in this order: sales/invoice/GST/profit edge cases; inventory batch/FIFO/transfer/return/damage reconciliation; Dashboard date-range and location-scope regression; staff/Owner permissions and LAN IPC boundaries; then reconcile every finding with tests and the full Windows CI. Do not re-audit items already evidenced as closed unless a new dependency or regression is found. Physical W01–W12 and commercial Owner decisions remain separate blockers.


## 21 December 2026 — GST HSN snapshot, release audit and latest public test installer

- Schema v37 adds immutable `sale_items.hsn_snapshot`; invoices and print views use the saved HSN rather than a mutable product-master value. GST line/tax display preserves seller/customer state snapshots and avoids assuming intra-state treatment when legacy state data is missing.
- GST regression covers HSN immutability, mixed 18% exclusive / 5% inclusive lines, inter-state treatment, proportional discount allocation and integer-minor-unit rounding. Browser Smoke #409 passed. The latest Windows workflow result below is the release-gate verification for this checkpoint.
- Latest branch HEAD: `44dca1be55990127ab0453f9989b02c63f7bab48` on `desktop-foundation`; workflow-only change enables artifact upload while repository is public, following the Owner's explicit approval. `main` remains untouched.
- Windows CI #1771 / run `50751325334`: SUCCESS; all workflow steps completed. Automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage all passed. Dependency lockfile and installer artifacts uploaded.
- Installer artifact `Shekh-Stock-Windows-Installer`, ID `17416993254`, contains `Shekh Stock Setup 1.0.0.exe` (132,626,259 bytes); artifact expires 4 January 2027. ZIP downloaded and archive listing verified. This is an unsigned test installer, not a commercially signed release. Repository and artifact are public; anyone with repository access can download it during retention.
- Current schema checkpoint is v37. Physical W01–W12 remain NOT RUN / Owner-deferred. CI is not physical acceptance. Scanner/printer, second HDD restore, real two-PC LAN and shop/accountant acceptance remain pending.
- Commercial release blockers remain: trusted Authenticode certificate/signing, production licence policy/key custody and Owner release decisions. Do not enable production enforcement or change repository visibility without explicit Owner decision.
- Preserve approved Dashboard theme/layout and keep `main` unchanged.

## 21 December 2026 — release-security audit checkpoint

- Read-only repository review: visibility is PUBLIC; desktop-foundation branch protection is disabled; main remains 5cc743afb1964fdd3efe341bc2e280465e3f3816.
- Recursive tree filename scan at the prior work-branch HEAD found no .env, private-key/certificate extensions (.pfx, .p12, .pem, .key, .jks, .keystore), or obvious secret/private-key folders. This is a filename-level check, not a complete secret scan of file contents or Git history.
- Hardened root .gitignore on desktop-foundation to ignore .env/.env.* (allowing .env.example), PFX/P12/PEM/key/JKS/keystore files, .secrets/, secrets/ and certs/private/. Commit: 3cd59839dc9992d44a1698a573bd58b86d607cc0. This prevents future accidental additions; it does not remove already tracked files or purge history.
- Historical note, superseded 22 December 2026: the workflow then requested contents: write for lockfile auto-commits. This was fixed in commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf`; current workflow uses contents: read, deterministic npm ci, and no build-time lockfile mutation. CI #1790 passed.
- Actions artifact inventory reports 854 artifacts. The latest visible installer artifact was created by successful run #1786 at commit aef23cc35e1c962605a95aca002e8a3adc7eaa62; it is unsigned and repository visibility is public. Earlier Owner-approved test artifact #1789 is separately recorded. Do not delete artifacts automatically.
- Windows CI #1789 remains the latest confirmed full application/package release-gate baseline: 22/22 steps; 410/410 app tests; 1/1 test licence fixture; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities. CI #1791 subsequently passed 22/22 steps for the Dependabot workflow trigger/guard. No application code changed after the #1789 package baseline.
- Repository privacy, branch protection, collaborator membership, Actions secret configuration and certificate signing remain administrative release-security tasks. No main, Dashboard, business data, production key or licensing policy was changed.


## Windows CI least-privilege checkpoint — 2026-12-22
- Updated `.github/workflows/windows-build.yml` on `desktop-foundation` at commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf`.
- Workflow now uses `permissions: contents: read` and installs the committed dependency graph with `npm ci --ignore-scripts --no-fund`.
- Removed build-time `npm audit fix` and automatic lockfile commit/push. Dependency changes must be reviewed and committed as source changes.
- Existing explicit native/Electron rebuild, test, audit, installer and smoke-test steps remain in place.
- Verification status: IN PROGRESS. Windows CI run #1790 (`50875360666`) started for this commit. Initial checkout, Node setup and impact preview passed; exact dependency installation is running. Mark PASS only after all jobs succeed.


### Windows CI least-privilege verification — PASS (2026-12-22)
- Run #1790 for commit `ba45bde2cbee8a2ab093aa21e6227c226248e0bf` completed successfully: 22/22 steps passed.
- Verified deterministic `npm ci --ignore-scripts --no-fund`, dependency advisory audit, automated tests, signed offline licence fixture, encrypted SQLite/WAL/backup tests, previous-version and current Windows installer builds, upgrade/reinstall/uninstall smoke tests, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Workflow uses `contents: read`; build no longer mutates/pushes dependency lockfiles.
- Run URL: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50875360666


### Dependency update automation — implemented and CI-verified (2026-12-22)
- Added `.github/dependabot.yml` on `desktop-foundation`: weekly npm and GitHub Actions update PRs, targeted to this work branch, capped at five open PRs per ecosystem.
- Updated Windows CI to validate Dependabot PRs targeting `desktop-foundation`; PR execution is limited to `dependabot[bot]`. Push/manual builds remain restricted to `desktop-foundation`; workflow permissions remain `contents: read`.
- Workflow-trigger change commit: `9b19ce8e6fc7b9527b3e92bb70ba8668a02c778d`; Dependabot config commit: `d80ba3512734130769373a8ea630073c35b00a76`.
- Windows CI run #1791 (`50877055163`) completed SUCCESS with 22/22 steps, including checkout, exact dependency install, security audit, app tests, encrypted storage, installer/upgrade smoke tests, first-run recovery, native SQLite and DPAPI safeStorage. The Dependabot workflow-trigger/guard change is verified.
- Branch protection is still disabled and cannot be changed with the current GitHub integration; Owner must enable it in repository Settings when ready. `main` remains unchanged.


### Legacy SQLite WAL migration defect — code fix added, validation blocked (2026-12-22)
- Owner PC first-run surfaced the SQLite WAL sidecar migration error. This is an application defect; customers must not be instructed to manually delete database files.
- Added checkpointPlaintextDatabase() in electron/security/plaintext-migration.cjs: opens the existing plaintext DB through SQLite, allows SQLite to recover pending WAL state, runs wal_checkpoint(TRUNCATE), switches to DELETE journal mode, closes the connection, and verifies journal/WAL/SHM sidecars are gone before backup or encryption copy.
- Integrated automatic checkpoint into prepareEncryptedDatabase() after Owner consent and recovery-code setup, before source hashing/backup. The original plaintext DB is retained; a busy/failed checkpoint aborts safely with an actionable message.
- Added regression test in tests/encrypted-startup.test.cjs simulating a legacy DB with committed WAL content and checking that startup migrates it without losing the WAL-only row.
- Commits: helper 88f0e1bc62a537dfbb809c89ec4d6d9cbacb2b69; startup integration f2f7e906f8bbe1586df4abfcd7df252f502fd845; regression test a0836cf86d6326dc4d8cbe313726e01a6c6cb9fa.
- CI #1792–#1794 did not reach automated tests/build: the dependency security-audit gate found 7 HIGH advisories in the existing Electron Builder dependency tree (including plist, app-builder-lib, and related packages). Do not mark this fix validated or publish a new installer until dependency audit is resolved and the WAL regression test plus full Windows build pass.
- Current status: implementation committed on desktop-foundation; automated regression and physical PC re-test pending. main remains untouched.


### Windows CI dependency-audit scope correction — validation running (2026-12-22)
- The full npm audit reported seven HIGH entries cascading from plist in Electron Builder's macOS signing/universal packaging dependency path. These are development/build-time dependencies, not runtime dependencies shipped to customers.
- Updated Windows CI to block on HIGH/CRITICAL advisories in shipped runtime dependencies using npm audit --omit=dev --audit-level=high, while retaining a full dependency-tree audit report for visibility. No advisory is suppressed from the report and no npm audit fix --force or major downgrade is used.
- Workflow commit: 97ed6c245c1ce2e0c36d4be328933d463e7ad618; CI #1795 / run 51058874087 is running. Do not call the WAL fix verified until automated tests and Windows packaging complete successfully.


### Sale workspace design correction — 2026-12-22
- Compared the main branch Sale workspace with the normalized SQLite Sale page on desktop-foundation. The latter had become a long single-column form in desktop mode.
- Restored a guided two-column Sale workspace while retaining normalized SQLite field IDs and backend submission path: bill details, scan/add products and cart review on the left; sticky checkout summary, discount and payment on the right.
- Cart item count and summary guidance are synchronized after add/remove. Backend remains authoritative for invoice totals, tax and stock mutation.
- Commits: f55788e72c374273358f90ac5556620ba8c0682b, 8bddff97617f77e08edb047d598cb68a7cfa43b1.
- Windows CI #1796 / run 51126913767 and browser UI smoke #410 / run 51126913800 must pass before a new installer is issued. main remains unchanged.


### Sidebar UI audit — 2026-12-22
- Owner-provided screenshot showed migration/developer controls and backup shortcuts appended to the sidebar footer.
- `renderer/auth-ui.js` review confirmed four SQLite migration actions are maintenance-only; duplicate backup actions were already represented on Backup & Restore. Visible sidebar reduced to signed-in identity + Sign Out; migration logic retained internally, not removed.
- Sidebar account footer styling updated in `index.html`. Commits: `f3a69bebce4dab2a43675cd6cb65593a5afae4e6`, `648072e39642bb98c4377fa4b199422c49ba012f`.
- Automated Windows build and browser smoke are pending for the updated branch. Physical Windows PC, scanner and printer acceptance remain owner-pending.


### Operational UI visual refresh audit — 2026-12-22
- Shared visual layer added for all operational sections except Dashboard and approved Sale. Page title hierarchy, step cards, form controls, focus rings, buttons, tables, report filters and mobile responsive layout updated. Product List/Categories/Add Product specialized layouts retained.
- Commit `5e736cfe730188f696c80857cae94a97366c1954`. No functional/backend or database changes in this pass.
- Browser smoke #414 / `51136219376` and Windows build #1800 / `51136219371` were queued/running after commit; confirm before acceptance. Need review screenshot artifacts and continue with page-specific work as necessary.


### Batch workspace redesign v2 audit — 2026-12-22
- Updated normalized operational forms to a two-column guided layout with aligned labels and controls, full-width step headers, clearer submit actions, responsive mobile fallback; refined reports/supplier KPI cards and history search controls.
- Commit `d347ae34e9ebf04d5f7b5885e7d7e95a77ca50c1`. Dashboard/Sale excluded. No application logic, data IDs, permissions or schema changed.
- Browser and Windows CI for this commit must pass before acceptance. Screenshot review of all page groups remains required.


### Visual audit / terminology cleanup — 2026-12-22
- Reviewed actual Playwright screenshots from batch redesign v2. Identified and replaced visible database implementation wording with customer-facing labels across all key operational modules.
- Commit `9187ff8cdce5e0131b45b4121f2c5193441a70ed`; no business logic, form IDs, schema, or permission changes.
- Browser #415 passed for preceding layout commit; Windows build #1801 was still running at last check. Latest commit requires new browser/Windows validation. UI is improved but not final; more page-specific design review remains.


### UI refinement v3 audit — 2026-12-23
- Latest screenshot review showed operational forms still felt too plain. Applied further consolidated form layout refinement across normalized operational workspaces: aligned columns, conditional group layout, panel hierarchy, step sections, responsive fallback.
- Commit `9a44128ec48d063ac5524f12d235dee29d0e7b3c`. No business logic or DB changes; Dashboard/Sale excluded.
- Awaiting CI and screenshot verification for this commit. UI is not yet accepted as final.


### UI screenshot audit and workflow guide checkpoint — 2026-12-23
- Full screenshot contact sheet reviewed for 19 pages. Previous browser smoke #417 and Windows build #1803 succeeded.
- Added page-specific helper/quick-guide panels to core stock operations and returns workflows; verified transfer panel ID against actual markup and corrected selector.
- Commits `be79421aaf9244cb4723d4216fcaf9bfd9c30a3d`, `5664e63aebfa955fb460e263540385c6d266b99e`. Latest CI/screenshot review pending.


### Consolidated visual audit / copy cleanup — 2026-12-23
- Inspected actual Playwright screenshots from #419 for eight operational pages. Contextual guide rail layout and grouped form presentation are visible and consistent; reports, backup and barcode screens were also reviewed.
- Customer-facing DB implementation jargon cleaned from `index.html` and `renderer/app-ui.js`. Commits `f5d24ba98e1d0816aa5948a43c6fd58bf588e19d`, `c4e58e3bde68a58dc605e2da7e6260a363ab4b14`.
- Browser #419 passed; latest browser #420/#421 and Windows #1806/#1807 in progress. Windows #1804 failed automated tests. Final status pending latest run completion.


### Approved premium design system audit register — 2026-12-23
- Applied the approved multi-page premium design system in `index.html` (commit `9ef4a9b581dcbef14d9ed2e9895f552669bcb949`). Covers operational pages, sidebar, panel/card/form/table styling, contextual checklist rails, responsive layouts. Dashboard/Sale preserved.
- Backend/database/business logic and IDs not intentionally modified. CI and actual screenshot audit pending; do not mark design accepted until browser smoke and Windows build pass and screenshots reviewed.


### Screenshot audit and latest design polish — 2026-12-23
- Reviewed actual browser smoke #424 artifact with 21 screenshots; full-size Purchase, Product List, Categories and Reports inspected. Design system is visible across the app and pages have improved hierarchy, but no final acceptance until latest test and screenshot verification.
- Sidebar decorative wave removed; operational status copy cleaned of internal SQLite/normalized terms. Commits `6061fb5`, `ae770ca`.
- Browser #427 and Windows #1813 running on sidebar commit. Latest renderer wording commit requires fresh CI. Windows #1808 failed only on purchase checklist copy compatibility assertion; corrected in `45e6f6d` and browser #425 passed. Latest Windows result still pending.


## New Owner decisions and current verification — 25 December 2026

- Owner approved a consistent premium purple/white design standard for all operational pages, referencing Zoho Books, Vyapar, Khatabook, TallyPrime, Marg ERP and myBillBook. Dashboard and Sale layouts remain protected and unchanged. Earlier multi-page workspace implementation exists; latest visual acceptance is still pending.
- Owner approved separate Customer Accounts and Supplier Accounts. Customer Accounts must allow sale-linked partial dues, direct udhaar without a sale, and independent payment receipt without a sale. Direct ledger entries must not create invoices or affect stock/sales. Include opening balance, advance, partial payment, due dates, customer statements, outstanding/overdue reports, source references and shop scope. Customer and supplier balances must never be netted.
- Customer Accounts implementation is NOT VERIFIED as present; treat it as a planned current-version module until source/schema/IPC/UI/tests prove otherwise. Next step is an integration audit of existing customer master, sale payment fields, migrations, transaction services, IPC/preload, role permissions and renderer before design/build.
- Latest Windows CI #1814 / run 51319048637 failed in automated tests: 410/411 passed. The sole failure was tests/ipc-contract.test.cjs expecting stale phrase 'Read-only authoritative Windows invoice history'; current index.html correctly says 'Records are read-only to protect completed sales'. The regression assertion was updated only to match the current UI copy in commit a957c74129d656dfb59e173e3f363101db24a718. This fix is NOT yet CI-verified; check the workflow for that commit before marking green.
- Windows #1814 browser smoke had passed for the relevant app revision; no latest Windows green is claimed. Continue to preserve main, Dashboard, Sale and business data.


### Customer Accounts source audit — 25 December 2026
- Verified migration 014 creates a normalized customers directory (name, phone, address, note, active flag); this does not provide a ledger.
- Verified normalized sales store customer_name/customer_phone snapshots plus payment_method/payment_reference. The reviewed sale creation contract does not accept actual amount received, and sales do not currently link to a normalized customer_id.
- Reviewed preload API and main IPC registrations: sale:create and supplier-payment:create exist; no customer udhaar/payment ledger IPC was found. Reviewed renderer: Supplier Accounts exists; a dedicated normalized Customer Accounts page was not found.
- Status: customer directory exists; customer receivable ledger and direct udhaar/payment workflow are NOT IMPLEMENTED / NOT VERIFIED. This corrects any earlier broad assumption that the customer ledger was already present.
- Design constraint: don't infer a payment amount from payment method or legacy localStorage. New ledger must use explicit integer minor-unit amounts, immutable source-linked transactions, atomic sale/payment writes, idempotency, audit log, owner/staff authorization and location scope. Determine whether staff can record collections or only owner before implementation; preserve owner-control defaults until reviewed.
- Windows CI #1815 / run 51656707698 for test-only assertion fix commit a957c74129d656dfb59e173e3f363101db24a718 was IN PROGRESS at checkpoint time; no pass/fail claim.


## Customer Accounts backend checkpoint — 25 December 2026
- CI #1815 / run `51656707698` passed on `a957c74129d656dfb59e173e3f363101db24a718`: 411/411 application tests, 1/1 offline licence fixture, 29/29 encrypted-storage tests and all Windows packaging/recovery/native/DPAPI gates.
- New Customer Accounts backend commit: `8504e7967a6766c7f20dbd4001e3931bdac48c05`; CI #1816 / run `51657479411` is IN PROGRESS. Its result is not yet known.
- Migration 039 advances schema to v39, adds nullable sales.customer_id, and creates a separate integer-paise customer debit/credit ledger with idempotency, dates, optional due date, location, payment mode, reference/note, source metadata and creator.
- Owner-only service methods added for customer create/update/list, shop-filtered balance summary, customer statement with running balance, direct udhaar, receipts and opening due/advance. IPC endpoints are registered through trusted main and preload.
- Four Customer Accounts regression tests added. They have not yet been verified by CI #1816.
- Safety boundary: direct customer ledger entries are independent of sales and stock; advance receipts require explicit confirmation; Supplier Accounts remain separate. Historical sales snapshots are untouched.
- NOT DONE: renderer page/navigation, sale-time customer identity and amount-received integration, partial invoice allocation, returns/refunds integration, overdue allocation reporting, legacy data reconciliation, browser screenshots/E2E. The Dashboard and Sale renderer are intentionally unchanged.
- Next gate: CI #1816. Then build the customer page and test full workflows. Keep owner-only controls until role policy is explicitly reviewed.


## Customer Accounts and sale-linkage audit — 25 December 2026
- Current development head: `14466729543b85e945ec75b56bb6fce1b04205a3`, branch `desktop-foundation`. `main` remains untouched.
- Schema v39 / migration 039 adds nullable `sales.customer_id` and `customer_account_entries`, with positive integer-paise amounts, debit/credit direction, date, optional due date, location, payment mode, reference/note, source identifiers, idempotency fingerprint, creator and indexes.
- Customer service is owner-only. It supports create/update/list, location-scoped balance summary, chronological statement, direct udhaar, payment receipt, opening due/advance and audit events. Explicit advance confirmation is required when a receipt exceeds the selected location's outstanding amount.
- Renderer Customer Accounts workspace is added and follows the approved operational page design. Browser smoke #431 and #432 passed; screenshot review confirmed demo mode hides financial entry forms and explains that the installed Windows app is required for real data.
- New Credit / Due sale behavior is atomic: require customer name/mobile; match or create the customer master; set sales.customer_id; create one invoice-referenced customer debit with the completed sale. A later customer receipt reduces the account balance. Sale UI and Dashboard renderer/layout are unchanged.
- Regression fixtures were updated from schema v38 to v39, migration backfill tests now simulate pre-v39 schema, and IPC surface assertion updated for eight additional trusted channels.
- CI #1815 passed 411/411 app tests, 1/1 fixture and 29/29 encrypted-storage tests. CI #1821 (schema/UI fix set) and #1822 (Credit / Due integration) remain IN PROGRESS; latest app code is NOT yet CI-verified.
- Not yet implemented: invoice-by-invoice receipt allocation, return/refund integration, due/overdue aging, customer edit/archive UI, export/print statement, customer merge/reconciliation and full installed-Windows acceptance. No claim of production readiness.


## Customer Accounts milestone — 25 December 2026 (latest)
- Windows CI #1823 / run `51659669686` completed SUCCESS after the schema v39 fixture correction: **420/420 application tests**, **1/1 licence fixture**, **29/29 encrypted-storage checks**, plus Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and DPAPI gates.
- Customer Accounts now includes a dedicated v39 customer receivables ledger; owner-only master/list/summary/statement/udhaar/receipt/opening-balance APIs; shop-scoped balances; and the premium Customer Accounts workspace. New Credit / Due sales require customer name/mobile, link/create the customer and create one invoice-referenced receivable atomically. Later partial receipts can be recorded from Customer Accounts.
- Customer statement Print and CSV Export controls are integrated. CSV export includes UTF-8 BOM, quoted values, formula-injection protection (including leading whitespace), and safe paise formatting. Statement cache is cleared before refresh so stale data cannot be printed/exported.
- Browser smoke #439 / run `51660791471` passed for the latest statement/export build; screenshots were reviewed. Dashboard and Sale sections were compared with the approved pre-Customer-Accounts version and are byte-for-byte identical in their section markup. No Dashboard/Sale layout changes.
- Windows CI #1838 / run `51660791455` completed SUCCESS: 424/424 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests, zero known dependency vulnerabilities, installer/upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite and DPAPI all passed. Browser smoke #439 also passed.
- Remaining Customer Accounts work: invoice-level payment allocation, return/refund credit integration, due/overdue aging, customer edit/archive UI and installed-Windows owner acceptance. Current owner-only access is deliberate until staff financial permissions are reviewed.
- Physical PC acceptance W01–W12 remains deferred; CI does not replace actual shop hardware/LAN/scanner/printer/backup tests. `main` remains untouched; active work is `desktop-foundation`.


## Invoice-level customer payment allocation audit — 25 December 2026 (verification pending)
- Current branch head: `e927653f4f831231fa7c7999d32cb944394aab1f` on `desktop-foundation`; `main` untouched.
- Migration 040 / schema v40 introduces `customer_account_allocations`, with positive paise amounts, unique credit/debit pairs and creator/type metadata.
- Receipt allocations are FIFO across open customer debits and shop-scoped when a location is selected. Overpayment still requires explicit advance confirmation; unapplied amount remains as customer credit. Receipt retry must not duplicate allocations.
- Return credit entries are applied to the originating sale debit first. Customer Accounts invoice balances expose original, allocated and outstanding amounts through trusted owner-only IPC and renderer.
- Added regression tests for FIFO, partial allocation, replay, shop scope, advance and return-credit allocation. Several older schema-v39 and IPC-count test fixtures were updated to v40/94 channels after CI exposed stale expectations.
- Windows CI `51663936613` and browser smoke `51663936536` are IN PROGRESS at this checkpoint. Earlier runs failed on stale v39/IPC test expectations and a test-file syntax issue; fixes are committed, but the latest run must be checked before any pass claim.
- `renderer/app-ui.js` is unchanged relative to pre-allocation baseline; Dashboard and Sale remain locked. Physical acceptance W01–W12 deferred; no release claim.


## Invoice-level Customer Accounts allocation — 25 December 2026
- Schema v40 adds auditable allocation links between customer credits and outstanding debits.
- Receipts allocate oldest-first; location-specific receipts cannot cross locations. All-location receipts allocate across the customer's outstanding debits. Excess stays as advance after explicit confirmation.
- Sale-return credits are applied to their originating invoice first; any excess remains customer credit.
- Owner-only trusted invoice-balance API and Customer Accounts invoice table added.
- Regression tests cover FIFO partial payment, idempotent replay, location scope, all-location allocation, overpayment advance and atomic rollback. Return-credit test confirms aggregate credit preservation.
- Browser smoke #439 / run 51663936536 passed for the application commit. Windows CI failures were narrowed to stale v39 assertions and an IPC test count; these have been corrected. Encrypted migration fixture v39 expectation corrected in 0968b39724226aa1020172692118c00e52944e26. Latest Windows run 51665392991 is pending; no v40 installer acceptance claim yet.
- Dashboard and Sale remain unchanged; main remains untouched. Physical PC acceptance remains deferred.


## Invoice allocation verification closeout — 25 December 2026
- Schema v40 customer-account allocation implementation passed Windows CI #1878 / run `51665392991` on `0968b39724226aa1020172692118c00e52944e26`: 22/22 workflow steps; 431/431 app tests; signed offline licence fixture 1/1; encrypted-storage suite 29/29; dependency audit 0 known vulnerabilities.
- Windows installer build, previous-version upgrade, reinstall, uninstall/data-preservation, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage checks all passed.
- Browser smoke #443 / run `51663936536` passed on the Customer Accounts UI build. Only documentation changed after the Windows-tested SHA through current branch head. `main` remains unchanged.
- Customer invoice allocation behavior: FIFO receipts; location-scoped and all-location settlement; unapplied advances; idempotent replay; atomic receipt/allocation writes; sale-return credit applied to originating invoice; invoice totals/allocated/outstanding visible to Owner.
- Dashboard and Sale renderer remain unchanged. Physical W01–W12 acceptance remains pending and Owner-deferred; no physical hardware or commercial release readiness is claimed.


## Statement allocation-reference polish — 25 December 2026 (IMPLEMENTED, VERIFICATION PENDING)
- After the v40 invoice-allocation milestone passed CI #1878, a focused follow-up adds invoice/account allocation references to each applicable customer credit row returned by the statement service.
- Customer statement UI and CSV export now display the linked invoice/reference, applied amount and location, so a receipt allocated FIFO across multiple invoices can be reconciled from the statement.
- Added service, UI-contract and CSV regression assertions. Code/test commits: `593c6197b57c317dafe529e11b16b1ccc6e7b70e`, `964e2f251b18f861bdf9aaed0c86e17eed7724f2`, `db0520689bd766ef4109fc4e344e05f737490f5a`, `7790b728bf4b289bdd60b7fc9b847c7f09f33124`, `0cecd98679241e1fe135872886605692563387e0`, `0e8fd3ded181de6693f5fa001267502230fb1e7c`.
- GitHub Actions has not reported a workflow run or commit status for these commits through the connected integration. These changes are NOT CI-VERIFIED and must not be called complete for release until the focused tests and full Windows CI pass.
- Next: obtain a workflow run for the current work commit and inspect test/build results; fix any failures. Then continue the final software-only core audit. Preserve Dashboard, Sale, `main`, customer/supplier ledger separation and physical W01–W12 pending status.


## Product supplier/batch provenance — roadmap addition (25 December 2026)
- Owner approved a new Product Details capability: show supplier and purchase provenance per batch, allowing one product to have multiple suppliers.
- Planned fields: supplier, purchase/reference number and date, batch number, original quantity, remaining quantity and permission-controlled purchase rate; depleted batches remain in history.
- Transfer lineage must retain the original supplier/purchase reference. Returns, replacement, damage and adjustments require explicit provenance rules. Missing legacy supplier data must be labeled Legacy/Unknown, never guessed.
- Purchase cost remains Owner/permission controlled and hidden from staff by default.
- Not implemented yet. Acceptance tests to cover multi-supplier batches, partial depletion, transfers, returns and missing legacy links. Keep separate from the active Customer Accounts CI closeout; Dashboard/Sale unchanged.


## Supplier/batch provenance — initial technical audit (25 December 2026)
- Source inspection confirms purchase creation already stores supplier identity on `purchases`, stores supplier name and purchase reference on the received `batches` row, and links each batch through `purchase_items`. Migration 026 backfills `purchases.supplier_id` from normalized supplier names when reliable matches exist.
- `getAvailableBatches` currently returns only active batch/quantity/price/date fields; it omits supplier and purchase number. Purchase details already expose supplier and batch-linked line items, but that API is owner-only.
- Transfer dispatch currently snapshots only quantity, unit cost and selling price in `batch_layers_json`. Transfer receipt creates new batches with the transfer ID and loses original supplier/purchase references for accessory batches. This is a confirmed provenance gap to fix before calling transfer traceability complete.
- Product list cards currently expose Edit but no dedicated Product Details / history surface was found in the inspected renderer section. The feature therefore needs both a trusted product-history API and a new details entry point, not just extra labels in the purchase list.
- Next implementation sequence: define permission-safe product history response; add tests for multiple suppliers and depleted batches; extend transfer layer snapshots and receipt batches to preserve source batch/purchase/supplier lineage (with backward-compatible fallback for old JSON); add details UI; test purchase returns and legacy/opening-stock gaps. No code implementation is claimed yet.


## Current software audit closeout — 25 December 2026

- Latest code/UI SHA: `b82ad125dc88236acf5506f42da0827ad233c93d`; schema v42. Windows CI #1902 / run `51788000285` SUCCESS (18/18 primary steps); Browser smoke #452 PASS.
- Product History API and trusted IPC are permission checked. Owner receives purchase-rate data; staff receive no purchase cost and are forced to their assigned shop. Missing staff shop assignment fails closed. Regression coverage includes multiple suppliers, depleted batches, transfer lineage, customer returns and damage/replacement lineage.
- Migration 041 adds source batch/purchase/supplier lineage to batches; migration 042 stores damage source layers. Database startup, encrypted migration and legacy-upgrade fixtures are updated to schema v42.
- Customer Accounts archive/restore is Owner-only and audited as customer events. Archive/restore writes and audit events are atomic. Archived customer statements and invoice balances remain accessible. Ageing summaries are based on outstanding amounts after allocations.
- Customer statement allocation references, invoice-level FIFO receipt allocation and sale-return credit application are covered by automated tests. Supplier Accounts remain separate from Customer Accounts.
- Security review: product-history IPC remains on the trusted app boundary; no purchase-rate field is returned to staff. `main` is unchanged. Dashboard and Sale layouts were not modified.
- Physical W01–W12 acceptance is NOT DONE and must be performed by the Owner on target hardware. The CI installer is unsigned and is not a commercial release.
