# Shekh Stock — owner Windows release acceptance

**Target branch:** `desktop-foundation`  
**Purpose:** Validate the packaged Windows application on real hardware before live business data is used.  
**Latest workflow validation:** Windows CI #1791 / run `50877055163` SUCCESS (22/22 steps) on 22 December 2026. This validates workflow/Dependabot trigger changes only; the latest application/package test baseline remains CI #1789.
**Safety rule:** Use disposable test data and a separate test shop/user. Do not experiment on the only copy of real business data. Keep the recovery code offline and separate from the PC.

## Latest verified application/package CI baseline — 21 December 2026

Workflow guard follow-up: CI #1791 / run `50877055163` completed SUCCESS (22/22 steps) on 22 December 2026. It validates the Dependabot workflow path and does not change the tested application/package SHA. The application/package evidence below remains CI #1789.

Windows workflow #1789 (run ID `50786160245`) completed successfully on Windows package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` (application code baseline `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62`):
- 410/410 application tests.
- 1/1 signed offline licence fixture round-trip.
- 29/29 encrypted-storage tests.
- Dependency audit: 0 known vulnerabilities.
- 22/22 Windows workflow steps.
- Schema v38 migration and encrypted-migration fixture checks.
- Previous/current Windows installer builds, upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage checks.
- Latest test installer artifact from Windows CI #1791 is ID `17471083888` (run `50877055163`), expires 4 January 2027. It is unsigned and is not a commercial release.

Later `desktop-foundation` documentation commits do not change the tested application code. `main` remains untouched. This automated baseline does not replace the real-PC checks below.

## Supplemental verification — 18 December 2026

- Browser smoke run #392 (run ID `50332439244`) passed all business-flow checks and uploaded artifact `17242666568`.
- Fresh visual audit run #393 (run ID `50336319569`) passed on commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1`; artifact `17244077843` contains 20 screenshots, with navigation exercised across 23 sections. The screenshot harness now uses real sidebar clicks so each captured page highlights its matching navigation item.
- GitHub Actions use Node 24-compatible v7 action majors. The app/test/build runtime remains Node 22. Browser run #392 logs contain no Node 20 action-runtime or Node deprecation warnings.
- Installer signing remains blocked until a trusted certificate is supplied; see `docs/RELEASE-SIGNING.md`.

## Historical Windows CI verification — 19 December 2026 (release workflow guard)

- Windows CI #1761 / run `50522514859` completed SUCCESS on the `desktop-foundation` workflow-guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`.
- Previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, encrypted SQLite native module and Windows DPAPI safeStorage all passed; dependency review and automated tests passed.
- The manual-dispatch branch guard was exercised by the successful run. Installer upload was correctly skipped because the repository remains public; no installer was distributed.
- This is automated CI evidence only. W01–W12 still require physical Owner acceptance on the intended Windows PC(s).

## Latest Windows CI verification — 21 December 2026

- Windows run #1789 (run ID `50786160245`) passed on Windows package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`; all 22 workflow steps succeeded.
- Application tests: 410/410; signed offline fixture: 1/1; encrypted-storage suite: 29/29; dependency audit: 0 known vulnerabilities.
- Schema v38 migration and encrypted migration fixture passed. Sale-line product-name snapshots preserve historical invoice descriptions after a product-master rename.
- Installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation, first-run Owner recovery, native SQLite and Windows DPAPI safeStorage checks passed in CI.
- Artifact ID `17431502556` is an Owner-approved, unsigned test installer and expires 4 January 2027. It is not a signed commercial release.
- These are automated checks only. W01–W12 remain **PHYSICAL TEST PENDING** until the Owner performs them on the intended hardware. Do not infer physical acceptance from CI.
- Application-code SHA is the tested baseline; documentation-only commits do not change it. `main` remains untouched.

## Acceptance checklist

