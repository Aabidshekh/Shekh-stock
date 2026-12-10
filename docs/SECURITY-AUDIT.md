# Shekh Stock Security Audit

**Date:** 10 December 2026  
**Branch reviewed:** `desktop-foundation`  
**CI verification:** Windows workflow run #991, tested head `c38ef9e50d131004ac3e34833aa7fb5a8d020850`  
**Automated tests:** 194 application tests + 8 isolated encryption/key-store tests passed; 0 failures  
**Dependency audit:** 0 known npm vulnerabilities reported by the workflow  
**Windows Electron DPAPI smoke test:** passed using Electron 45.6.0 async safeStorage  
**Windows installer:** built successfully; artifact ID `16408118943`, 130,382,679 bytes. SHA-256: `a5bc7ae4c51e5c0a332d5cc95b67aa9e35dc96f5ac4a06c8a69ca7da9e39ecf8`. The installer is not code-signed.

## Scope and limits

This was a defensive source-code review of the desktop branch, Electron IPC boundary, authentication, database and backup code, renderer HTML sinks, import handling, and the automated regression suite. It was not a live penetration test of a deployed Windows PC. No third-party system was attacked. Passing tests and a clean dependency audit do not prove that an application is unhackable.

## Findings

### Fixed in this audit

1. **Renderer HTML injection through a location name — fixed.** The legacy location manager inserted a user-controlled shop/godown name into an inline JavaScript handler. HTML entity escaping alone is not a safe way to place data inside executable JavaScript. The buttons now carry escaped data attributes and use event listeners. A regression test guards this boundary.
2. **Password-change session race — fixed.** Password verification and hashing are asynchronous. A session could be revoked while that work was in progress, yet the password update could still commit. The service now revalidates the same session immediately before the synchronous database update. A regression test revokes the session while verification is pending and confirms that the password is not changed.
3. **Restart-resettable login throttling — fixed and CI-verified.** Failed-login counters for known users are now stored in SQLite, so restarting the app does not clear a lockout. Five failed attempts trigger a 60-second lock. Successful login clears the counter; expired lock state resets on a subsequent failure. Unknown usernames do not create persistent rows, avoiding unbounded storage growth. Password input is capped before scrypt, and unknown/inactive accounts use a dummy scrypt verification to reduce simple timing-based account enumeration.

### Existing protections verified in source

- Electron renderer has `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`.
- Privileged IPC is wrapped by a trusted-main-frame and exact local-app-URL check.
- External navigation and webview attachment are blocked; new windows are restricted to the app's blank print window.
- Passwords use salted scrypt hashes and timing-safe comparison; passwords must be 12–256 characters.
- Session tokens are generated from 32 random bytes and expire after 8 hours. Sessions are invalidated on logout, password changes, staff reset, deactivation, and shop reassignment.
- Core services enforce owner/staff roles and assigned-shop scope; purchase costs and cross-shop records are restricted.
- SQL queries in the reviewed service paths use prepared statements for values. XLSX import does not evaluate formulas and applies an uncompressed-size limit.
- The desktop app uses a local SQLite database and does not expose an application HTTP server in the reviewed main-process startup path.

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

The #991 Windows workflow passed all 194 application tests and 8 isolated encryption/key-store tests, reported zero known npm vulnerabilities, passed the Electron async safeStorage/DPAPI smoke test, and built a Windows x64 installer. This is CI verification, not a live penetration test or proof that the installer works correctly on the user's actual PC. Final testing on the actual Windows PCs and backup drives is still required.

## Follow-up verification: persistent login throttling

Schema version 29 adds a `login_attempts` table keyed to existing user IDs. Regression tests cover lockout persistence after recreating the auth service/database connection, lock expiry reset, successful-login cleanup, and the absence of rows for unknown usernames. All 194 tests passed in workflow run #979.

## Follow-up: isolated encryption prototype

Windows CI workflow run #989 passed the existing 194-test application suite, 8 isolated encryption/key-store prototype tests, dependency audit, and Windows x64 installer build. The prototype uses `better-sqlite3-multiple-ciphers@13.2.0` with the ChaCha20-Poly1305 (`chacha20`) cipher and verifies correct-key reopen, wrong-key rejection, WAL recovery, and fail-closed key-file behavior. A separate Windows CI smoke test launched Electron 45.6.0 and verified the real asynchronous safeStorage/DPAPI encrypt-decrypt and key-store reopen path.

**No production database encryption has been enabled.** The prototype is separate from the app's existing SQLite driver. The current backup method and centralized multi-shop host architecture still need a dedicated encryption-aware design. In particular, a per-Windows-user DPAPI key is not directly portable between shop PCs. The existing database and backup flow remain unchanged until migration, backup/restore, and cross-host recovery are fully verified.
