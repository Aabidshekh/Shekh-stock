# SHEKH STOCK — SESSION HANDOFF

> Full ordered plan: `docs/MASTER-PROJECT-ROADMAP.md`. Current verified release status: `docs/CURRENT-AUDIT-REGISTER.md`.

Last updated: 21 December 2026 — schema v38, CI #1785 and final Dashboard/permissions/LAN audit reconciled; Owner-deferred PC acceptance remains pending

## Current verified checkpoint — 21 December 2026

- Branch `desktop-foundation` HEAD before this documentation batch: `de03ab9369067de2f4fa70c5220b932b7c230aae`. Windows CI #1785 / run `50756039274`: SUCCESS, 22/22 steps.
- 408/408 application tests, 1/1 signed offline licence fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities.
- Schema v38: sale-line product-name snapshot migration and encrypted migration fixture passed. Installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and Windows DPAPI smoke checks passed in CI.
- Dashboard audit: Today default, DD-MM-YY manual date lookup, validated backend dates and Asia/Kolkata date boundaries confirmed. Tests reconcile Today/yesterday, Shop/Godown scopes, sales history, inventory valuation and profit. Theme/layout preserved.
- Sales/barcode/GST source audit: scanner input auto-adds recognized IMEI, batch barcode or product SKU to invoice cart; completed sales and lines are protected by database read-only triggers; GST/non-GST snapshots and inclusive/exclusive/mixed-rate/discount calculations are covered by tests. Physical scanner/printer and accountant acceptance remain pending.
- Owner/Staff and LAN audit: trusted-frame IPC, staff assigned-shop isolation, forced paired-device location, Owner-only sensitive endpoints, cost/profit redaction, staff session revocation, device revocation, LAN allowlist and persistent replay guard reviewed. Cross-shop spoof/price-override no-write tests and paired-shop E2E tests pass. No confirmed bypass found.
- Public installer artifact upload is enabled with Owner approval. Artifact ID `17419141620`, expiry 4 January 2027. Repository is public; installer is unsigned. Treat as test build only, not a commercial release.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`. Physical W01–W12 remain deferred by Owner. Commercial signing, privacy and production licence policy remain Owner actions.

## Next task

Software-side Dashboard, Owner/Staff and LAN authorization audits are closed at schema v38. Do not repeat without a new defect. Wait for Owner to resume physical W01–W12; until then, continue only reproducible software-defect fixes and documentation. Never change `main`, repository visibility, signing or production licence enforcement without approval.

## Mandatory continuation

1. Check `desktop-foundation` HEAD and the latest Windows CI for the latest application-code SHA.
2. Continue from the exact next task in the master roadmap; do not restart completed audits without a new failure or discrepancy.
3. User saying **OK** means continue the next task without asking again. Ask only when an Owner decision, physical action or missing input genuinely blocks progress.
4. After each meaningful batch, update roadmap and handoff with commit, tests, CI evidence, limits and next task.
5. Report concisely: **Complete / Pending / Next**.

## Current continuation checkpoint — 20 December 2026

- Application/test SHA: `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; CI #1759 passed 407/407 application tests, 1/1 signed-fixture round-trip, 29/29 isolated encryption tests and dependency audit with 0 known vulnerabilities.
- CI #1761 / run `50522514859` passed workflow guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`; it re-ran the same test baseline and confirms the workflow-only branch guard.
- Source review on 20 Dec: IPC storage handlers, migration chain v1–v36, automatic backup/restore and licensing request integration reviewed; no confirmed new defect found.
- Owner activation-request export is already in Settings/trusted IPC. Production activation import/status/startup verification, production key, seat and feature enforcement are not active.
- Repository remains public; installer upload is gated to private repositories and installer remains unsigned. Do not distribute it.
- Physical W01–W12 remain deferred. Owner actions still block production licensing/signing/privacy changes.

## Guardrails

