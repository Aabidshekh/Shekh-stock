> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative application baseline is schema v38, application SHA `de03ab9369067de2f4fa70c5220b932b7c230aae`, Windows CI #1785 / run `50756039274` SUCCESS (22/22 steps; 408/408 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

> **Current security-status notice — 18 December 2026**
> The historical findings below are retained for audit traceability. Several conclusions in those dated snapshots (especially plaintext production database/backups) have since been superseded by implementation work on `desktop-foundation`.
>
> Current verified position: production SQLite is encrypted; the database key is protected using Electron asynchronous safeStorage/Windows DPAPI; an owner recovery-code path exists; production backup/restore uses encrypted database handling; startup fails closed for missing/invalid keys or integrity failures; owner/staff role and shop-scope enforcement is checked in backend services; and the LAN host/client security boundary is implemented but disabled by default pending real-PC acceptance. Windows CI run #1578 passed 335/335 app tests and 29/29 isolated encryption tests, with 0 known dependency vulnerabilities at that run. Final restored-workflow browser smoke run #390 passed. GitHub Actions now use Node 24-compatible v7 majors; browser smoke #392 passed without action-runtime or deprecation warnings. Windows build #1579 passed the full application test step and is still running the remaining installer/encryption smoke checks.
>
> Renderer CSP follow-up: the current `index.html` has only external script tags, no inline executable script blocks, and no inline HTML event-handler attributes; the regression suite enforces this. `script-src 'self'` is active. `style-src 'unsafe-inline'` remains because legacy renderer styling still uses inline styles and needs a separately tested migration before removal.
>
> Targeted renderer sink review found displayed catalogue names, supplier/location labels, invoice fields and other business text escaped with the shared `esc()` helper in the inspected render paths; product icons use a fixed SVG path allowlist. This is a focused inspection, not a complete formal XSS audit.
>
> Remaining limitations are material: the installer is unsigned; DPAPI protection is tied to the Windows user/profile; a compromised local Windows account/admin or malware running in that context can access data while the app is active; old plaintext source/backup files can remain until the owner deliberately reviews/removes/converts them; a backup on the same physical disk does not protect against disk loss; and LAN, replacement-PC recovery, physical backup restore and business workflows still require real-hardware acceptance. This was a targeted code/test audit, not a live penetration test or proof of unhackability.
>
> For current evidence and release gates, use `docs/DEEP-AUDIT-RESULTS.md`, `docs/RELEASE-STATUS-RECONCILIATION.md`, and `docs/OWNER-WINDOWS-ACCEPTANCE.md`. The dated body below is historical context and must not override the current-status notice.

---

# Shekh Stock Security Audit

**Date:** 10 December 2026  
**Branch reviewed:** `desktop-foundation`  
**CI verification:** Windows workflow run #1019, tested head `f696d63e0e22db9b5c62da0b48d7b65aea6a7e5c`  
**Automated tests:** 199 application tests + 25 isolated encryption/backup/restore/recovery/migration tests passed; 0 failures  
**Dependency audit:** 0 known npm vulnerabilities reported by the workflow  
**Electron 45 native-module smoke test:** encrypted SQLite, backup, restore and recovery passed  
**Windows DPAPI smoke test:** async safeStorage key round-trip passed  
**Windows installer:** built successfully; artifact ID `16409483341`, 130,383,014 bytes. SHA-256: `9db42713c476dfe4d3e20c73ca33cc4b7fe4d89ac0e5dd575fe212371971d418`. The installer is not code-signed.

## Scope and limits

This was a defensive source-code review of the desktop branch, Electron IPC boundary, authentication, database and backup code, renderer HTML sinks, import handling, and the automated regression suite. It was not a live penetration test of a deployed Windows PC. No third-party system was attacked. Passing tests and a clean dependency audit do not prove that an application is unhackable.

## Findings

### Fixed in this audit

1. **Renderer HTML injection through a location name — fixed.** The legacy location manager inserted a user-controlled shop/godown name into an inline JavaScript handler. HTML entity escaping alone is not a safe way to place data inside executable JavaScript. The buttons now carry escaped data attributes and use event listeners. A regression test guards this boundary.
2. **Password-change session race — fixed.** Password verification and hashing are asynchronous. A session could be revoked while that work was in progress, yet the password update could still commit. The service now revalidates the same session immediately before the synchronous database update. A regression test revokes the session while verification is pending and confirms that the password is not changed.
3. **Restart-resettable login throttling — fixed and CI-verified.** Failed-login counters for known users are now stored in SQLite, so restarting the app does not clear a lockout. Five failed attempts trigger a 60-second lock. Successful login clears the counter; expired lock state resets on a subsequent failure. Unknown usernames do not create persistent rows, avoiding unbounded storage growth. Password input is capped before scrypt, and unknown/inactive accounts use a dummy scrypt verification to reduce simple timing-based account enumeration.
4. **Concurrent app instances — fixed and CI-verified.** The Electron main process now acquires a single-instance lock before opening SQLite. A second launch exits and focuses/restores the first window instead of creating another app process and database connection. Unit tests cover lock failure, window focus/restore, destroyed windows, and the main-process startup ordering. This protects against a second Shekh Stock instance in the same user session; it does not block other programs or other Windows users from accessing the database file.

### Existing protections verified in source

- Electron renderer has `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`.
- Privileged IPC is wrapped by a trusted-main-frame and exact local-app-URL check.
- External navigation and webview attachment are blocked; new windows are restricted to the app's blank print window.
- Passwords use salted scrypt hashes and timing-safe comparison; passwords must be 12–256 characters.
- Session tokens are generated from 32 random bytes and expire after 8 hours. Sessions are invalidated on logout, password changes, staff reset, deactivation, and shop reassignment.
- Core services enforce owner/staff roles and assigned-shop scope; purchase costs and cross-shop records are restricted.
- SQL queries in the reviewed service paths use prepared statements for values. XLSX import does not evaluate formulas and applies an uncompressed-size limit.
- The desktop app uses a local SQLite database and does not expose an application HTTP server in the reviewed main-process startup path.
- Electron single-instance locking is enforced before opening the local SQLite database.

