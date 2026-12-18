# Shekh Stock — owner Windows release acceptance

**Target branch:** `desktop-foundation`  
**Purpose:** Validate the packaged Windows application on real hardware before live business data is used.  
**Safety rule:** Use disposable test data and a separate test shop/user. Do not experiment on the only copy of real business data. Keep the recovery code offline and separate from the PC.

## CI baseline already passed

Windows workflow run #1578 on code commit `af6af42544a53bf9ba66a970d4a24437309f4271` passed:
- 335/335 application tests.
- 29/29 isolated encryption tests.
- Dependency audit: 0 known vulnerabilities.
- Windows installer build, upgrade/reinstall/uninstall, first-run/owner recovery smoke, encrypted SQLite native-module, DPAPI safeStorage and artifact upload.

This automated baseline does not replace the real-PC checks below.

## Supplemental verification — 18 December 2026

- Browser smoke run #392 (run ID `50332439244`) passed all steps, including Chromium page checks, normalized Stock Out FIFO/manual/mobile IMEI, good/damaged Customer Return, barcode workflows, Dashboard date filters, SQLite hydration and screenshot artifact upload. Artifact ID: `17242666568`.
- GitHub Actions now use Node 24-compatible v7 action majors. The app/test/build runtime remains Node 22. Browser run #392 logs contain no Node 20 action-runtime or Node deprecation warnings.
- Windows run #1579 (run ID `50332176931`) passed the full application test step and isolated encrypted SQLite/WAL/wrong-key/backup suite. Its previous-version installer build has passed; current installer build and Windows upgrade/reinstall/first-run/native-module/DPAPI checks are still in progress. Do not mark the Windows CI release gate complete until the entire run succeeds.
- Installer signing remains blocked until a trusted certificate is supplied; see `docs/RELEASE-SIGNING.md`.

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


## Final Windows CI verification — 18 December 2026

- Windows run #1579 (run ID `50332176931`) completed successfully; all 18 primary steps passed.
- Full app tests: **335/335 passed**; isolated encryption suite: **29/29 passed**; npm audit: **0 vulnerabilities**.
- Previous-version install, in-place upgrade, same-version reinstall, native-module checks, uninstall and user-data preservation passed.
- Fresh install/owner recovery smoke passed, including simulated DPAPI key loss and re-protection. Electron 45 encrypted SQLite/backup/restore and Windows DPAPI safeStorage round-trip passed.
- Installer artifact ID: `17242961517`; dependency lockfile artifact ID: `17243680451`.
- Workflow uses v7 GitHub Actions. No Node 20 action-runtime or `punycode`/`url.parse` warning appeared; npm does emit a separate upstream deprecation notice for `boolean@3.2.0`. Security audit reports zero vulnerabilities.
- This completes the **automated Windows CI gate only**. W01–W12 below still require physical owner-PC, second-drive, replacement-profile, shop/LAN, GST and barcode hardware acceptance. Installer remains unsigned pending a trusted certificate.