| ID | Test | Procedure | Pass condition |
|---|---|---|---|
| W01 | Fresh install and first owner | Install the CI installer on the intended Windows PC; launch and create the owner account. | App opens without browser dependency; owner setup completes; no blank screen or missing native module. |
| W02 | Restart and offline persistence | Add clearly labelled dummy products, batches and one test sale. Close the app, disconnect internet, restart Windows and reopen. | The same test records remain; no internet is required for local-host use. |
| W03 | Recovery-code handling | Confirm the owner recovery code is written down and stored separately from the PC. Do not post it in chat or store it beside the database. | Owner can locate the recovery code independently; no code is exposed to staff. |
| W04 | Encrypted backup to second disk | Connect/select a second physical HDD or external drive as backup destination. Trigger backup and verify its completion/status. | A new encrypted backup is present on the second physical device, not merely another folder on the system disk. |
| W05 | Restore drill (disposable copy) | Use a disposable test database/backup. Restore it through the app's supported owner flow. | Restore validates and completes; expected test records return; failure leaves the active database intact. |
| W06 | Replacement-PC/profile recovery | On a spare Windows profile or replacement test PC, follow the documented recovery process with a copy of the encrypted database and the separately stored recovery code. | Data opens under the new profile only through the recovery procedure; copying only the DB file is not treated as sufficient. |
| W07 | Shop permission isolation | Create two test shops and staff logins. Sign in as Shop A staff and try to view/change Shop B stock and owner-only settings; repeat for Shop B. | Staff can access only assigned-shop workflows; backend rejects forbidden actions, not just hidden buttons. |
| W08 | Stock and accounting reconciliation | Enter dummy purchase batches with known costs/prices; test FIFO and manual batch sale, accessory quantity, mobile IMEI sale, good/damaged return, partial transfer and replacement. | Physical/test ledger quantities, IMEI states, purchase cost, sale total, profit and separate damage loss all reconcile exactly. |
| W09 | GST invoice checks | Use test products with known GST rates. Check inclusive/exclusive pricing, discount allocation, intra-state and inter-state tax split, and invoice print. | Taxable value, CGST/SGST or IGST, rounding and invoice totals match a manually calculated test sheet. Have the accountant approve tax treatment before live GST use. |
| W10 | Private LAN host/client | Connect two physical PCs on the private LAN. Pair one shop client; test concurrent sales/returns, host restart, revoked device, wrong-shop staff, certificate mismatch and a dropped response/retry. | Only paired and authorized devices work; no duplicate sale on retry; clients clearly report host unavailability and do not create a separate local stock ledger. |
| W11 | Barcode scanner and printer | Test the actual scanner in sale flow and print both agreed label sizes using the intended printer. | Scan adds the correct product/batch to the invoice without a second manual add; printed labels scan back to the correct item/price. |
| W12 | Backup retention and failure behavior | Verify daily snapshot visibility and retention configuration. If safe, test an unavailable backup destination using dummy data. | Existing valid backups are preserved; failures are clearly reported; app does not claim backup success when it failed. |

## Required evidence to record

For each test, record only:
- Test ID and PASS / FAIL / BLOCKED.
- App version and Windows version.
- Short error text or screenshot with customer data, IMEI, passwords, recovery code and other secrets hidden.
- For quantity/accounting tests, dummy values used and expected versus actual totals.

Never share passwords, recovery codes, device credentials, database keys, customer details or real IMEIs in chat.

## Release decision

- **GO for controlled pilot only** after W01–W09 pass and a verified second-device backup/recovery drill is complete.
- **GO for multi-shop LAN pilot** only after W10 passes on the actual shop network.
- **GO for barcode workflow** only after W11 passes with the actual scanner and printer.
- A CI pass alone is not production approval. Keep the installer unsigned until a trusted code-signing certificate is configured and signing is verified.
- If a test fails, stop that test, preserve the current database and backup, capture redacted evidence, and fix the issue on `desktop-foundation`. Do not migrate live business data until the blocking failure is resolved.

## Current blockers

- Real owner-PC install/restart and offline persistence.
- Separate second-HDD backup and restore drill.
- Replacement Windows profile/PC recovery.
- Physical two-PC LAN and authorization/retry acceptance.
- Real scanner and printer checks for both label sizes.
- Owner/accountant approval of GST invoice examples.
- Code signing.


## Latest Windows CI verification — 19 December 2026

- Windows run #1740 (run ID `50492998872`) completed successfully on code SHA `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`.
- 401/401 application tests and 29/29 encrypted migration prototype tests passed; all 22 workflow steps passed.
- Schema v36 exact FIFO cost-layer migration and partial-return allocation regression are included in this code checkpoint.
- Automated success does not mark W01–W12 physically accepted. Continue with the checklist above on disposable test data.


- Windows run #1579 (run ID `50332176931`) completed successfully; all 18 primary steps passed.
- Full app tests: **335/335 passed**; isolated encryption suite: **29/29 passed**; npm audit: **0 vulnerabilities**.
- Previous-version install, in-place upgrade, same-version reinstall, native-module checks, uninstall and user-data preservation passed.
- Fresh install/owner recovery smoke passed, including simulated DPAPI key loss and re-protection. Electron 45 encrypted SQLite/backup/restore and Windows DPAPI safeStorage round-trip passed.
- Installer artifact ID: `17242961517`; dependency lockfile artifact ID: `17243680451`.
- Workflow uses v7 GitHub Actions. No Node 20 action-runtime or `punycode`/`url.parse` warning appeared; npm does emit a separate upstream deprecation notice for `boolean@3.2.0`. Security audit reports zero vulnerabilities.
- This completes the **automated Windows CI gate only**. W01–W12 below still require physical owner-PC, second-drive, replacement-profile, shop/LAN, GST and barcode hardware acceptance. Installer remains unsigned pending a trusted certificate.


## Fresh visual audit record — 18 December 2026

- Browser run #393 (`50336319569`) passed; artifact `17244077843` contains 20 manually reviewed page screenshots. Navigation was checked across 23 sections and no browser runtime errors were reported.
- Screenshot capture now clicks the actual sidebar item before taking each screenshot, preventing stale active-navigation highlights. Dashboard was reviewed and left unchanged.
- This remains a browser/sample-data visual audit; it does not count as physical owner-PC acceptance W01–W12.
