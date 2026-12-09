# Shekh Stock Security Audit

**Date:** 9 December 2026  
**Branch reviewed:** `desktop-foundation`  
**CI verification:** Windows workflow run #967, head `f6af67b5e3228de8b013d35ee0a3d33e1a4ad5cd`  
**Automated tests:** 192 passed, 0 failed  
**Dependency audit:** 0 known npm vulnerabilities reported by the workflow  
**Windows installer:** built successfully; artifact ID `16292406267`, 130,381,957 bytes. SHA-256: `634e1172adda6fe0dc07629ee0d6a0361cd6e509c31dcb6f5acc26f14a5e88ec`. The installer is not code-signed.

## Scope and limits

This was a defensive source-code review of the desktop branch, Electron IPC boundary, authentication, database and backup code, renderer HTML sinks, import handling, and the automated regression suite. It was not a live penetration test of a deployed Windows PC. No third-party system was attacked. Passing tests and a clean dependency audit do not prove that an application is unhackable.

## Findings

### Fixed in this audit

1. **Renderer HTML injection through a location name — fixed.** The legacy location manager inserted a user-controlled shop/godown name into an inline JavaScript handler. HTML entity escaping alone is not a safe way to place data inside executable JavaScript. The buttons now carry escaped data attributes and use event listeners. A regression test guards this boundary.
2. **Password-change session race — fixed.** Password verification and hashing are asynchronous. A session could be revoked while that work was in progress, yet the password update could still commit. The service now revalidates the same session immediately before the synchronous database update. A regression test revokes the session while verification is pending and confirms that the password is not changed.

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
| Medium | Login throttling is held in memory | Restarting the app clears the failed-login counter; authentication failures are not yet recorded as security events | Persist bounded lockout state for known accounts and add protected authentication success/failure logging, with safeguards against account-lockout denial of service. |
| Medium | Installer is unsigned | Windows cannot cryptographically verify the publisher identity of the installer | Obtain a code-signing certificate, sign the installer, and publish a verified SHA-256 checksum with each release. |
| Medium | Electron uses the `file://` app origin | Electron's current guidance prefers a custom app protocol where practical | Evaluate a secure, narrowly scoped custom protocol as a separate tested change. |
| High (environmental) | Malware, Windows administrator access, or physical access to an unlocked PC | An attacker controlling the Windows account can read files and may manipulate the local database regardless of app-level roles | Keep Windows patched, use a strong private Windows sign-in, lock the PC when unattended, restrict staff from the Windows desktop and backup folders, and keep an offline backup copy disconnected when not in use. |

## Practical attack paths considered

- **Malicious local user or staff member:** attempt to use another shop's data or invoke owner-only actions. Role and location checks exist in the services and regression tests; do not share the owner's app password.
- **Malicious imported data:** craft product, supplier, category, or location text to trigger HTML/JavaScript when rendered. The location-name handler issue found in this review was fixed; the broader inline-script/CSP migration remains outstanding.
- **Stolen PC, disk, or backup:** copy the SQLite database or a backup and inspect it outside Shekh Stock. This remains possible without disk/backup encryption.
- **Malware or compromised Windows account:** read the app's files or manipulate data while running as the same Windows user. App login cannot defend against a fully compromised host.
- **Password guessing:** the app currently applies a temporary five-failure lock, but the counter is memory-only and resets after restart.
- **Fake or modified installer:** an unsigned installer is harder for Windows and the user to authenticate. Use releases from the official repository and verify the published SHA-256 until code signing is available.
- **Dependency compromise:** the reviewed CI dependency audit reported zero known npm vulnerabilities on this run. Continue auditing dependencies and keeping Electron/Node dependencies updated.

## Overall assessment

Shekh Stock is **not unhackable**. Its offline desktop architecture reduces direct internet exposure compared with a public web server, and the Electron isolation, IPC checks, role boundaries, and password hashing are meaningful protections. The most important remaining exposure is local: unencrypted database/backups and a compromised or accessible Windows account. CSP hardening, persistent login throttling/security logging, and installer signing are the next software hardening priorities.

The #967 build passed all 192 automated tests and produced a Windows installer. The static review and regression tests are not a substitute for final testing on the actual Windows PCs and backup drives.

## Follow-up hardening: persistent login throttling

After the initial audit, the desktop database schema was advanced to version 29 with a `login_attempts` table keyed to existing user IDs. Failed-login counters and the 60-second lock expiry now survive application restarts. Expired locks reset the counter on the next failed attempt; a successful sign-in clears the row. Unknown usernames do not create database rows, avoiding unbounded persistent storage growth from arbitrary username guesses. Password input is capped at 256 characters before scrypt, and unknown/inactive usernames use a dummy scrypt hash to reduce simple account-enumeration timing differences.

Regression coverage was added for lockout persistence after recreating the auth service/database connection, lock expiry reset, successful-login cleanup, and the absence of rows for unknown usernames. This follow-up requires a successful CI run before it should be treated as verified.
