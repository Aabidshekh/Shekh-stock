> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative Windows package/test baseline is schema v38, package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62` is included. The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

# Shekh Stock — release status reconciliation

**Reviewed:** 19 December 2026  
**Target branch:** `desktop-foundation`  
**Reviewed branch head:** `74c2bb37415a63dd12032610bff0859c8f0c1a38`  
**Main branch observed:** `5cc743afb1964fdd3efe341bc2e280465e3f3816` (unchanged by this review)

## Superseding verification — Windows CI #1761 (19 December 2026)

- The older run references below are retained as historical reconciliation evidence. The latest release-workflow verification is Windows CI #1761 / run `50522514859`, which completed SUCCESS on branch-guard commit `d7f7fb42bdade3ac8e04191816bb9f57f909a552`.
- All 19 primary workflow steps completed: dependency advisory review, automated tests, licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- The installer-upload step was skipped as intended because the repository remains public. No installer was distributed.
- The job-level branch guard limits the lockfile-writing workflow to `desktop-foundation`; CI #1761 verified this workflow revision.
- This remains CI evidence only. Physical Owner acceptance W01–W12, trusted Authenticode signing, repository privacy and commercial licence/key-custody decisions remain open.
- Backup/restore source review reconfirmed regression coverage for wrong-key/invalid backup rejection, pre-restore safety backup, rollback, interrupted-restore recovery, symlink/sidecar rejection, backup temporary cleanup and durability-warning/retention behavior. No confirmed code defect was identified in this pass.

## Current verification

- Windows workflow run **#1578** completed successfully on the reviewed branch head.
- The workflow's automated-test step, isolated encrypted-SQLite/WAL/wrong-key/backup checks, previous-version installer build, current Windows installer build, upgrade/reinstall/uninstall smoke checks, first-run/owner-recovery checks, Electron native encrypted-SQLite check, Windows DPAPI safeStorage check, and installer upload all completed successfully.
- Do not infer an exact application-test count from run #1578; the workflow job summary does not expose the test totals. The roadmap's **327/327 application tests and 29/29 isolated encryption tests** refer to earlier run #1539 on commit `3d9785e`, not the reviewed #1578 head.
- Run #1577 immediately before #1578 failed; #1578 is the later successful run.
- The latest installer from run #1578 is an unsigned CI artifact. CI success is not real-PC acceptance or a live penetration test.
- Browser smoke #390 and #392 passed all steps. Run #392 used checkout/setup-node/upload-artifact v7, produced artifact `17242666568`, and had no Node 20 action-runtime or deprecation warnings in its logs.
- Windows build #1579 passed the full application test step and isolated encrypted-SQLite/WAL/wrong-key/backup suite; previous-version installer, current installer, Windows smoke, native module and DPAPI steps are still running at this supplemental update.

## Source-code status confirmed in this review

- `electron/main.cjs` imports and starts the encrypted database path, encrypted startup/recovery, encrypted backup/restore, and LAN host/client services.
- `electron/database/database.cjs` uses `better-sqlite3-multiple-ciphers`, configures the cipher/key before database reads, and has schema version **35** (migration 035).
- `electron/security/encrypted-startup.cjs` contains plaintext-source inspection, recovery-code setup/recovery, and migration receipt verification.
- `electron/security/plaintext-migration.cjs` contains logical database-copy and content-verification routines.
- `electron/host/` is wired from the Electron main process. LAN use remains subject to real private-network multi-PC acceptance; it must not be described as production-ready solely because CI passes.
- The renderer-to-main architecture remains renderer -> explicit preload API -> trusted main-process IPC -> services -> SQLite. Do not treat browser compatibility/local-storage paths as the installed Windows database source of truth.

## Documentation conflicts found and reconciled

The following documents were older than the current implementation. Their historical findings have now been retained with explicit current-status/supersession notices on `desktop-foundation`:

1. `docs/ARCHITECTURE.md` is dated 7 December and reports schema v28, older test/build IDs, plaintext-era security claims, and CSP `unsafe-inline` as current. These statements conflict with later source and the 18 December roadmap.
2. `docs/MODULE-INTEGRATION-AUDIT.md` is dated 11 December. It says production encryption is not integrated and multi-shop host transport is not implemented, while current source and `docs/ROADMAP.md` describe both as integrated (with physical acceptance still pending).
3. `docs/SECURITY-AUDIT.md` is dated 10 December. Its conclusion that production DB/backups remain plaintext is superseded by the production encryption integration. Its source-review findings should be retained only where still verified; it must not be used as the current security posture.
4. `docs/PRODUCTION-DATABASE-ENCRYPTION-MIGRATION.md` correctly states production encryption is implemented in its opening status and current-implementation sections, but later paragraphs still use transitional wording such as “being switched” and its sequencing section says to finish encryption before resuming LAN work. Those passages are stale.
5. `docs/CENTRAL-HOST-COMMAND-BOUNDARY.md` is broadly consistent with the current architecture: host/client implementation is wired, disabled by default, and not approved for live use until physical acceptance.

## Remaining release gates (not solved by CI)

- Install and launch the latest packaged installer on the owner's real Windows PC; verify first-run and offline restart persistence.
- Confirm recovery code is stored separately; test actual recovery on the owner's Windows account.
- Select a second HDD/external drive for backups and verify backup, restore, and replacement-PC recovery using a disposable copy first.
- Validate stock, IMEIs, invoices, GST, supplier ledger, damage and audit history against owner-approved test data before production migration.
- Test two or more physical shop PCs on a private LAN, including concurrent writes, host interruption/restart, revoked devices, wrong-shop staff, and uncertain network retries.
- Test the actual barcode scanner, direct printer path, and both agreed label sizes.
- Installer code signing remains outstanding.

## Scope and remaining work

This is a status reconciliation and targeted source inspection, not a line-by-line audit of every file and not a live penetration test. The planned targeted review of database encryption/restore, service authorization, transaction idempotency/accounting, LAN authorization/replay, renderer CSP/HTML sinks, and the physical acceptance checklist has since been completed and recorded in `docs/DEEP-AUDIT-RESULTS.md`. Remaining release work is the Windows #1579 build completion, trusted installer signing, and owner hardware acceptance W01–W12. Preserve the approved Dashboard design and do not merge into `main` without explicit owner approval.


## Final CI reconciliation — 18 December 2026

The earlier in-progress note above is superseded by Windows run **#1579**:

- Run ID `50332176931`, workflow commit `170c12e76e7528d6766726db1f01154a05cb0abb`, conclusion **success**; all 18 primary workflow steps completed successfully.
- **335/335 application tests passed**, **29/29 isolated encryption tests passed**, npm audit **0 vulnerabilities**.
- Previous/current Windows installer builds, upgrade/reinstall/uninstall with user-data preservation, first-run/owner recovery, encrypted SQLite native module, backup/restore and Windows DPAPI safeStorage round-trip all passed.
- Installer artifact `17242961517`; lockfile artifact `17243680451`.
- Browser smoke #392 passed. Workflow actions are v7. No Node 20 action-runtime or `punycode`/`url.parse` warnings were found; npm does report upstream deprecation of `boolean@3.2.0`, which is not a reported security vulnerability.
- Branch `desktop-foundation` is the active work branch. `main` remains unchanged at `b056b4bbe3698c52d307ffaa99c03b58cede0cdc`.
- Installer remains unsigned. Real hardware acceptance W01–W12, separate-drive backup/restore, physical LAN/scanner/printer, GST/accounting sign-off and trusted code signing remain release blockers. This remains a targeted audit and CI verification, not a line-by-line audit or penetration test.


## Current follow-up — 19 December 2026

- Latest verifier code fix: `8cbe3160c773f02d8eef23a78582c09c05c32f76`. CI #1666 / run `50375343347` is in progress for this exact code SHA; automated application tests and isolated encrypted SQLite/WAL/wrong-key/backup tests have passed, while previous-version installer build was running at the last poll. This does not supersede the full Windows release gate until all remaining steps pass.
- The duplicate-key JSON parser integration was fixed after #1665 exposed a `try/catch` syntax error. No CI-green claim is made yet for the latest verifier revision.
- Renderer follow-up: `index.html` has only external script tags and no inline HTML event-handler attributes; `script-src 'self'` is enforced by existing tests. `style-src 'unsafe-inline'` remains as a documented legacy styling limitation. Targeted dynamic render paths were reviewed for escaped text and fixed icon SVG allowlist; this was not a complete formal XSS audit.
- Latest main branch remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; all work remains on `desktop-foundation`.
- All physical W01–W12 checks, trusted installer signing, repository privacy decision, cleanup/expiry of old public installer artifact, and owner commercial licence decisions remain outstanding. The repo is still public; installer artifact upload remains private-repo gated.


## Release artifact and branch verification — 19 December 2026

- Rechecked GitHub repository metadata: visibility remains **PUBLIC**, default branch remains `main`; no visibility or branch-protection setting was changed.
- Current `main` SHA remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; work remains isolated to `desktop-foundation`.
- Actions artifact ID `17258302471` (old `Shekh-Stock-Windows-Installer` from run `50366801692`) is still present, size 132,625,829 bytes, with expiry `2027-01-01T19:08:22Z`. It has **not** been deleted. No artifact-delete action is available through the current GitHub connection; Owner must delete it manually or let it expire. Do not share its download URL.
- CI #1672 / run `50378544713` has only the lockfile review artifact (`shekh-stock-package-lock`); installer upload was skipped.
- Compare from workflow commit `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9` to current docs head showed 12 commits affecting only the four documentation files; no application code, workflow, Dashboard or `main` changes were introduced by this documentation batch.
