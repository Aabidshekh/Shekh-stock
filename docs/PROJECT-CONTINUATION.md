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
- Last known branch state recorded in prior handoff: docs commit `488cf86d67fd86deceb56e79d537e027112af71b` added `docs/OWNER-WINDOWS-ACCEPTANCE.md`. Re-check the live branch HEAD before proceeding; do not assume this is still HEAD.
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
- Encryption/DPAPI database protection, recovery handling, encrypted backups, staged restore, owner/staff role enforcement, shop scoping, transactional inventory/sales flows, and LAN command restrictions are implemented in the reviewed code paths. Physical acceptance remains pending.
- Acceptance checklist W01–W12 is in `docs/OWNER-WINDOWS-ACCEPTANCE.md`.

## Next exact work

1. Re-check live `desktop-foundation` HEAD and inspect current docs before edits.
2. Update stale documentation carefully, preserving historical findings but marking superseded conclusions clearly:
   - `docs/ARCHITECTURE.md`
   - `docs/MODULE-INTEGRATION-AUDIT.md`
   - `docs/SECURITY-AUDIT.md`
   - Review `docs/PRODUCTION-DATABASE-ENCRYPTION-MIGRATION.md` and change only if specific current-status wording is stale.
3. Inspect existing tests for the critical business workflow chain: Purchase → Stock/Batch → Barcode → Sale → Return → Damage → Profit. Identify concrete uncovered cases or defects; do not invent work just to extend the checklist.
4. Check release signing prerequisites and document the exact certificate requirement; do not fabricate or claim signing without a real certificate.
5. Run the relevant tests and full CI for any code changes; verify the resulting commit and workflow run.
6. Preserve Dashboard/theme and keep all changes on `desktop-foundation`.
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