- Repository: `Aabidshekh/Shekh-stock`.
- Work branch only: `desktop-foundation`.
- Never modify/merge/rebase `main` without explicit approval.
- Preserve the approved Dashboard theme/layout.
- Final current product is Windows-installed Electron desktop software, offline-first; not browser-only.
- No photos in the business database.
- Do not change repository visibility, branch protections or delete public artifacts without Owner approval.
- Do not deliver installers repeatedly; only after a major milestone or when Owner asks to test.
- Never call CI checks physical shop acceptance.

## Latest release-gate checkpoint — CI #1759 / #1761

- Application-code CI #1759 / run `50519725498`, SHA `fa767b82e9a91ff93fb6a894525d8d479142bc1f`: SUCCESS; 407/407 application tests, 1/1 signed-fixture round-trip, 29/29 isolated encryption tests, 0 known dependency vulnerabilities. Installer build, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI steps passed.
- Workflow CI #1761 / run `50522514859`, guard-only commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`: SUCCESS; it re-ran the same application baseline and verified branch protection logic. Installer artifact upload was skipped because repository is public.
- Latest source audits reviewed IPC storage scope, schema migrations v1–v36, automatic backup/restore and licensing activation-request boundary; no confirmed new defect found.
- Owner-only activation-request export is already integrated in Settings/trusted IPC. Production activation import/status/startup verification and all commercial enforcement remain unimplemented pending production key custody and Owner policy.
- Physical W01–W12 remain deferred by Owner; no CI result counts as physical acceptance.


## Owner instruction — physical testing deferred (19 December 2026)

- Owner has asked to postpone all PC testing. Do not prompt for W01 or attempt to mark any physical acceptance complete.
- Continue safe software-only tasks: focused code review, automated regression coverage, confirmed-defect fixes and release documentation.
- `docs/OWNER-RELEASE-DECISIONS.md` now consolidates the Owner-only items: repository privacy, trusted Authenticode certificate, licence seat/rehost/subscription/entitlement policy and production signing-key custody.
- Do not activate production licence enforcement or change repository settings without explicit Owner approval. No installer distribution while repository remains public.
- Latest tested application baseline remains `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; Windows workflow branch guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552` passed CI #1761 / run `50522514859`. Documentation/audit reconciliation commits are later than the app-code test SHA; current branch HEAD must be checked live.
- `main` remains untouched. Keep Dashboard theme/layout unchanged.

## Current branch and verification

- Latest application/test checkpoint: `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; later workflow-only guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552` passed CI #1761. Documentation commits follow; check live branch HEAD before the next source change. Earlier supplier/LAN commits and their CI evidence remain in the audit register.
- Full Windows CI #1751/#1752 verified real LAN sale/no-write regressions; #1753–#1755 verified supplier ledger received-status reconciliation; #1756/#1758 verified payment validation and staff Owner-only permissions; #1759 verified explicit LAN Owner-command deny-list. All these full Windows runs passed. Latest code/test commit `fa767b82e9a91ff93fb6a894525d8d479142bc1f`; #1759 SUCCESS, 22/22 steps. Browser Smoke #405 passed. Software-side audits are closed; next is Owner physical W01–W12 acceptance.
- Windows CI #1740 / run `50492998872`: SUCCESS, 22/22 workflow steps.
- Application tests: 407/407 passed; signed licence fixture: 1/1; isolated encryption prototype: 29/29 passed; latest verified dependency audit: 0 known vulnerabilities.
- Schema v36 exact FIFO cost-layer migration and partial-return allocation regression are included.
- Encrypted SQLite/WAL/wrong-key/backup, installer build/upgrade/reinstall/uninstall, Owner first-run recovery, native SQLite and Windows DPAPI safeStorage checks passed.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged. Next: Owner executes W01–W12 on actual hardware; commercial release gates remain separate.

## Completed in latest engineering batches

