# Shekh Stock — Project Continuation Checkpoint

Last updated: 2026-12-18

## How to resume in a new ChatGPT chat

1. Read this file first: `docs/PROJECT-CONTINUATION.md`.
2. Read the current release gate checklist: `docs/OWNER-WINDOWS-ACCEPTANCE.md`.
3. Read the current audit findings: `docs/DEEP-AUDIT-RESULTS.md` and `docs/RELEASE-STATUS-RECONCILIATION.md`.
4. Check the live `desktop-foundation` branch HEAD and latest GitHub Actions run before changing code. This checkpoint is a handoff, not a substitute for checking the live repository.
5. Resume from **Next exact work**, without repeating completed audits unless new evidence requires it.
6. Work only on `desktop-foundation`. Do not merge, rebase, force-push, or modify `main` unless the owner explicitly approves.
7. After each meaningful task, update this checkpoint with the commit SHA, files changed, tests and results, completed/pending items, and the next exact task. Before ending a chat or when context is running low, update it again.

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

1. Continue the current-release all-features audit: inspect every page, action, calculation, role boundary, import/export, backup/restore, and business workflow against the recorded requirements. Add every discovered gap to a durable task register before fixing it.
2. P5-03 fresh all-pages visual audit is DONE — VERIFIED: browser run #393 (`50336319569`) passed; 20 page screenshots were captured in artifact `17244077843` and manually reviewed. Navigation was checked across 23 sections; page headings were within expected top offsets and no browser runtime errors were reported. Dashboard was visually reviewed but its approved design was not altered.
3. P5-04 visual-audit follow-up is DONE — VERIFIED: commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1` updates `.github/workflows/ui-check.yml` to use real sidebar clicks for screenshots, ensuring the highlighted navigation item matches the captured page. Browser run #393 passed all steps. No product UI defect was confirmed by this visual pass; screenshot-fixture state is sample data only.
4. P5-05 public demo verification is BLOCKED, not complete: GitHub repository metadata reports Pages enabled (`has_pages=true`), but no homepage URL or `gh-pages` branch is exposed; the candidate `https://aabidshekh.github.io/Shekh-stock/` and its `demo.html` could not be independently opened with the available web access. Do not claim it works. Obtain owner approval before configuring or publishing a separate public sample-only demo, or verify the existing deployment when direct access is available.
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
| P5-05 | Verify public demo/testing link | BLOCKED | GitHub repo metadata reports Pages enabled (`has_pages=true`), but no homepage URL or `gh-pages` branch is exposed; the candidate Pages URL and `/demo.html` could not be independently opened with available web access. Do not claim a working URL. Needs owner approval to configure a separate public sample-only demo, or direct live verification access. |

**Gate:** P5-03 and P5-04 are verified complete. P5-05 remains blocked; do not start the next development phase until it is resolved. The current-release all-features audit may continue, and every finding must be tracked without losing the blocker.

### Other known open release gates — keep separate from the five tasks above

- Owner physical acceptance W01–W12 in `docs/OWNER-WINDOWS-ACCEPTANCE.md`: fresh real-PC install/first owner; offline restart persistence; recovery-code handling; encrypted backup to a physically separate disk; restore drill; replacement Windows profile/PC recovery; two-shop staff isolation; stock/accounting reconciliation; GST invoice/accountant checks; physical two-PC private-LAN host/client acceptance; physical scanner and both label sizes; backup retention/failure behavior.
- Installer code signing: blocked until owner supplies a trusted signing certificate and configures GitHub Actions secrets `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`. Never ask for the PFX or password in chat.
- Production approval: do not use live business data until the release gates in the owner acceptance document are passed. A CI pass is not real-PC acceptance.
- Future phases (Android app, Repairing Workspace, iPhone, multi-business profiles) remain future scope and must not cause current pending work to be forgotten.

### Exact next action at this checkpoint

Resume P5-03: inspect the current `desktop-foundation` UI page/route inventory and browser workflow, produce a complete page coverage list, then capture and manually inspect current screenshots. Record every finding before implementing P5-04. In parallel or immediately after, verify public demo hosting for P5-05. Do not begin a future module.

### Required compact handoff format for every future chat

- **Branch / HEAD:** exact live branch and commit SHA; confirm `main` unchanged.
- **Completed this chat:** only verified items, with commit and test evidence.
- **In progress:** exact file/module/task and what remains.
- **Pending:** every open software task, hardware acceptance item, signing blocker, and user action; do not omit older items.
- **Failures / risks:** test failures, warnings, unresolved limitations.
- **Next exact action:** one concrete action, not a broad phase label.
- **Release gate:** state what is still blocking release or the next phase.

If the full task inventory is uncertain, do not guess that the project is complete. Reconcile this checkpoint against the roadmap, acceptance checklist, audit/release docs, open CI failures, and current branch before declaring any phase complete.


## 18 December 2026 — fresh visual audit and screenshot harness correction

- Current branch before this update: `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1` on `desktop-foundation`; live `main` remains `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`.
- Browser run #393 (`50336319569`) completed successfully on `desktop-foundation`; screenshot artifact `17244077843` contains 20 page captures. Browser workflow confirmed navigation across 23 sections, no runtime errors, and heading offsets from 98–126 px.
- Manual visual review found the prior screenshots were misleading because the harness called `show()` directly and left a stale sidebar selection. The harness now clicks each real sidebar item before capture; the new artifact confirms the active navigation item matches the visible page. This was a test-capture issue, not a confirmed end-user navigation bug.
- Dashboard was reviewed and left unchanged. Visual review is not a substitute for functional business-flow tests or owner hardware acceptance.
- P5-05 remains blocked: GitHub reports Pages enabled but the public URL cannot be independently opened/verified with available access. No public URL is being represented as working.


- 2026-12-18: Fresh visual audit completed and screenshot harness corrected. `.github/workflows/ui-check.yml` commit `9d513e5b44bf543f5d9209dcc18c4af51be2a6f1`; browser run #393 (`50336319569`) passed and uploaded 20 screenshots (artifact `17244077843`). Manually reviewed screenshots; active sidebar selection now matches each captured page. Updated `docs/OWNER-WINDOWS-ACCEPTANCE.md` in commit `00969e5a0f31b3c006e1334aed61a7f5cc336997` to remove stale in-progress Windows CI statements and record visual evidence. `main` remains unchanged.
