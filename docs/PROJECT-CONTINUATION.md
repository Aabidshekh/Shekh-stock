# Shekh Stock — Project Continuation Checkpoint

Last updated: 2026-12-19 (supplier GST UI CI #1746/#1748 passed; LAN sale automated tests passed in #1751; #1752 running)

## Live checkpoint — 19 December 2026

- Latest application/test commit: `8c8dc7a975218e5e4efa334ef800883dff49c460` (LAN E2E no-write assertion). Real sale service test `82e7a9a...`, HTTPS assertion correction `d0d0ba3...`. Supplier code/test commits `7ad39a7...` / `bbb97aa...` passed.
- Fixed Godown Dashboard location scope; selected Godown no longer queries all shop/godown locations. Regression added in `tests/security-inventory.test.cjs`.
- Windows CI #1741 / run `50502792865` and Browser Smoke #404 / run `50502792951` passed on the Godown scope fix. Supplier fix/regression passed CI #1742/#1743. Paired LAN E2E `27e052ad031c39a01b86f3b2da68de6c7327819b` passed FULL Windows CI #1745 / run `50504832486`. Supplier GST-inclusive label and regression tests passed full Windows CI #1746/#1748. Real LAN sale tests passed automated/encryption phases in #1751; installer/upgrade steps still running. Additional no-invoice-persisted assertion in #1752 is running.
- Next: verify full Windows CI #1751/#1752, then complete supplier ledger reconciliation and IPC/staff read/write scope audit. Do not repeat completed module reviews.
- Keep `main`, Dashboard design/theme, customer data and installer policy unchanged. Physical W01–W12 remain Owner acceptance tasks.

## How to resume in a new ChatGPT chat

1. Read this file first: `docs/PROJECT-CONTINUATION.md`.
2. Read the current release gate checklist: `docs/OWNER-WINDOWS-ACCEPTANCE.md`.
3. Read the current audit register: `docs/CURRENT-AUDIT-REGISTER.md`; then read `docs/DEEP-AUDIT-RESULTS.md`, `docs/RELEASE-STATUS-RECONCILIATION.md`, and `docs/ROADMAP.md`.
4. Check the live `desktop-foundation` branch HEAD and latest GitHub Actions run before changing code. This checkpoint is a handoff, not a substitute for checking the live repository.
5. Resume from **Next exact work**, without repeating completed audits unless new evidence requires it.
6. Work only on `desktop-foundation`. Do not merge, rebase, force-push, or modify `main` unless the owner explicitly approves.
7. After each meaningful task, update this checkpoint with the commit SHA, files changed, tests and results, completed/pending items, and the next exact task. Before ending a chat or when context is running low, update it again.

## Current priority reset — 18 December 2026

Owner confirmed the critical audit order:
1. Database & Backup/Restore audit (IN PROGRESS).
2. Permissions, Stock & Accounting audit.
3. LAN Security & Multi-PC audit.
4. Dashboard final verification.
5. Product Catalog and remaining page-by-page module audits.

Do not continue Product Catalog ahead of the three critical audits unless a critical regression requires it. Keep updates short: completed, current, pending, and next action. Continue autonomously without asking the owner to issue another OK between work items. At each meaningful milestone update this file and CURRENT-AUDIT-REGISTER.md.

### Current findings / CI gate
- Backup/restore source review has started: encrypted database key-store, encrypted backup validation, daily snapshots, configurable 1–365 day retention, path/symlink checks, plaintext legacy quarantine, staged restore, pre-restore safety backup, restore journal and startup recovery reviewed.
- Existing tests cover corrupt/wrong-key backup, symlink rejection, restore activation failure/rollback, crash recovery and unsupported Windows directory flush. Physical second-disk backup, restore drill and replacement-PC checks remain owner hardware acceptance (W04–W06/W12).
- Dashboard chart helper introduced a test expectation mismatch: Windows CI #1582–#1584 failed only at CSP test tests/csp-hardening.test.cjs because its script list omitted renderer/dashboard-chart.js; #1584 reported 338 pass / 1 fail. Browser smoke #396 passed.
- Corrected CSP test to include the helper in script source order and syntax checks. Fix commit: 7f021a5bee51ae2cde9b671239338a8d3a83f6a5. Fresh Windows CI must verify this correction before the Dashboard audit is closed.
- Audit register updated in commit 1a7e2551b349803a2f0d508bc366dba73ee046dd.

## Product scope and guardrails

- Current goal: finish the existing Windows desktop release foundation and its remaining software-side checks.
- Do not add future-phase modules to the current release scope: Android app, Repairing Workspace, and iPhone support remain later phases.
- Keep the already-approved Dashboard layout/theme unchanged.
- Final product is an installed Windows desktop app, not a browser-only product.
- Never claim the app is unhackable, fully production-proven, or comprehensively penetration-tested.
- Do not ask the owner to repeat requirements already recorded in the project documents.

## Branch and baseline

- Repository: https://github.com/Aabidshekh/Shekh-stock
- Working branch: `desktop-foundation`
- Main branch: `main` — leave untouched without explicit approval.
- Latest verified branch commit before this checkpoint refresh: `00969e5a0f31b3c006e1334aed61a7f5cc336997` (`docs: reconcile owner acceptance with final Windows and visual CI`). Live `main` remains `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`; no main changes. The most recent application-code baseline remains the Windows CI-tested app commit recorded below; newer commits are workflow/documentation maintenance. `main` remains `b056b4bbe3698c52d307ffaa99c03b58cede0cdc` and was not modified. Current compare: `desktop-foundation` is diverged from `main` (1,998 commits ahead / 2 behind); do not merge or rebase without explicit approval.
- Last known main SHA: `b056b4bbe3698c52d307ffaa99c03b58cede0cdc` (historical reference only; re-check live state).
- Previous branch comparison showed substantial divergence (about 1,964 commits ahead / 2 behind at that time). Do not merge or rebase based on this stale count; re-check before any future integration discussion.

## Verified baseline (as of 2026-12-18)

Latest verified Windows CI run:
- Run: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50309683473
- Run number: #1578
- Commit under test: `af6cf42544a53bf9ba66a970d4a24437309f4271`
- Result: passed.
- App tests: 335 passed, 0 failed/skipped.
- Isolated encryption prototype tests: 29 passed, 0 failed/skipped.
- Dependency audit: 0 known vulnerabilities at that run.
- Windows installer build, upgrade/reinstall/uninstall smoke, first-run/owner recovery smoke, encrypted SQLite native module smoke, Windows DPAPI safeStorage smoke, and artifact upload passed.
- Artifact ID: `17232463753`; 14-day retention from Dec 18, 2026, so it may expire around Jan 1, 2027. Do not assume it remains downloadable.
- A prior run #1577 failed; #1578 passed.
- Final restored-workflow browser smoke run #390 (run ID `50331702309`) passed every step: Chromium navigation/page checks and screenshot upload.
- GitHub Actions runtime maintenance: `.github/workflows/windows-build.yml` and `.github/workflows/ui-check.yml` now use `actions/checkout@v7`, `actions/setup-node@v7`, and `actions/upload-artifact@v7` in both workflows, which support the Node 24 Actions runtime. The app test/build Node version remains 22; `package-manager-cache: false` is explicit. Browser smoke #391 (run ID `50332186968`) passed page checks but exposed one overlooked v4 artifact uploader. All workflow actions are now v7; browser smoke #392 (run ID `50332439244`) passed every step, including screenshot artifact upload (artifact ID `17242666568`), with no Node 20 action warning or `punycode`/`url.parse` deprecation warnings in its logs. Windows installer/build run #1579 (run ID `50332176931`) has passed the full application test step and is continuing through encrypted prototype, installer and Windows smoke checks.

Known release caveats:
- Installer is unsigned because no code-signing certificate is configured.
- Prior CI emitted Node 20 runtime deprecation warnings from GitHub Actions v4 and transitive `punycode` / `url.parse` deprecation warnings. The action major versions have now been upgraded for Node 24 compatibility; browser run #391 passed; inspect Windows #1579 logs after completion for any remaining transitive `punycode` / `url.parse` warnings. The app runtime remains Node 22. Transitive deprecation warnings are maintenance warnings, not necessarily security vulnerabilities.
- Real-PC acceptance is still required. Passing CI is not a substitute for physical installation, backup restore, multi-PC LAN, printer/scanner, and business workflow checks.

## Already completed / documented

- Targeted deep audit of critical database, encryption, auth, backup/restore, inventory, sales, LAN, IPC, and CI paths (not a line-by-line review of every repository file and not a live penetration test).
- Audit/reconciliation docs:
  - `docs/RELEASE-STATUS-RECONCILIATION.md` — commit `c73fb9a3813c70c1003acf2c1e8d81d949d67cb9`
  - `docs/DEEP-AUDIT-RESULTS.md` — commit `27e833457656680f5214b1cf5dad4861464b528e`
  - `docs/OWNER-WINDOWS-ACCEPTANCE.md` — commit `488cf86d67fd86deceb56e79d537e027112af71b`
  - `docs/RELEASE-SIGNING.md` — records the unsigned-installer blocker and certificate/CI-secret verification steps.
  - `docs/PROJECT-CONTINUATION.md` — durable cross-chat handoff checkpoint.
- Encryption/DPAPI database protection, recovery handling, encrypted backups, staged restore, owner/staff role enforcement, shop scoping, transactional inventory/sales flows, and LAN command restrictions are implemented in the reviewed code paths. Physical acceptance remains pending.
- Acceptance checklist W01–W12 is in `docs/OWNER-WINDOWS-ACCEPTANCE.md`.
- Historical Architecture, Module Integration, Security Audit and Production Encryption Migration docs now carry current-status notices; old claims are explicitly marked historical/superseded. `docs/RELEASE-STATUS-RECONCILIATION.md`, `docs/DEEP-AUDIT-RESULTS.md`, and `docs/ROADMAP.md` were refreshed with the current browser/action-runtime status; `docs/OWNER-WINDOWS-ACCEPTANCE.md` records #392 and the in-progress #1579 gate.
- Business-flow test coverage reviewed: `tests/security-inventory.test.cjs` has real SQLite service tests for purchase/batches, FIFO/manual sale, returns, damage, replacement, stock-out, supplier returns, profit and location valuation; `tests/ipc-contract.test.cjs` checks trusted Stock Out/Return IPC adapters; `tests/supplier-ledger.test.cjs` covers supplier/GST arithmetic.
- Existing browser smoke workflow covers normalized Stock Out with FIFO/manual batch/exact mobile IMEI and Customer Return with good/damaged condition through a mocked desktop bridge; actual SQLite transaction behavior is covered separately by Node integration tests.
- Experimental duplicate UI assertions were removed after discovering the existing browser workflow already covered these flows. Final restored-workflow run #390 (run ID `50331702309`) passed every step.

## Next exact work

1. Authentication / owner recovery / staff roles audit is DONE — VERIFIED. Reviewed `electron/security/auth.cjs`, all 5 focused auth tests, `renderer/auth-ui.js`, IPC/preload contract tests, and `electron/host/shop-client-authorizer.cjs`; no concrete defect was found. Windows CI #1579 passed 335/335 app tests. This was a targeted source/test audit, not a live penetration test.
2. Dashboard/date filters/KPIs/profit audit is IN PROGRESS. The normalized SQLite summary is used by the installed Windows Dashboard; renderer calculates period start dates and SQL applies Asia/Kolkata (+330 minute) business-day boundaries. A concrete chart defect was fixed: negative gross profit was clipped by a zero-to-positive-only scale. `renderer/dashboard-chart.js` now supplies a zero-aware scale, `renderer/app-ui.js` plots losses below zero and anchors the sales area at zero, and `tests/dashboard-chart.test.cjs` adds four regression cases. Test-impact mapping includes the new test. Commits: `f61a788efbc3e5de523e897892c13743414f7e5f`, `44aee9d4ce3c181e15459652209e2fdfdee476d1`, `b1bf943a2733faa8c76d8c35a3b7b5f839211d11`, `fb997d4b32b8bf2cb833762e28c88657516f8aad`; script ordering in `index.html` verified at `b7c604d70d8f72b12f714e3b236cb78b11226926`. Windows/browser CI is pending; next verify it, then finish audit of date/history wiring, location scope, empty states, returns and damage-loss separation. Preserve the approved Dashboard design; do not mark complete until all edge cases and tests are verified.
3. Continue the remaining current-release modules in `docs/CURRENT-AUDIT-REGISTER.md`; after every meaningful task update both this checkpoint and the register with commit/test evidence and the next exact task.
2. P5-03 fresh all-pages visual audit is DONE — VERIFIED: browser run #393 (`50336319569`) passed; 20 page screenshots were captured in artifact `17244077843` and manually reviewed. Navigation was checked across 23 sections; page headings were within expected top offsets and no browser runtime errors were reported. Dashboard was visually reviewed but its approved design was not altered.
3. P5-04 visual-audit follow-up is DONE — VERIFIED: commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1` updates `.github/workflows/ui-check.yml` to use real sidebar clicks for screenshots, ensuring the highlighted navigation item matches the captured page. Browser run #393 passed all steps. No product UI defect was confirmed by this visual pass; screenshot-fixture state is sample data only.
4. P5-05 is re-scoped to **Private Demo & Commercial Release Verification** per the owner's already-approved commercial model. Public publishing is NOT intended; do not configure GitHub Pages or publish a public demo/source/installer. The local browser demo already exists (demo.html + demo-mode.js) with a dedicated sample-data storage namespace; verify its isolation and prepare controlled private demo delivery. Commercial licensing/activation is an approved requirement but is not implemented in the current code tree (no license/activation/device-limit module found in the recursive branch inventory). Track it as current-release work, not a new owner decision.
5. Keep the installer unsigned until a trusted code-signing certificate is configured and verified. W01–W12 physical acceptance still requires owner hardware/actions. Preserve Dashboard/theme; keep all work on `desktop-foundation`; do not merge/rebase/modify `main` without explicit owner approval.

## Owner acceptance still pending

See `docs/OWNER-WINDOWS-ACCEPTANCE.md`. In particular:
- Fresh Windows install and first owner setup.
- Restart/offline persistence and recovery-code handling.
- Backup to a physically separate second disk and a restore drill on a disposable copy.
- Replacement PC/profile recovery.
- Shop permission isolation and stock/accounting reconciliation.
- GST invoice checks.
- Private LAN host/client tests across at least two PCs.
- Barcode scanner and printer tests for both label sizes.
- Backup retention and failure behavior.

Do not migrate live business data until the relevant acceptance checks pass and any failures are fixed.

## Important architecture constraints

- Windows user/profile DPAPI protection means copying only the database to another PC/profile is insufficient; use the documented recovery process.
- Malware or an attacker with access to the same Windows account/admin privileges may access data while the app is running.
- Default backup location under the same system/user-data drive does not protect against physical disk failure/theft; configure a second physical disk or external drive and test restore.
- LAN clients depend on the central host and do not fall back to independent local stock databases when the host is unavailable; this avoids split ledgers but remote transactions stop until connectivity returns.
- Filesystem directory-flush limitations may be reported; preserve older snapshots rather than claiming durability that the filesystem cannot guarantee.
- Old plaintext source/backup files may remain until the owner deliberately removes or converts them; ordinary deletion is not forensic/SSD secure erase.

## Progress log

- 2026-12-18: Created this continuation checkpoint from the verified handoff state. No application code changed in this checkpoint creation.
- 2026-12-18: Reconciled Architecture, Module Integration, Security Audit and Production Encryption Migration documentation with current implementation status; added the installer signing release gate; confirmed existing service/IPC and browser test coverage for the core business workflows.
- 2026-12-18: Final restored-workflow browser smoke #390 passed all steps. Upgraded GitHub Actions to Node 24-compatible action majors (checkout/setup-node/upload-artifact v7), keeping the app runtime on Node 22. Browser smoke #392 passed all steps after all workflow actions were upgraded to v7; no Node 20, punycode or url.parse warnings appeared in its logs. Windows build #1579 passed the full application test step and is continuing through installer/security smoke checks.


## Final Windows CI result — 18 December 2026

- Windows workflow run **#1579** completed with conclusion **success** on workflow commit `170c12e76e7528d6766726db1f01154a05cb0abb` (branch `desktop-foundation`).
- All 18 primary workflow steps passed: impact preview, dependency security fixes/lockfile handling, dependency audit, full application tests, isolated encryption tests, previous/current installer builds, upgrade/reinstall/uninstall smoke, first-run/owner recovery, Electron encrypted SQLite native module, Windows DPAPI safeStorage, and both artifact uploads.
- Full app suite: **335/335 passed**, 0 failed/skipped. Isolated encryption suite: **29/29 passed**, 0 failed/skipped. npm audit: **0 vulnerabilities**.
- Windows installer smoke passed lower-version install, in-place upgrade, same-version reinstall, native-module checks, uninstall and user-data preservation. First-run/recovery smoke passed owner recovery-code confirmation, encrypted DB creation, simulated DPAPI-key loss, recovery picker and key re-protection.
- Electron 45 encrypted SQLite/backup/restore/recovery and async safeStorage/Windows DPAPI round-trip passed.
- Installer artifact: **17242961517** (132,624,862 bytes; 14-day Actions retention). Dependency lockfile artifact: **17243680451**.
- Action versions are v7; no Node 20 action-runtime or `punycode`/`url.parse` deprecation warning appeared in this Windows run. npm still prints a separate upstream package notice that `boolean@3.2.0` is deprecated; dependency audit remains clean (0 vulnerabilities).
- Browser smoke #392 also remains passed. `main` remains at `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`; no merge/rebase was performed. Dashboard/theme unchanged.
- **CI software gate is complete for this build, not production acceptance.** Real owner-PC W01–W12 checks, second physical disk backup/restore, actual multi-PC LAN, scanner/printer, GST/accounting acceptance and trusted code signing remain. Installer is still unsigned.


---

## Permanent chat-continuity protocol — 18 December 2026

This section is the mandatory handoff procedure for every new chat. The chat transcript is not the project task register. This GitHub checkpoint is the durable source of truth.

### Non-negotiable rules

1. **Resume before asking:** At the start of every new Shekh Stock chat, read this checkpoint, `docs/ROADMAP.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, `docs/RELEASE-STATUS-RECONCILIATION.md`, and `docs/DEEP-AUDIT-RESULTS.md`. Check the live `desktop-foundation` HEAD, `main` HEAD, and latest relevant CI runs. Do not ask the owner to repeat requirements already recorded.
2. **One source of truth:** Maintain a task register with each item marked exactly `NOT STARTED`, `IN PROGRESS`, `BLOCKED`, or `DONE — VERIFIED`. A task is not done because code was written, a checklist was edited, or an assistant said it was complete.
3. **Evidence required:** Every `DONE — VERIFIED` item must include the relevant commit/file, test command or workflow run, result, and any limits. If evidence is missing, keep it pending.
4. **Record every discovered task:** When an audit, test, user report, or code review reveals another issue, add it to the register before moving on. Never discard older pending items when a new phase/chat starts. Keep separate categories for software tasks, owner hardware acceptance, release/signing blockers, and future-phase work.
5. **No silent scope closure:** Do not close, skip, merge, defer, or redefine a pending item without recording the reason and owner approval where required. Future modules do not replace unfinished current-release work.
6. **Milestone updates:** After each meaningful task or fix, update this checkpoint and the relevant roadmap/acceptance document with status, evidence, branch/commit, tests, and next exact action. Do not wait until the chat is nearly full.
7. **Before a chat ends:** Save an exact handoff: last completed task, current in-progress task, all remaining tasks, latest branch HEAD, latest successful/failed CI evidence, changed files, known risks, user actions required, and the single next action. If work is interrupted, mark it `IN PROGRESS` rather than completed.
8. **New-chat start:** Continue from the "Current task register" and "Next exact action" below. First verify that the recorded branch/commit still matches GitHub. Do not repeat completed work unless fresh evidence or a regression requires it.
9. **Branch protection:** All work remains on `desktop-foundation`. Keep `main` untouched; no merge, rebase, force push, or release deployment without explicit owner approval.
10. **Release discipline:** Automated CI, browser smoke, visual review, and physical owner-PC acceptance are distinct gates. Passing one never implies another has passed. Never claim production-ready or fully secure without the required real-world acceptance.

### Current task register — five pre-next-phase tasks

| ID | Task | Status | Evidence / next action |
|---|---|---|---|
| P5-01 | First-run Recovery GUI test | DONE — VERIFIED | Windows workflow #1579, run ID `50332176931`, completed successfully; owner recovery-code confirmation, recovery file selection and key re-protection smoke passed. |
| P5-02 | Final Windows installer CI verification | DONE — VERIFIED | Windows workflow #1579, run ID `50332176931`; 335/335 app tests, 29/29 isolated encryption tests, npm audit 0 vulnerabilities, installer upgrade/reinstall/uninstall, native module and DPAPI checks passed. Installer artifact ID `17242961517`; installer remains unsigned. |
| P5-03 | Fresh all-pages visual audit | DONE — VERIFIED | Browser run #393 (`50336319569`) passed; artifact `17244077843` contains 20 screenshots manually reviewed; navigation checked across 23 sections; heading geometry within expected bounds; no browser runtime errors. Dashboard design unchanged. |
| P5-04 | Fix UI/interaction issues found by fresh visual audit | DONE — VERIFIED | Fixed the screenshot harness so it clicks the actual sidebar button before each capture; commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1`; browser run #393 passed and artifact `17244077843` confirms correct active navigation on captured pages. No confirmed product UI defect from this pass. |
| P5-05 | Private Demo & Commercial Release Verification (no public publishing) | IN PROGRESS | Local sample-only browser demo exists (demo.html, demo-mode.js, tests/demo-mode.test.cjs) and README documents isolated shekh-stock-demo-v1: storage. Verify tests/isolation and controlled private delivery. Public Pages/source/installer publishing is not intended. License/activation implementation is absent from current tree and remains a required software task. |

**Gate:** P5-03 and P5-04 are verified complete. P5-05 is now an in-progress private commercial release task; it is not blocked on a public URL because public publishing is not intended. Continue the current-release all-features audit and resolve commercial release tasks before moving to Android/Repairing Workspace/iPhone.

### Other known open release gates — keep separate from the five tasks above

- Owner physical acceptance W01–W12 in `docs/OWNER-WINDOWS-ACCEPTANCE.md`: fresh real-PC install/first owner; offline restart persistence; recovery-code handling; encrypted backup to a physically separate disk; restore drill; replacement Windows profile/PC recovery; two-shop staff isolation; stock/accounting reconciliation; GST invoice/accountant checks; physical two-PC private-LAN host/client acceptance; physical scanner and both label sizes; backup retention/failure behavior.
- Installer code signing: blocked until owner supplies a trusted signing certificate and configures GitHub Actions secrets `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`. Never ask for the PFX or password in chat.
- Commercial licensing (approved earlier; do not re-ask owner to decide): lifetime license; multi-shop license with shop/device limits; signed hardware-bound license; offline activation through request file + activation file; PC replacement/transfer or block policy; digital-signature validation and tamper checks; private signing key must never ship inside the customer app. Current branch tree has no license/activation/entitlement module, so implementation and tests remain pending.
- Controlled demo/distribution (approved earlier): no public source-code or installer/demo download. Demo must use sample-only isolated data and be shared privately under owner control. Existing browser demo is not proof of a production customer-facing distribution flow.
- Customer update delivery and per-customer license validation must be audited/implemented alongside licensing; do not assume GitHub Actions installer artifacts are a commercial distribution mechanism.
- Production approval: do not use live business data until the release gates in the owner acceptance document are passed. A CI pass is not real-PC acceptance.
- Future phases (Android app, Repairing Workspace, iPhone, multi-business profiles) remain future scope and must not cause current pending work to be forgotten.

### Exact next action at this checkpoint

Continue the current-release all-features audit from the existing page/module inventory. First audit local demo isolation and its tests; then create the commercial licensing/activation task breakdown against the owner's pre-approved lifetime, hardware-bound, offline activation model. Do not publish publicly and do not begin a future module.

### Required compact handoff format for every future chat

- **Branch / HEAD:** exact live branch and commit SHA; confirm `main` unchanged.
- **Completed this chat:** only verified items, with commit and test evidence.
- **In progress:** exact file/module/task and what remains.
- **Pending:** every open software task, hardware acceptance item, signing blocker, and user action; do not omit older items.
- **Failures / risks:** test failures, warnings, unresolved limitations.
- **Next exact action:** one concrete action, not a broad phase label.
- **Release gate:** state what is still blocking release or the next phase.

If the full task inventory is uncertain, do not guess that the project is complete. Reconcile this checkpoint against the roadmap, acceptance checklist, audit/release docs, open CI failures, and current branch before declaring any phase complete.


## Commercial licensing, private demo and distribution — approved requirements/status (18 December 2026)

These are previously agreed owner requirements, not new decisions. Do not ask the owner to decide them again.

### Approved commercial model
- Commercial Windows desktop software; do not publicly publish source code, installer, or demo.
- Lifetime license model.
- Multi-shop licensing with defined shop/device limits.
- Hardware-bound, digitally signed license.
- Offline activation using a generated activation-request file and an owner-issued activation-response file.
- Device/PC limit enforcement; PC replacement must follow the approved transfer/replacement or block policy.
- License signature verification and tamper resistance. The private signing key must remain outside the customer application and outside the public repository.
- Controlled private demo using sample data only; demo storage must be isolated from real shop/customer data.
- Customer-specific authorized updates/distribution; do not treat a public Actions artifact or public Pages URL as the customer release channel.

### Current code audit (branch: desktop-foundation)
- Present: local browser demo entry (demo.html), demo mode (demo-mode.js), and tests/demo-mode.test.cjs; README documents the separate shekh-stock-demo-v1: storage namespace. These prove a local sample demo exists, not that a private customer distribution flow is complete.
- Present: Windows NSIS installer build and CI artifacts. These are build outputs, not a licensing/activation system.
- Present: database encryption/DPAPI, owner/staff authentication, and private-LAN device pairing credentials. These security/device-pairing features do not constitute commercial license activation.
- Not found in the recursive desktop-foundation source tree as of this audit: license/activation/entitlement modules, signed license issue/verify flow, offline request/response file workflow, commercial device/shop seat enforcement, PC replacement transfer workflow, or license-specific tamper tests.
- Installer code signing is separately BLOCKED pending the owner's trusted Windows code-signing certificate and CI secrets, as recorded in docs/RELEASE-SIGNING.md. Windows Authenticode signing and commercial license signing are different systems and must not be conflated.
- Repository visibility must be checked separately; package.json private=true does not make the GitHub repository private. Do not change repository visibility without explicit owner approval.

### Required implementation tasks
1. Specify and implement the offline license request/response format and signed license payload.
2. Implement license verification in the trusted Electron main process; bind license to a stable, privacy-conscious device identity with a documented hardware-change tolerance/recovery path.
3. Enforce shop/device entitlements in backend services, not just renderer controls.
4. Implement owner-side license issuance/signing outside the distributed app; keep private signing key out of the repo, installer and customer PC.
5. Implement PC replacement/deactivation/transfer and lost-device recovery policy.
6. Add tamper, invalid-signature, expired/unsupported-version, cloned-install, device-limit, shop-limit, offline-startup, and recovery tests.
7. Verify demo sample data cannot access production database, storage namespace, LAN host, or real customer records; prepare a controlled private demo delivery method.
8. Define private installer/update delivery and verify that each customer receives only authorized builds.
9. Keep Windows Authenticode certificate/signing verification as its own release gate.

Status: **Requirements already approved; implementation NOT STARTED / NOT FOUND in current source audit.** These tasks belong to current commercial release readiness and must be included in the all-features audit register.

---
## Current release audit handoff — 18 December 2026

- Durable detailed register: `docs/CURRENT-AUDIT-REGISTER.md` (created in commit `08ba84229fc04ac95bc7724484ee864a73d037ec`, initial auth audit findings added in `967cb981a6f1c17005716aa7b9ada1e7e96d2113`). This is the source of truth for module audit statuses, concrete findings, and next exact action.
- Roadmap status cleanup: `docs/ROADMAP.md` updated in commit `8ee1b1f6eacfcd648adfd3730de62c6ea1682560`; Windows CI #1579 is marked passed, public demo publishing is explicitly not intended, private LAN is identified as implemented software awaiting W10 hardware acceptance, and future Android/iPhone/Repairing Workspace/Multi-Business items are labelled future phase.
- Live branch at handoff before this checkpoint refresh: `desktop-foundation` HEAD `967cb981a6f1c17005716aa7b9ada1e7e96d2113`; `main` observed unchanged at `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`.
- Latest relevant CI remains browser #393 success (`50336319569`), browser #392 success (`50332439244`), and Windows #1579 success (`50332176931`).
- Initial repository inventory: 188 paths, 43 test files, 23 UI sections. This is the audit inventory, not a claim that all functionality is complete.
- Demo review: `demo-mode.js` loads before renderer storage/app scripts; it isolates browser demo storage under `shekh-stock-demo-v1:` and does not activate in Electron. Four unit tests cover storage isolation/reset/banner and non-activation in Electron/normal browser. Full release/demo delivery verification remains open.
- Commercial license implementation remains absent in the source tree despite approved requirements. See AUD-012–AUD-015 in the audit register.
- **Next exact action:** finish Authentication/Owner recovery/Staff roles audit by inspecting all remaining auth.test.cjs cases, renderer auth flows and backend shop-scoped service checks; then run focused/full tests and record verified result in `docs/CURRENT-AUDIT-REGISTER.md`. After that, audit Dashboard/date filters and normalized KPI calculations. Demo mode has 4 isolation tests in the suite; full private demo delivery verification remains open.

---
## 18 December 2026 — fresh visual audit and screenshot harness correction

- Current branch before this update: `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1` on `desktop-foundation`; live `main` remains `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`.
- Browser run #393 (`50336319569`) completed successfully on `desktop-foundation`; screenshot artifact `17244077843` contains 20 page captures. Browser workflow confirmed navigation across 23 sections, no runtime errors, and heading offsets from 98–126 px.
- Manual visual review found the prior screenshots were misleading because the harness called `show()` directly and left a stale sidebar selection. The harness now clicks each real sidebar item before capture; the new artifact confirms the active navigation item matches the visible page. This was a test-capture issue, not a confirmed end-user navigation bug.
- Dashboard was reviewed and left unchanged. Visual review is not a substitute for functional business-flow tests or owner hardware acceptance.
- Historical note: the earlier P5-05 public URL verification was superseded by the owner's clarification that Shekh Stock is commercial software and must not be published publicly. P5-05 is now Private Demo & Commercial Release Verification; no public URL is required or intended.


- 2026-12-18: Fresh visual audit completed and screenshot harness corrected. `.github/workflows/ui-check.yml` commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1`; browser run #393 (`50336319569`) passed and uploaded 20 screenshots (artifact `17244077843`). Manually reviewed screenshots; active sidebar selection now matches each captured page. Updated `docs/OWNER-WINDOWS-ACCEPTANCE.md` in commit `00969e5a0f31b3c006e1334aed61a7f5cc336997` to remove stale in-progress Windows CI statements and record visual evidence. `main` remains unchanged.


## Durable continuity update — 18 December 2026

Owner reiterated: keep permanent checkpoints so completed audits and fixes are not repeated. The two live handoff documents are:
- `docs/CURRENT-AUDIT-REGISTER.md` — detailed module statuses, findings and verification evidence.
- `docs/PROJECT-CONTINUATION.md` — new-chat startup instructions and exact next action.

After every meaningful milestone, update both files with the branch/commit, changed files, test/CI evidence, verified completion vs remaining limits, all outstanding software/hardware/signing/commercial tasks, and the next exact action. Before every new chat resumes, verify live branch HEAD, main HEAD and latest CI, then read this checkpoint, audit register, roadmap, owner acceptance, deep audit and release reconciliation. Never infer completion from a code change or partial CI. Work only on `desktop-foundation`; do not touch main without explicit approval.

### Latest handoff — 18 December 2026
- **Branch:** `desktop-foundation`. Latest checkpoint-document commit created while refreshing the audit register: `cce9930b897b36bbbf789cb2ba8bddcd9405305c`. Re-check live HEAD before next edit; do not assume this remains branch tip.
- **Completed this pass:** backup source review covers encrypted daily snapshots, integrity verification, retention validation, symlink/non-regular path rejection, plaintext legacy quarantine, backup destination validation and waiting for an active backup before reconfiguration; key-store fail-closed behavior and interrupted restore recovery reviewed. No new confirmed defect found.
- **CI:** Windows run #1585, ID `50341874295`: automated tests, encrypted SQLite/WAL/wrong-key/backup checks, installer build, upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and Windows DPAPI checks were all successful at last observation. Workflow was still uploading artifacts; final conclusion must be re-checked.
- **In progress:** Database & Backup/Restore audit; Dashboard/date/KPI/profit audit (chart fix CI verification and remaining calculations); current all-pages audit.
- **Next exact action:** check final conclusion for Windows run `50341874295`; verify focused backup/restore tests and backup IPC/settings persistence/error handling. Then update both checkpoint docs and move to Permissions/Stock/Accounting audit.
- **Pending release gates:** LAN/multi-PC security audit; Dashboard final verification; Product Catalog and remaining modules; commercial licensing/activation and private demo delivery; installer Authenticode signing blocker; owner physical acceptance W01–W12 including second-disk restore, real LAN, barcode hardware and GST/accounting checks. Android, Repairing Workspace and iPhone remain future phase.
- **Guardrails:** preserve approved Dashboard theme; final app remains installed Windows software; no public source/demo/installer publishing; do not modify/merge/rebase main; do not claim CI equals real-PC acceptance.


## Latest verified milestone — 18 December 2026

- Windows CI #1585 is now **DONE — VERIFIED**: run ID `50341874295`, final job conclusion `success`. All workflow steps passed, including automated tests, encrypted SQLite/WAL/wrong-key/backup tests, Windows installer build, upgrade/reinstall/uninstall, first-run owner recovery, Electron encrypted SQLite native module, Windows DPAPI async safeStorage and installer/lockfile artifact uploads.
- Dashboard chart/CSP correction build has passed CI. Dashboard business/date/KPI/profit audit is still open; CI does not substitute for calculation review.
- Backup IPC source review: owner authorization is present on backup status/configure/manual backup/restore; settings are persisted after destination configuration succeeds; backup failure is surfaced to owner; manual backup waits for automatic backup idle and verifies output. Backup/Restore remains IN PROGRESS pending focused test coverage reconciliation and physical owner acceptance W04–W06/W12.
- Audit register evidence update commit: `76c1f3263da682c3da959e8f9427fbc73c75a269`.
- **Next exact action:** begin Permissions, Stock and Accounting audit by tracing stock mutation service paths, role/location enforcement, transactional stock ledger effects, purchase cost/batch selection, sale/return/damage/transfer reconciliation and associated regression tests. Add confirmed findings, fix only verified defects, run focused tests, then checkpoint both docs.
- Keep the approved Dashboard unchanged, work only on `desktop-foundation`, leave `main` untouched, and maintain the complete pending software, commercial, signing and owner hardware acceptance list.


## Stock/Permissions audit checkpoint — 18 December 2026

- Current branch head before this checkpoint: `ce7a2efaa7e6b56a66fc615a826ca599de57db8c`; `main` remains at `5cc743afb1964fdd3efe341bc2e280465e3f3816` and was not modified.
- Reviewed inventory transfer/stock-out/adjustment paths, sale pricing and role enforcement, customer return/damage/replacement paths, supplier purchase-return/payment ledger and relevant integration tests.
- Confirmed tests exercise staff transfer request → owner approval → dispatch → partial/final receipt; balances and batch quantity reconcile, and distinct selling-price layers are preserved. Mobile IMEI transfer coverage also exists.
- No new defect confirmed in this review slice; no product code changed. Do not mark the audit complete.
- Audit Register checkpoint commit: `e9bbc32c58368d053940315b0a5262d9c1f444d8`.
- **Next exact action:** trace purchase/sale cost allocation and return/damage/replacement cost credits; check consistency among stock_movements, inventory_balances, batch quantities, device states and accounting ledgers. Then add focused regression tests for any confirmed gap, run focused tests/Windows CI, and checkpoint both docs again.
- Continue on `desktop-foundation` only; leave `main` untouched.


## Mixed batch pricing fix checkpoint — 18 December 2026

- Confirmed a real pricing risk in accessory sale: a single FIFO line could be priced using the first batch while consuming quantity from later batches with a different saved selling price.
- Service fix: `f8b99ae7547c13c7c5981d668671d443059bf3e7`; it rejects a single FIFO line that crosses to a different selling-price layer.
- Regression test: `b6f2295613b301d43f183997801911e089f46530`; verifies rejection is transaction-safe and explicit batch-split lines preserve each layer's price and cost.
- Windows CI #1586 (run ID `50344516597`) was in progress at checkpoint; it was triggered on service fix SHA before the test commit. Re-check latest workflow and ensure the test commit is included in a successful run.
- UI support for entering separate batch-priced invoice lines is not yet verified; do not mark full barcode/price workflow complete until renderer/IPC path is reviewed.
- Audit Register checkpoint commit: `853272f798a81f514983d080ab6be8b6ebaebec6`.
- **Next exact action:** review renderer sale cart + IPC mapping for `batchId`, barcode scan auto-add and duplicate product lines; then verify CI. Continue cross-ledger reconciliation and LAN/Multi-PC security audit. Keep Dashboard design and `main` branch unchanged.


## Normalized sale UI and batch-price checkpoint — 18 December 2026

- Renderer/IPC review verified the normalized sale form is active in the desktop render flow. It supports FIFO, explicit batch selection, batch barcode auto-add and separate batch invoice lines.
- Fixed staff-sale payload mismatch in commit `e32a34efdee5febaebbb9bec3023eb6eb148022e`: staff no longer send price/GST override fields; backend derives trusted saved batch/device price and product GST. Owner override behavior remains.
- Mixed selling-price FIFO guard in `f8b99ae7547c13c7c5981d668671d443059bf3e7`, with regression test in `b6f2295613b301d43f183997801911e089f46530`.
- Windows CI #1588 (`50344848114`) and browser smoke #397 (`50344848116`) were in progress; re-check before declaring verified.
- **Next exact action:** complete ledger reconciliation across purchase, sale, customer return, supplier return, damage, replacement and transfer; inspect renderer handlers for all these flows and staff access. Then proceed to LAN/Multi-PC security audit. Keep main untouched and preserve Dashboard design.
- Audit Register checkpoint commit: `f8bd4d6a10a6dae4fc3350bb1846906200f7889f`.


- Staff normalized sale UI hardening follow-up: `c5b4097a9a2d39b2f0e5b81252e2a5d90919478a` makes saved selling price/GST read-only and manual discount zero/read-only for staff. Backend authorization remains authoritative. Browser smoke #397 passed on prior renderer payload commit; verify Windows CI for the latest commit before marking all sale work complete.
- Audit Register update: `1b54efdb0894291de35858a8f8ae5dfe09f788d6`.


- Regression test CI follow-up: Windows #1587/#1588 failed because the new test queried nonexistent `sale_items.batch_id`; the schema stores line price/cost but no batch foreign key. Corrected test now checks persisted line price/cost/quantity and stock balance. Commit `b59bf80d548d74f89adc58eeca4718d77274616f`; Windows CI #1590 (`50345528514`) pending.
- Application FIFO guard passed Windows CI #1586. Staff UI restriction browser smoke #398 passed; Windows CI #1589 pending.
- Audit Register checkpoint commit: `107becfcc92baa36e2b1caf3a97f32e84a2ba3ef`.


- LAN security review source pass 1 completed: private IPv4-only host, TLS fingerprint pin before sending credentials, paired-device credentials, one-time pairing/rate limits, bounded requests, command allowlist, paired-shop authorization and server-side scope, persistent replay guard, encrypted pending request IDs. Focused tests cover pairing, shop scoping, replay and revocation. No confirmed source defect found; live W10 physical acceptance/penetration test remains outstanding.
- Audit Register checkpoint commit: `56faa2662a36b8fe8ea8114c9a8e4c3dd1ea7233`.
- Windows #1589 failed on the previous test version; #1590 tests corrected test commit `b59bf80d548d74f89adc58eeca4718d77274616f` and was still running at this checkpoint.


## Latest continuation checkpoint — 18 December 2026 (LAN edge review)

- Re-checked live refs before this edit: `desktop-foundation` was `4d2598e994d6a3ce5c0e349dd2d05da79c48dd5f`; `main` remained `5cc743afb1964fdd3efe341bc2e280465e3f3816` (untouched).
- Windows CI #1590 (`50345528514`) on corrected FIFO regression test SHA `b59bf80d548d74f89adc58eeca4718d77274616f` was still `in_progress`; verify final status before declaring test verified.
- LAN edge review extended to transfer details, receiving-shop authorization, request-envelope validation, bounded rate-limit state and encrypted pending-request lifecycle. No confirmed defect; details are in `CURRENT-AUDIT-REGISTER.md`.
- **Next exact action:** continue stock/accounting cross-ledger invariant review for supplier-return tax/cost, customer damaged returns and replacement caps, duplicate item lines and movement/batch/balance reconciliation. Fix only reproducible defects; run focused tests and Windows CI for any code change.
- Checkpoint document update follows Audit Register commit `ade28f420130b745969e1f3d1a6595e44e83e7cd`. Work remains on `desktop-foundation`; `main` and approved Dashboard remain unchanged. Physical owner acceptance W01–W12 is still separate and outstanding.


## Latest continuation checkpoint — exact damage-cost fix

- Reproduced a real FIFO accounting rounding issue: mixed-cost accessory batches damaged together could report a rounded-average cost instead of exact batch-layer cost.
- Implemented migration 033 and exact damage cost snapshots for stock damage and damaged customer returns. Profit and operational history now consume the exact total. Historical rows are backfilled using their prior stored cost values.
- Regression test expects exact cost 201 from FIFO layers 100 + 101 minor units (old rounded-average calculation would show 202).
- Latest code/test commit: 8e093e3ff60121ec279b447be531ac2be8c93c56. Windows CI run 50347990382 is queued; earlier sequential commit runs are also processing. Wait for latest SHA run to finish before marking verified.
- Next exact action: inspect run 50347990382 and any preceding run failures; fix confirmed CI/test issues only. Then audit supplier-return GST allocation and duplicate product lines within purchase/sale/return transactions.
- Continue only on desktop-foundation; keep main untouched and preserve approved Dashboard design. Physical acceptance W01–W12 remains separate.

- Follow-up fixture correction: the focused in-memory test fixture now applies migration 033 before exercising the new column. Commit b7ea7b623d1e9a9e822363ff758b9144051e1e0f. Earlier CI run 50347990382 targets the immediately prior test SHA and is still in progress; await the workflow triggered by the fixture-correction commit for final verification.


## Latest checkpoint — customer return duplicate-line guard

- Identified a real over-return path: two entries in one request could reference the same sale invoice line; each independently checked persisted returns, not the other entry in the same request.
- Added an early duplicate saleItemId rejection and regression test proving no return ledger row or stock change occurs.
- Service commit b1f377d6a5109d3c0c57289324a1c27e05470357; test commit e2b55c3f2d1adbab2a82fb253a21dc74e54e332a.
- Exact damage-cost fix and new duplicate-line guard are awaiting Windows CI. Run 50348102617 is for the earlier damage-cost fixture commit; inspect it, then inspect the CI triggered by the latest test commit.
- Next: finish CI verification, then continue duplicate-line and supplier GST/cost reconciliation. Main branch stays untouched; only desktop-foundation is used.


## Latest checkpoint — schema v33 test alignment

- Windows CI exposed missing migration 033 in standalone test fixtures and old schema-version-32 expectations after introducing migration 033. These are test alignment issues. Updated affected fixtures and schema replay test, plus all affected version assertions in backup/restore, catalog, device pairing, encrypted database/startup and security inventory tests.
- Supplier fixture commit 55297d774b02be9d9aca8f17db89e3a74e6ae101; migration replay 3dcfa3e696cb459f87ffa4258881b4e5e6b97c78; test expectation updates 6175993afc59af0afe2194f7b0ddeedc127afb0e, e195cbd61c718d28669a76475a857b67c253bd7f, d14bab8226cc4cf56ff33da4982c3d0e3d0792fc, eb7c161357930fdd57be8e60c642a47c96bf3330, 64918e63db3af0521011ce416c5495a0895cbed3, 0a76c640ea0908acae490b78588cc36fdf6f89f9.
- Latest observed CI run 50348940258 is in progress; check the newest run for latest commit and only close the task after success.
- Continue next with supplier-return tax/cost and multi-line transaction invariants. Work remains on desktop-foundation; main untouched.


## Checkpoint — schema v33 CI follow-up

- Updated stale schema v32 labels/assertions in security-inventory and plaintext migration checks.
- Corrected taxable-revenue migration replay: retain migration 033 and total_cost_minor, delete only migration records 24–32, set user_version 23. This avoids reapplying ALTER TABLE ADD COLUMN against an already-migrated test DB.
- Added retry to Windows temp cleanup for transient EBUSY/EPERM/ENOTEMPTY.
- Commits: 3112620f3688eb4e01711ecc2ab88a555b9d555e; 6d91bf039e048d5afc7c3e464bff56a1dbb0f8bb; c16bed107590d2a0101bc2660771e692570216c5.
- Latest CI seen before last commit: runs 50349962638 and 50349950976 were in progress. Confirm run for c16bed107590d2a0101bc2660771e692570216c5 before marking verified.
- Next: verify Windows CI, then continue transaction invariants and supplier GST/cost reconciliation. Only desktop-foundation is changed; main untouched.


### Schema v33 migration replay — fresh-chat continuation 18 December 2026

- Re-checked live refs: working branch `desktop-foundation`; code/test fix commit `cb3086e0bac74db20c76cc4a7cab3d064fde7424`. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; untouched.
- Latest completed Windows CI before this fix: run #1609 (ID `50350033263`) on `c16bed107590d2a0101bc2660771e692570216c5` FAILED at test 338/342: `tests/taxable-revenue-migration.test.cjs` reported `no such column: taxable_total_minor`. The test fixture had deleted migration records 24–32 but retained migration 33; the migration runner uses MAX(schema_migrations.version), so it saw version 33 and skipped the missing migrations 24–32.
- Corrected the isolated legacy-v23 fixture in commit `cb3086e0bac74db20c76cc4a7cab3d064fde7424`: remove v24–v33 schema artifacts (including v33 damage cost column and tables introduced by migrations 29/31/32), delete all migration records >=24, then reopen so migrations 24–33 replay in order. This is a test-fixture correction; production migration code was not changed.
- Verification status: **NOT YET VERIFIED**. No workflow run was returned for the fix SHA at the time of this checkpoint. Confirm a fresh Windows run includes this exact SHA, inspect the full suite and installer steps, and fix any further reproducible fixture issues before proceeding.
- Next exact action: verify CI for `cb3086e0bac74db20c76cc4a7cab3d064fde7424`; if green, continue supplier-return GST/cost and multi-line purchase/sale/return invariants, then update this register and continuation checkpoint.
- Keep all work on `desktop-foundation`; do not modify, merge or rebase `main`. Preserve the approved Dashboard. Physical W01–W12 acceptance, private commercial licensing/demo, Authenticode signing and future Android/Repairing Workspace/iPhone remain separately tracked.


### Release visibility and CI status update — 18 December 2026

- GitHub API confirms repository visibility is currently **public** (`private: false`). This conflicts with the already-approved commercial requirement not to publish source code, demo or installer publicly. No visibility change has been made; do not change repository visibility without the owner's explicit approval. Treat this as a high-priority release blocker and ask the owner to make the repository private through GitHub Settings, or explicitly authorize a visibility change if supported.
- Windows CI #1610 (run ID `50351123539`) is running against code/test fix `cb3086e0bac74db20c76cc4a7cab3d064fde7424`. At this update, automated tests are still running; no pass/fail conclusion yet. Earlier #1609 failed at migration replay test 338/342 with missing `taxable_total_minor`; see the preceding checkpoint for the fixture correction.
- Current observed refs after documentation checkpoints: `desktop-foundation` head `7c2be5c3c325d2a4e8c7e642bb7a4cbc6e9717e5`; `main` `5cc743afb1964fdd3efe341bc2e280465e3f3816` unchanged.


### Windows CI #1610 live checkpoint — 18 December 2026

- Run `50351123539`, code SHA `cb3086e0bac74db20c76cc4a7cab3d064fde7424`.
- `npm test`: **PASSED**.
- Dependency security advisory gate: **PASSED** (workflow proceeded past the gate).
- Isolated encrypted SQLite/WAL/wrong-key/backup behavior suite: **PASSED**.
- Workflow is currently at **Build previous-version installer for upgrade testing**. Windows installer, upgrade/reinstall/uninstall, first-run recovery, Electron native cipher and Windows DPAPI smoke steps remain pending. Do not mark the release gate complete until all are green.
- Production key path audit: `electron/security/database-key-store.cjs`, `electron/security/encrypted-sqlite.cjs`, `electron/security/encrypted-startup.cjs`, `electron/security/restore-recovery.cjs`. These are production paths; the separate `security-prototype/` directory is CI smoke support and explicitly not app runtime.


## Latest verified continuation — Windows CI #1610 and supplier ledger audit (18 December 2026)

- Re-checked live branch: desktop-foundation HEAD was 0df4da6e6565dd1452d995af2230c52a31b2a604 before this documentation checkpoint. main remains 5cc743afb1964fdd3efe341bc2e280465e3f3816; untouched.
- Windows CI #1610, run ID 50351123539, code/test SHA cb3086e0bac74db20c76cc4a7cab3d064fde7424: final conclusion **success**. All steps passed, including automated tests, dependency security gate, encrypted SQLite/WAL/wrong-key/backup checks, Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, Electron native encrypted SQLite, Windows DPAPI safeStorage and artifact uploads.
- Supplier accounting source/test pass completed for electron/commerce/supplier-ledger.cjs, electron/commerce/service.cjs, tests/supplier-ledger.test.cjs, migrations 026/027. Existing coverage verifies owner-only access, idempotency, supplier rename continuity, over-return rollback, mobile IMEI lifecycle, stock-out exclusion, cumulative partial GST return allocation and supplier balance reconciliation. Return operations are transactional and bound to the original purchase/batch/location; no new production defect confirmed and no product code changed.
- Do not mark Accounting audit complete: mixed cross-ledger reconciliation and renderer/IPC payload mapping remain to be reviewed; physical shop GST/accounting acceptance remains owner work.
- **Next exact action:** continue purchase/sale/customer return/supplier return/damage/replacement/transfer cross-ledger invariants, then inspect corresponding renderer and IPC mappings. Fix only reproducible defects; run focused tests and full Windows CI for code changes.
- Release blockers still open: GitHub repo currently public (owner must make it private or explicitly authorize a visibility change; none made); lifetime licensing/activation and private demo delivery; Authenticode signing; real owner Windows/LAN/backup/barcode acceptance W01–W12. Android, Repairing Workspace and iPhone remain future phase. Preserve approved Dashboard and never touch main without explicit approval.


## Current work — damage duplicate-submit protection (18 December 2026)

- Found a confirmed double-submit risk in normalized damage write-off: UI awaited product loading before disabling the button and backend lacked idempotency.
- Fixed backend in 28c3b679ad5dccf044e356f74be1fd68901c9703: stable request key + fingerprint stored in existing damage_records legacy metadata; identical retries replay original record; changed payload with same key is rejected; unique partial index protects duplicate inserts. No migration required.
- Fixed renderer in 40b18f4b2fbc5bfb376ac78ad75b30a68ba817b3: synchronous in-flight guard before first await, immediate button disable, stable retry key and key invalidation when form values change.
- Added regression coverage: 1387a471062647f32651154429d55b0c39ed7801 (backend replay/stock invariant) and caa5fb0532598eca9b1a2a212a8a4ef178bfbe6a (UI lock/idempotency contract).
- CI verification pending: Windows #1611 / 50354371391 (backend), Windows #1612 / 50354383707 (renderer), browser #399 / 50354383667 (renderer), Windows #1613 / 50354419960 (latest regression test). All were in progress at last check; re-check latest SHA and browser smoke before closing.
- Next: inspect these workflow results, fix any reproducible failures, then continue the broader purchase/sale/return/damage/replacement/transfer ledger reconciliation and renderer/IPC review.
- Keep main untouched and Dashboard unchanged. Public repository visibility, commercial licensing/private delivery, Authenticode signing and owner physical acceptance W01–W12 remain release blockers.

## Latest continuation — damage accounting/idempotency (18 December 2026)

- Exact damage loss mismatch fixed: Dashboard daily damage now sums damage_records.total_cost_minor, matching Profit Summary. Regression case ensures mixed FIFO costs total 601 minor units rather than rounded 602.
- Damage write-off now blocks concurrent duplicate form submissions and uses backend idempotency. Request keys use dedicated migration 034 columns (idempotency_key, request_fingerprint) instead of legacy import fields; this avoids accidentally marking normal operational damage rows as immutable legacy imports. Schema version is now 34.
- Main commits in this slice: 28c3b679 (backend duplicate prevention), 40b18f4b (renderer guard), 1387a471/caa5fb05 (idempotency regression tests), f2f2d213 (exact daily damage cost), 8b8c4eec/ac1af0d0 (migration 034 and registration), 438e9f7f/5caa6326 (dedicated backend fields/fingerprint), plus test fixture corrections through f1b7444.
- Browser smoke #399 / 50354383667 passed on renderer SHA 40b18f4b. Windows CI #1611–#1623 remained in progress at checkpoint; latest code SHA 5caa63264f12d5685c7bad494d1605d85fc95421 and Windows run #1623 / 50355056724. Recheck latest code SHA run and full Windows installer workflow before calling this work verified.
- Supplier/customer/purchase return and replacement/transfer source and IPC paths have been reviewed; no additional confirmed defect in those reviewed flows. Continue cross-ledger invariants after CI: purchases, sales, customer returns, supplier returns, damage, replacement, transfers and inventory overview/report reconciliation.
- Keep working only on desktop-foundation; main remains untouched at 5cc743afb1964fdd3efe341bc2e280465e3f3816. Dashboard design stays unchanged. Repo visibility is still public and is a commercial release blocker requiring owner action. Licensing, private delivery, Authenticode signing and real owner acceptance W01–W12 remain pending.

## Schema 34 CI follow-up — 18 December 2026

- Fixed customer-return replay fingerprint lookup to parse stored legacy_metadata_json (commit 4eb8ae2d); the replay regression tests were part of the 343/343 full suite pass in Windows CI #1631.
- Updated legacy schema assertions and migration rollback fixture for version 34, including removing the new damage idempotency index/columns before replaying migrations 24 onward. Added explicit migration-upgrade checks for damage cost/idempotency columns and unique index (commit ee2f7f08).
- Windows CI #1631 / run 50355834126 on SHA 09f0a944: automated tests passed 343/343; the separate encrypted SQLite prototype check failed solely on stale schema-v33 assertion in security-prototype/plaintext-migration-check.cjs. Updated that test-only assertion to schema 34 in commit 808bc22c. Latest CI #1633 / run 50356462244 targets that fix and was queued/in progress at checkpoint.
- Recheck #1633 from start to finish, including isolated encrypted SQLite/WAL/wrong-key/backup tests, Windows installer, upgrade/reinstall/uninstall, first-run recovery, Electron native encrypted SQLite and async safeStorage/DPAPI. No release claim until all gates pass.
- Transfer receive code review confirms receipt is bounded by dispatched-minus-received quantity, mobile IMEIs are constrained to dispatched devices, and accessory receipt restores original batch cost/selling-price layers. Supplier return review confirms cumulative per-line GST allocation and transaction boundaries; continue with dedicated partial-return rounding regression if not already covered.
- Branch: desktop-foundation only. main remains untouched at 5cc743afb1964fdd3efe341bc2e280465e3f3816. Keep dashboard design unchanged. Public repo visibility still requires owner action before commercial release; licensing, private delivery, code signing and physical W01–W12 acceptance remain pending.

## Latest checkpoint — 18 December 2026

- Confirmed full green Windows CI #1633 / run 50356462244 on code SHA 808bc22c: all automated tests, encrypted SQLite/WAL/wrong-key/backup, installer build, previous-version upgrade, reinstall/uninstall, first-run owner recovery, native encrypted SQLite in Electron, DPAPI safeStorage and artifact upload passed.
- Continued cross-ledger audit:
  - Supplier purchase return GST partial allocations regression added (expected credits 1,2,1 across three returns; exact total preserved).
  - Supplier detailed ledger now includes legacy supplier payments matched by name snapshot, consistent with supplier account summary.
  - Supplier rename transaction attaches legacy name-only purchase, return and payment rows to stable supplier_id before renaming, preserving account continuity.
  - Supplier return ledger only uses snapshot fallback when supplier_id is NULL, preventing name snapshots from overriding stable ownership.
- These latest supplier ledger changes and regression tests are awaiting the newer Windows CI runs #1634–#1640. Latest known run #1640 targets test SHA 5fd87c843b1d119eedebd1a9578b94ba35133cc6; recheck before proceeding.
- Main remains untouched (5cc743afb1964fdd3efe341bc2e280465e3f3816); work remains on desktop-foundation. Dashboard unchanged. Release blockers: public repository visibility, licensing/private delivery, Authenticode signing and physical W01–W12 acceptance.


## Fresh-chat continuation — 19 December 2026 (LAN queue CI failure and Backup/Restore)

- Resume branch: `desktop-foundation` only. Keep `main` untouched and preserve the approved Dashboard/theme.
- Last durable checkpoint commit from prior handoff: `eb0ac42daac64586e0b7a074c3f36a9c3d70dfd9`. Windows CI #1709 / run ID `50469753094` completed FAILURE: 388/389 app tests passed; test 355 (`shop client pending-request queue recovers after a failed file write`) failed with `Missing expected rejection`. The failure occurred because the test revision intercepted the final pending JSON path, but production writes to a UUID-suffixed temporary path before rename. Installer and downstream Windows smoke steps were skipped.
- Current `desktop-foundation` test source now intercepts `file.startsWith(pendingPath + ".")`, which matches the temporary file. This is a code inspection finding, not proof of a passing workflow. First exact action is to identify/verify the fresh CI run for the corrected branch content and inspect every Windows job step through installer and recovery checks.
- Backup/Restore source review continued across `electron/backup/automatic.cjs`, `electron/backup/restore.cjs`, `electron/security/database-key-store.cjs`, `electron/security/restore-recovery.cjs`, backup IPC in `electron/main.cjs`, preload bridge and `tests/backup-restore.test.cjs`. Existing tests cover backup verification, SQLite quick/foreign-key integrity, wrong key/corruption, pre-restore safety backup, staged restore, rollback, interrupted restore, symlink defenses, destination changes, retention and Windows directory-flush limitations. No new production defect was confirmed; no application code changed.
- Backup/Restore status remains IN PROGRESS. Next source pass: backup status/configure and error reporting, startup key recovery/key-loss behavior, retention edge cases and test coverage mapping. Physical second-disk/replacement-profile checks remain W04–W06/W12 and require owner hardware.
- Keep independent release blockers: commercial licensing/activation and private customer delivery; public GitHub repository visibility (do not change visibility without explicit approval); Authenticode signing certificate; owner W01–W12 acceptance. Android, Repairing Workspace and iPhone remain future phases.
- After each meaningful milestone, update this file, `docs/CURRENT-AUDIT-REGISTER.md` and `docs/ROADMAP.md` with status, exact SHA, tests/CI, limitations and one next action. Never mark code/test work DONE — VERIFIED until CI evidence exists.

### Exact next action
Verify the fresh Windows CI run for the corrected pending-request test source; then finish the remaining Backup/Restore status/configuration/error and startup key-recovery source/test audit. Do not touch `main` or change Dashboard design.


## Fresh-chat continuation — 19 December 2026 (recovery-record integrity fix)

- Branch remains `desktop-foundation`; do not modify `main` or approved Dashboard design.
- Found and fixed a concrete recovery-safety defect: confirmed owner recovery JSON was considered valid using only version/algorithm fields. A malformed/truncated record could silently suppress recovery-code setup. Startup now validates canonical base64 structure and exact decoded lengths (salt 16, nonce 12, ciphertext 32, tag 16) before trusting the confirmation marker.
- Added regression coverage for malformed confirmed record: cancel keeps existing record unchanged; owner confirmation creates a valid replacement. Commits: source `21c5e4daf77cfd1441526ade61637b3ffc2be1c0`; test `3292855dd4a163fa015532f4e6f1dde73955fa83`.
- GitHub commit/diff verified. No workflow run is currently returned for the new test commit; code and regression test remain CI-unverified. Do not claim tests passed.
- Prior Windows CI #1709 / run ID `50469753094` failed 388/389 at pending-request queue failure; installer and downstream smoke checks were skipped. Branch test source contains the temp-file prefix interception correction, but it needs fresh CI proof.
- Backup/Restore audit remains IN PROGRESS. Source reviewed for automatic backups, restore rollback/recovery, encrypted key storage, DPAPI recovery, backup IPC and regression tests. Existing test coverage found for integrity checks, pre-restore backup, rollback, symlink defenses, retention and interrupted restore. Remaining: fresh full Windows CI, automatic backup status/configure/error coverage, and owner physical W04–W06/W12 acceptance.

### Exact next action
Get a fresh Windows workflow run for current branch and inspect all release-gate steps. If the push did not trigger the workflow, trigger the existing Windows workflow on `desktop-foundation`. Fix only reproduced failures, then continue Backup/Restore audit and update this checkpoint, audit register and roadmap.


- **Live CI update:** Windows workflow #1719 (run ID `50475801858`) is running against the recovery-record regression commit. Dependency audit step completed successfully; automated tests are in progress. No test or installer success is claimed until the run completes.


## Continuation checkpoint — automatic backup error reporting (19 December 2026)

- CI #1719 / run 50475801858 passed completely on 3292855dd4a163fa015532f4e6f1dde73955fa83; all automated and Windows installer/recovery/DPAPI checks were green.
- Found automatic backup preflight errors were thrown before lastError was updated. Fixed with commit 40a055a472280901ff97878d88bd4875ed9243f7 and regression test a625a2c719a388bef56b8c2f63d2449d95a5eda8.
- CI #1720 / run 50477468819 and #1721 / run 50477471616 were running; the latter had completed checkout and Node setup and was at dependency security fixes. New fix remains UNVERIFIED pending complete Windows CI.
- Next: close CI #1721, then finish backup/restore owner UI and IPC error-state mapping, followed by the next roadmap ledger reconciliation item. Continue only on desktop-foundation; keep main and approved Dashboard unchanged.


## Latest chat handoff — 19 December 2026

**Branch:** `desktop-foundation`  
**Latest code commit:** `3d116a1c14910a5eb45756e2d70aea718bb17c17`  
**Current module:** Database & Backup/Restore audit — owner UI/IPC final verification.

### Completed in this continuation
- Windows CI #1720 and #1721 passed. #1721 verifies the automatic backup preflight-cleanup error regression.
- Traced Owner Backup & Restore UI through `renderer/auth-ui.js`, preload and `electron/main.cjs`. Staff do not receive the Owner backup controls; main-process IPC independently requires Owner authentication.
- Fixed missing status visibility: Owner backup status now includes filesystem durability warnings and quarantined legacy plaintext backup count, as well as folder, retention, last verified backup and last error. Regression assertions added.

### Pending verification
- Windows CI #1722 (run 50478198157) and #1723 (run 50478249361).
- Browser smoke #401 (run 50478198037) and #402 (run 50478249358).
- Do not mark Backup & Restore complete until the latest code's CI and browser smoke pass.
- Physical backup to a separate disk, restore drill and replacement-PC/profile acceptance W04–W06/W12 remain owner actions.

### Next exact work
1. Poll the four active runs above; inspect any failed test/log and fix only confirmed failures.
2. Once all pass, mark the software-side Backup & Restore audit complete and refresh this checkpoint, `CURRENT-AUDIT-REGISTER.md` and `ROADMAP.md` with final run IDs/commit evidence.
3. Proceed to the next critical audit item: Permissions, Stock & Accounting; then LAN Security & Multi-PC. Preserve the approved Dashboard/theme and leave `main` untouched.
4. No installer delivery unless a major module is complete or the owner asks to test.


## Fresh-chat handoff — 19 December 2026 (Backup & Restore closed)

**Branch:** `desktop-foundation`  
**Latest verified code commit:** `3d116a1c14910a5eb45756e2d70aea718bb17c17`  
**Latest checkpoint/docs commit:** pending this documentation update.

### Backup & Restore — software audit DONE / VERIFIED
- Windows CI #1723 (run `50478249361`) passed all 22 steps on the latest code commit, including automated tests, encryption/SQLite checks, Windows installer, upgrade/reinstall/uninstall, owner recovery, native SQLite and DPAPI safeStorage.
- Browser smoke #402 (run `50478249358`) passed all 10 steps on the same commit. #401 also passed.
- Owner status UI now displays backup directory, retention, last verified backup, last error, filesystem durability warning and quarantined legacy plaintext count.
- Owner-only controls and trusted main-process IPC authorization checked.
- Intermediate CI #1722 failed due a malformed over-escaped regex in a test assertion; corrected in the final code commit and #1723 passed. Do not misreport #1722 as a production defect.

### Still pending — physical owner acceptance
- W04–W06/W12: real second physical disk backup, actual restore drill, and replacement PC/profile recovery. These cannot be verified by CI.

### Next exact work
1. Start the **Permissions, Stock & Accounting** audit on `desktop-foundation`: review owner/staff roles, shop/location scope, normalized inventory transaction invariants, stock transfers/returns/damage/replacements, FIFO/batch costing and financial ledger reconciliation.
2. For every confirmed defect, add a focused regression test, fix it, run focused tests plus full Windows CI/browser smoke, and update this handoff, `CURRENT-AUDIT-REGISTER.md` and `ROADMAP.md` after each module closure.
3. Then audit LAN Security & Multi-PC. Keep `main` and the approved Dashboard/theme unchanged. No installer unless the user asks or a major module is completed for testing.


## Latest continuation — 19 December 2026 (next audit module underway)

**Branch:** `desktop-foundation`  
**Latest code commit:** `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`  
**Latest verified code commit before this pending fix:** `3d116a1c14910a5eb45756e2d70aea718bb17c17`.

### Closed module
- Backup & Restore software audit DONE — VERIFIED. Windows CI #1723 (run 50478249361) passed all 22 steps and browser smoke #402 (run 50478249358) passed all 10 steps on 3d116a1c. Physical W04–W06/W12 remains owner acceptance only.

### Current module — Permissions, Stock & Accounting (IN PROGRESS)
- Reviewed role/session lifecycle and owner/staff shop-scope enforcement in auth, commerce, inventory and supplier ledger services.
- Existing tests cover staff assigned-shop scope, owner-only purchases/adjustments/profit/supplier ledger, cost redaction, exact IMEI, transfer approval, FIFO/manual batch selection, returns/damage/replacements, idempotency and audit rollback.
- Found cost-overflow gap: stock-out and normalized stock-adjustment aggregate costs were not checked against JavaScript safe-integer bounds. Fixed with commit `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`; regression confirms overflows reject without changing batch or balance rows.
- Pending verification for the latest commit: focused inventory tests, full Windows CI and browser smoke. Do not mark this fix verified yet.

### Next exact work
1. Verify CI for `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`; inspect and fix only confirmed failures.
2. Continue ledger reconciliation review: inventory_balances vs batches/devices vs stock_movements and sales/returns/damage/replacement/purchase returns.
3. After each completed module, update this file, `CURRENT-AUDIT-REGISTER.md` and `ROADMAP.md` with exact commit and test evidence.
4. Then audit LAN Security & Multi-PC. Keep `main` and approved Dashboard/theme unchanged; no installer unless asked or a major module is ready for owner testing.


## Continuation checkpoint — 19 December 2026

- Current branch: `desktop-foundation`; latest branch head `2a81eb64183e0f120d991e73bf563834ae41db1f`. Full project tree (209 entries) is intact.
- Transfer FIFO cost overflow guard and atomic regression are in commit `bab8e507226ccb992863e433b502aeefb2b9df8f`; the follow-up head preserves that code and restores the complete project tree.
- Verification remains pending for the transfer guard. Windows CI #1724 is still running against earlier code commit `e1338cf8...`; do not treat it as verification for the transfer change.
- Next: obtain a Windows CI/browser-smoke run for the current head, then continue reconciliation of inventory balances, batches, IMEI/device state, stock movements and financial records. Keep `main` and approved Dashboard unchanged; no installer unless requested or a major module is ready for owner testing.


## Continuation checkpoint — 19 December 2026 (arithmetic safety verified)

- Branch: desktop-foundation; main remains untouched.
- Latest code commit: 897d741529751b642d9b0bddabc9b12803d7c3ee.
- Windows CI #1728 / run 50485788209: PASS, 22/22 steps. Automated suite 399/399 passed; signed licence fixture, encrypted SQLite/WAL/wrong-key and backup, Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, native SQLite module and Windows DPAPI safeStorage checks passed.
- Transfer FIFO cost overflow guard was covered by CI #1725 / run 50484530133 (22/22) and browser smoke #403 / run 50484530075 (10/10) on tree 2a81eb64183e0f120d991e73bf563834ae41db1f.
- Added and verified additional guards for damaged customer-return cost multiplication and combined multi-product stock-out/stock-adjustment totals. Regressions confirm unsafe totals reject atomically. Latest correction commit 897d741 keeps production completed-invoice immutability intact while seeding the synthetic edge case in test setup only.
- An earlier run #1726 failed on the test fixture's attempt to update a completed invoice item; corrected fixture passed in #1728. Another intermediate run #1727 tested the aggregate guard before that fixture correction; final #1728 is the verified checkpoint.

### Current module — Permissions, Stock & Accounting (IN PROGRESS)
- Continue source-level reconciliation of inventory_balances, batch quantities/cost layers, mobile device/IMEI state, stock movements, transfer dispatch/partial receipt, sale/return/damage/replacement and supplier purchase-return/payment ledgers.
- Recheck role/location boundaries and idempotency/rollback paths while reviewing the above. Do not mark module complete until the entire review and any confirmed fixes pass.

### Other outstanding acceptance/release gates
- Backup & Restore software audit is DONE — VERIFIED, but physical owner acceptance W04–W06/W12 remains open: real second drive, restore drill, replacement PC/profile recovery.
- LAN Security & Multi-PC audit remains pending after the current module.
- Keep approved Dashboard/theme unchanged; keep main untouched; do not deliver an installer unless the user asks or a major module is ready for testing.


## Continuation update — 19 December 2026 (quantity overflow verified)

- Latest code commit: c31e435e4a910edf5fd132557711d161644695db on desktop-foundation.
- Found and fixed unsafe resulting quantity in positive normalized stock adjustment. Regression verifies MAX_SAFE_INTEGER existing balance + one is rejected atomically without changing batch or inventory balance.
- Windows CI #1729 / run 50486482192 passed 22/22 steps on this exact commit; automated suite 399/399 passed. Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, encrypted SQLite/WAL/wrong-key, native module and DPAPI checks passed.
- Previous code checkpoint 897d741... also passed Windows CI #1728 (22/22; 399/399). The current c31e435 commit is the newest fully verified code checkpoint.
- Permissions, Stock & Accounting remains IN PROGRESS; continue reconciliation of balance/batch/device/IMEI/movement and commerce/supplier ledger records before closure. Physical Backup & Restore W04–W06/W12 and LAN Security & Multi-PC remain outstanding.


## Continuation checkpoint — 19 December 2026 (returned mobile resale verified)

- Latest code commit: 138ef353c91a4c15573b3674327c24b4d6b42500 on desktop-foundation.
- Found and fixed a functional gap: good customer-returned mobile devices use status returned, but the sale price lookup and final sale validation accepted only in_stock. Both now accept in_stock or returned.
- Regression verifies the full purchase → sale → good return → same-IMEI resale lifecycle and reconciles device status, original batch quantity and location balance.
- Windows CI #1730 / run 50487329573 passed all 22 steps on this exact commit; automated suite 400/400 passed. Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, encrypted SQLite/WAL/wrong-key, native module and DPAPI checks passed.
- Previous verified checkpoint c31e435... passed CI #1729 (22/22; 399/399); latest 138ef... supersedes it with the returned-mobile resale fix.

### Current module — Permissions, Stock & Accounting (IN PROGRESS)
- Arithmetic protections now cover stock-out/adjustment extended and aggregate money totals, aggregate quantity totals, resulting stock-adjustment quantity, transfer FIFO cost and damaged customer-return cost.
- Continue full reconciliation of inventory_balances, batch layers, devices/IMEIs, movements, sale/return/damage/replacement and supplier ledgers. Do not close until all paths and tests are reviewed.
- Backup & Restore software audit remains DONE — VERIFIED; physical W04–W06/W12 acceptance remains open. LAN Security & Multi-PC audit remains pending.