- Exact extended FIFO cost is stored per sale line with original cost layers; partial good/damaged returns allocate the original batch costs without average-cost rounding drift.
- Dashboard daily profit, profit summary and return history consume the exact cost totals with historical fallback for older rows.
- Supplier immutable-history association, supplier ledger stable-ID priority and purchase-return/payment idempotency protections have regression coverage.
- Transfer dispatch/partial receipt preserves accessory batch layers and exact mobile IMEI state.
- Dashboard chart zero-baseline handling preserves negative gross-profit values.
- Windows CI #1740 verified the combined code checkpoint.

## Godown Dashboard fix — verified

- Fixed Godown Dashboard scope: selected Godown location ID is now used for sales, profit and inventory instead of aggregating all shops and godowns.
- Added a regression in `tests/security-inventory.test.cjs`.
- Code commit: `12e9610448750067ee2330ceff64dc6971ec463b`.
- Windows CI #1741 / run `50502792865`: SUCCESS, all 22 workflow steps including automated tests, licence fixture, encrypted SQLite/WAL/backup, installer build/upgrade/reinstall/uninstall, Owner recovery, native SQLite and Windows DPAPI. Browser Smoke #404 / run `50502792951`: SUCCESS, all 15 workflow steps including every app page in Chromium.

## Latest supplier-ledger batch — CI pending\n\n- Closed a legacy-data integrity gap: when an old purchase has no supplier ID, a purchase return cannot be attributed to a different active supplier merely by submitting that supplier ID. The selected supplier name must match the original purchase supplier snapshot.\n- Code commit: `7ad39a724b71093d3cab8f7a45e5abb518b7855b`; regression test commit: `bbb97aaee953c14995ee4209fac4bc03c86a5275`.\n- GitHub workflow lookup returned no CI run for the test commit. Implementation and regression are present on `desktop-foundation`, but automated/Windows CI is still pending.\n- Staff boundary review has not found a confirmed bypass in the inspected service/IPC/LAN allowlist paths; audit remains open until remaining command paths and tests are reconciled.\n\n## Additional security regression — LAN paired-shop scope (CI pending)\n\n- Extended `tests/lan-client-end-to-end.test.cjs` to use the real commerce service for `inventory:overview`, `dashboard:summary`, and `sales:history`. It seeds two shops with different quantities, then attempts to spoof Shop B filters from a Shop A paired device. Assertions require only Shop A inventory, Shop A dashboard scope, no staff profit/cost fields, and no cross-shop sales.\n- Commit `27e052ad031c39a01b86f3b2da68de6c7327819b`. GitHub workflow lookup returned no run for this commit; test is committed but not CI-verified.\n- Source review of `shop-client-authorizer`, LAN command allowlist, paired-device authentication/revocation and replay guard found no confirmed bypass in reviewed paths. LAN review remains open pending full IPC/physical network acceptance.\n\n## Pending for current Windows release

- Owner physical acceptance W01–W12: Windows install/offline restart, Owner recovery, second HDD backup/restore, replacement PC/profile, staff isolation, stock/accounting/GST reconciliation, two-PC LAN, scanner/printer and retention/failure checks.
- Commercial/release Owner actions: decide repository privacy; obtain legitimate Authenticode certificate and protected CI signing secrets; finalize licence seats, rehost, offline grace/expiry, feature entitlements and production key custody.
- Third-party history adapters need a representative redacted export only if historical import is required.
- Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.

## Exact next task

Windows CI #1761 / run `50522514859` passed and verified the release workflow branch guard on commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`; all 19 primary steps completed. Backup/restore source audit reconfirmed existing safety tests; no confirmed defect was found. The next release task remains Owner physical acceptance W01–W12 on actual hardware with disposable data. This is BLOCKED until the Owner has the Windows PC(s), second HDD, LAN, scanner and printer available. Record each PASS/FAIL/BLOCKED and preserve backups before any repair. Do not mark physical tests complete from CI alone.