## Remaining risks and recommended work

| Priority | Finding | What it means | Recommended mitigation |
|---|---|---|---|
| High | SQLite database and backups are not encrypted at application level | Someone with access to the Windows profile, disk, or backup drive may read or alter business data outside the app login | Enable Windows Device Encryption/BitLocker where supported; encrypt removable backup drives separately. Plan a properly keyed database-encryption migration; do not hard-code a shared key in the installer. |
| Medium | CSP still permits `unsafe-inline` | Inline scripts and event handlers remain allowed. A future HTML injection bug could have a larger impact | Migrate inline scripts and generated inline handlers to external scripts/event listeners, then enforce a restrictive CSP. Do not simply remove the directive before that migration, because existing screens rely on inline code. |
| Medium | Authentication security-event logging is not yet comprehensively reviewed | Persistent throttling is in place, but a protected, privacy-conscious record of authentication and security events still needs review | Review audit event coverage, avoid storing passwords/tokens, and protect log access and retention. |
| Medium | Installer is unsigned | Windows cannot cryptographically verify the publisher identity of the installer | Obtain a code-signing certificate, sign the installer, and publish a verified SHA-256 checksum with each release. |
| Medium | Electron uses the `file://` app origin | Electron's current guidance prefers a custom app protocol where practical | Evaluate a secure, narrowly scoped custom protocol as a separate tested change. |
| High (environmental) | Malware, Windows administrator access, or physical access to an unlocked PC | An attacker controlling the Windows account can read files and may manipulate the local database regardless of app-level roles | Keep Windows patched, use a strong private Windows sign-in, lock the PC when unattended, restrict staff from the Windows desktop and backup folders, and keep an offline backup copy disconnected when not in use. |

## Practical attack paths considered

- **Malicious local user or staff member:** attempt to use another shop's data or invoke owner-only actions. Role and location checks exist in the services and regression tests; do not share the owner's app password.
- **Malicious imported data:** craft product, supplier, category, or location text to trigger HTML/JavaScript when rendered. The location-name handler issue found in this review was fixed; the broader inline-script/CSP migration remains outstanding.
- **Stolen PC, disk, or backup:** copy the SQLite database or a backup and inspect it outside Shekh Stock. This remains possible without disk/backup encryption.
- **Malware or compromised Windows account:** read the app's files or manipulate data while running as the same Windows user. App login cannot defend against a fully compromised host.
- **Password guessing:** a persistent five-failure, 60-second lock is now enforced for known users. It raises the cost of repeated guessing but is not a substitute for strong passwords and host security.
- **Fake or modified installer:** an unsigned installer is harder for Windows and the user to authenticate. Use releases from the official repository and verify the release artifact until code signing is available.
- **Dependency compromise:** the #979 CI dependency audit reported zero known npm vulnerabilities. Continue auditing dependencies and keeping Electron/Node dependencies updated.

## Overall assessment

Shekh Stock is **not unhackable**. Its offline desktop architecture reduces direct internet exposure compared with a public web server, and the Electron isolation, IPC checks, role boundaries, password hashing, and now-persistent login throttling are meaningful protections. The most important remaining exposure is local: unencrypted database/backups and a compromised or accessible Windows account. CSP hardening, security-event logging review, and installer signing remain outstanding.

The #1019 Windows workflow passed all 199 application tests and 25 isolated encryption/backup/restore/recovery/migration tests, reported zero known npm vulnerabilities, passed Electron 45 native-module and async safeStorage/DPAPI smoke tests, and built a Windows x64 installer. This is CI verification, not a live penetration test or proof that the installer works correctly on the user's actual PC. Final testing on the actual Windows PCs and backup drives is still required.

## Follow-up verification: persistent login throttling

Schema version 29 adds a `login_attempts` table keyed to existing user IDs. Regression tests cover lockout persistence after recreating the auth service/database connection, lock expiry reset, successful-login cleanup, and the absence of rows for unknown usernames. All 194 tests passed in workflow run #979.

## Follow-up: isolated encryption, backup and migration prototype

Windows CI workflow run #1019 passed the 199-test application suite, 25 isolated encryption prototype tests, dependency audit, Windows x64 installer build, Electron 45 native-module smoke test, and real asynchronous safeStorage/DPAPI key round-trip.

The isolated prototype uses `better-sqlite3-multiple-ciphers@13.2.0` with ChaCha20-Poly1305 (`chacha20`). Tests cover encrypted database creation/reopen, wrong-key rejection, WAL recovery, encrypted `VACUUM INTO` backup, backup integrity, restore rollback, sidecar rejection, owner recovery-code wrapping, simulated restore to a fresh host profile, plaintext schema-v29 copy encryption with `.rekey(Buffer)`, source preservation, and orphaned migration-staging cleanup.

**No production database encryption has been enabled.** The production app still uses its original plaintext SQLite driver and plaintext backup/restore paths. The prototype helpers are isolated under `security-prototype` and are not the live app's database provider. Production work still needs central-host architecture, a migration-specific journal/lock beyond the app-level single-instance lock, crash-safe replacement of the original DB, conversion staging ACLs, recovery-code UI, replacement-host testing, and conversion of every automatic/manual/pre-import/pre-migration/restore backup path. The DPAPI-protected local key remains tied to its Windows user/profile; the recovery-code path is only simulated on CI, not tested on a physical replacement PC.
