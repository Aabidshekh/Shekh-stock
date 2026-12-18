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
- Latest verified branch commit at this checkpoint update: `17a5d8e2475b6be2bae21b89ed034d647cbdfa65` (`docs: correct business workflow coverage after full test review`). Re-check the live branch HEAD before proceeding; do not assume this is still HEAD.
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
- Latest docs-only commit noted above did not change app code; workflow path filters did not require another app CI run for that docs-only change.

Known release caveats:
- Installer is unsigned because no code-signing certificate is configured.
- CI has Node 20 runtime deprecation warnings for GitHub Actions v4 and transitive `punycode` / `url.parse` deprecation warnings; they were warnings, not dependency vulnerabilities in the recorded audit.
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
- Historical Architecture, Module Integration, Security Audit and Production Encryption Migration docs now carry current-status notices; old claims are explicitly marked historical/superseded.
- Business-flow test coverage reviewed: `tests/security-inventory.test.cjs` has real SQLite service tests for purchase/batches, FIFO/manual sale, returns, damage, replacement, stock-out, supplier returns, profit and location valuation; `tests/ipc-contract.test.cjs` checks trusted Stock Out/Return IPC adapters; `tests/supplier-ledger.test.cjs` covers supplier/GST arithmetic.
- Added Playwright browser smoke assertions for normalized Stock Out and normalized Customer Return form submission in `.github/workflows/ui-check.yml`. These use a mocked desktop bridge to validate renderer-to-IPC payloads; actual SQLite transaction behavior remains covered separately by Node integration tests.
- UI smoke run #388 (run ID `50331295643`) failed because an experimental duplicate test replaced renderer refresh functions without restoring them; both new assertions had passed. Corrected run #389 (run ID `50331525124`) passed all browser smoke steps, including the original comprehensive normalized Stock Out (FIFO/manual/mobile IMEI) and Customer Return (good/damaged) UI checks. The temporary duplicate tests were removed after confirming the original workflow already covered these paths. Final restored-workflow run #390 (run ID `50331702309`) is queued.

## Next exact work

1. Check final restored-workflow UI smoke run #390 (`50331702309`) after the temporary duplicate tests were removed. Run #389 already passed the full workflow including the comprehensive normalized Stock Out and Customer Return checks.
2. If #388 passes, update the module audit and this checkpoint with its result. Do not rerun the completed deep audit.
3. Continue only concrete release blockers: review dependency/action runtime warnings and signing configuration. Installer signing cannot be completed until the owner supplies a trusted certificate; exact steps are documented in `docs/RELEASE-SIGNING.md`.
4. Review remaining business workflow/browser gaps and fix only confirmed defects. The new UI checks use a mocked desktop bridge; the real SQLite service and IPC paths are covered by Node integration tests.
5. Run Windows build CI for any app/workflow changes and verify the resulting commit, tests and artifact. Documentation-only changes do not need to trigger the Windows installer build.
6. Preserve Dashboard/theme and keep all changes on `desktop-foundation`; do not modify `main`.
7. Once software-side checks are genuinely complete, hand the owner only the real-PC acceptance steps from W01–W12 that require their hardware/actions.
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
- 2026-12-18: Reconciled four historical technical documents with the current encrypted database/LAN implementation; reviewed existing business-flow tests and confirmed browser smoke already covers normalized Stock Out FIFO/manual/mobile IMEI and good/damaged Customer Return. A redundant experimental test caused run #388 to fail after its own assertions passed; corrected run #389 passed all steps. Removed the duplicate test code and queued run #390 against the restored original workflow.