Never enable production licence enforcement without the Owner's policy choices and production key custody. Licence state must never block access to business data, inventory, invoices, backup, restore or export.


## Public installer artifact safeguard — 19 December 2026

- Updated .github/workflows/windows-build.yml so the installer artifact uploads only when github.event.repository.private == true.
- Public-repository Windows builds continue building and smoke-testing the installer, but skip publishing the installer artifact.
- Commit: `9d4fe5d4e60369829cfebd4d6cb02f6b96f90bfe`. Windows CI #1760 / run `50521565075` completed SUCCESS; installer upload was skipped because the repository is public. The later workflow branch guard was separately verified by CI #1761 / run `50522514859`.
- This prevents future public artifact uploads only. Existing public artifacts remain and must not be deleted without Owner approval.


## Latest continuation checkpoint — 20 December 2026 — mobile IMEI sale price fix CI verified

- Fixed a real SQLite desktop sale-path issue: mobile IMEI selection/scanning now sets the invoice price from the selected device's saved selling price. The product-master price no longer overrides that device-level price. Manual IMEI selection is covered too.
- Added end-to-end regression with intentionally different product and device prices; asserts scanned IMEI, exact selected device, auto-added cart item, quantity 1 and saved price.
- Code commit `50acae0f0d023751742dacc3349ae3856bd6942f`; test/workflow commit `6c1c1a4ca44f8c10343111e7a98ae7c79687c1c7`.
- Browser Smoke #407 SUCCESS, all 10 workflow steps. Windows CI #1762 SUCCESS, all 21 workflow steps, including application tests, dependency security review, signed licence fixture, encrypted SQLite/WAL/backup, Windows installer upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI safeStorage.
- Latest branch HEAD: `6c1c1a4ca44f8c10343111e7a98ae7c79687c1c7`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and untouched.
- No installer sent; Owner explicitly deferred PC testing. W01–W12 are still pending physical acceptance. Public repository decision, Authenticode certificate/signing, and production licensing policy/key custody remain external blockers.

## Exact next task — continue software-only final release audit

1. Audit sale/invoice/GST/profit and return edge cases against current source and regression tests.
2. Audit FIFO/batch price boundaries and full stock lifecycle (purchase, transfer, sale, return, damage, replacement, adjustment, supplier return).
3. Audit Dashboard date ranges and selected-location scope.
4. Audit staff/Owner authorization, IPC and paired-LAN command boundaries.
5. Fix only confirmed defects, add focused regressions, and rerun full Windows CI after each consolidated batch.
6. Keep PC hardware W01–W12 deferred until Owner is ready. Do not merge `main`, change the approved Dashboard design, publish installer artifacts from the public repo, or enable production licence enforcement without explicit Owner decisions.


## Latest continuation checkpoint — 21 December 2026 — Windows CI #1771 SUCCESS

- Current branch HEAD: `44dca1be55990127ab0453f9989b02c63f7bab48` on `desktop-foundation`; `main` untouched.
- Schema v37 includes immutable invoice HSN snapshot. GST inclusive/exclusive, mixed-rate, inter-state, discount and rounding regressions are included; Browser Smoke #409 passed.
- Windows CI #1771 / run `50751325334`: SUCCESS; all workflow steps passed, including automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage. Lockfile and installer artifacts uploaded.
- Installer artifact ID `17416993254` was downloaded; ZIP contents verified and it contains `Shekh Stock Setup 1.0.0.exe`. It is a public, unsigned test installer and expires 4 January 2027. Owner explicitly approved public artifact upload; repository visibility was not changed.
- PC acceptance remains deferred: W01–W12 are pending. Do not count CI as physical acceptance or prompt to run PC tests before Owner is ready.
- Continue safe software-only release audit and reconcile docs. Keep Dashboard design unchanged, do not touch `main`, and do not enable production licence enforcement or change repo visibility without Owner approval.
