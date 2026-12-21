# Host-local Licence Activation Storage and Owner UI Design

**Review date:** 19 December 2026  
**Branch:** `desktop-foundation`  
**Status:** Design reference. The request-only protected installation identity and Owner activation-request export are implemented; production activation import/status and enforcement remain disabled and Owner-blocked.

## Purpose and safety boundary

Define the host-local storage and Owner workflow before production activation is implemented. This design does not choose commercial terms, generate a production signing key, enforce seats/features, or alter existing shop operation.

Commercial licensing remains separate from:
- Staff authentication and Owner recovery.
- LAN device pairing and shop-client credentials.
- Encrypted business database keys and database recovery codes.

A missing, invalid, expired, corrupt, or host-mismatched licence must never delete, encrypt-over, lock, or make business records inaccessible. Owner backup, restore and data export remain available in every licence state.

## Existing foundations

- The standalone Ed25519 verifier is in `electron/security/licence-verifier.cjs`; it accepts a trusted public key and verifies bounded signed JSON claims. It is covered by a signed test-fixture round-trip in Windows CI.
- Electron main-process IPC checks the trusted local application frame.
- The request-only installation identity store and Owner-gated activation-request export are integrated through the central-host main process, trusted IPC/preload and Owner Settings UI. The local identity is protected with Windows DPAPI/safeStorage and the exported request contains an opaque host binding.
- `database-key-store.cjs` and `lan-tls-identity.cjs` provide protected local records, size limits, regular-file checks and atomic temporary-file replacement.
- The LAN pairing service is host-side. Its pairing-code consumption and device insertion are transactional.

These foundations do not mean production activation is integrated: no production public key, signed activation import/status/startup verification, rehost recovery, seat enforcement or feature enforcement is active.

## Proposed host-local files

Keep licensing outside the SQLite business database and outside shop-client UI storage:

- `<userData>/security/licence-installation-identity.json`: versioned record containing a random installation identity protected by Electron async safeStorage/Windows DPAPI.
- `<userData>/security/licence-activation.json`: versioned record containing the imported signed licence envelope and a minimal verification snapshot. Treat the envelope as untrusted input on every startup; re-verify it against the embedded production public key and current policy.
- Optional diagnostic metadata may contain schema version and timestamps only. Never persist the private signing key, plaintext installation secret, recovery code, or raw hardware fingerprint.

Do not include these files in ordinary business-data exports by default. A future dedicated owner-controlled licence migration/rehost package must be explicitly designed; copying a DPAPI-protected identity to another Windows installation is not a valid rehost procedure.

## Installation identity and host binding

1. On the host PC only, generate a cryptographically random installation secret (at least 256 bits) once.
2. Protect it with Electron asynchronous safeStorage. If Windows protection is unavailable, do not silently fall back to plaintext storage and do not activate.
3. Derive a stable opaque host-binding value using a domain-separated cryptographic hash/HMAC over the protected installation secret and product context. The raw secret and derived binding must never appear in logs, UI, IPC responses or LAN messages.
4. Do not bind to mutable hardware serials, MAC addresses, disk IDs or CPU identifiers. Normal component replacement should not unexpectedly deactivate the installation.
5. Reinstallation on the same Windows account should preserve the protected record when userData is preserved. Database recovery and licence rehost are distinct operations.
6. A replacement PC requires an owner-approved rehost workflow and a newly issued signed activation. Do not copy the old DPAPI identity or infer an automatic hardware transfer.

## Import and persistence transaction

1. Only the local Owner UI may open the OS file picker. Staff and shop-client PCs cannot import, replace, inspect or reset activation.
2. Enforce a small fixed maximum file size before reading; require a regular file and reject symbolic links where the platform permits this check.
3. Parse strict JSON, reject duplicate keys, unknown envelope fields, invalid base64, malformed signature, wrong product/schema, and invalid claims. Use the existing verifier; do not implement a second signature format.
4. Verify against the embedded trusted Ed25519 public key and the current installation binding before changing the active record.
5. Write the new activation to a unique temporary file with restrictive permissions, flush it, then atomically replace the active file. Preserve the last valid activation if parsing, signature, binding, storage, or replacement fails.
6. Re-read and verify the persisted record after replacement. On failure, restore the prior valid record or leave it intact; never modify the business database.
7. Never log licence contents, signatures, activation secrets, customer-sensitive references, or host binding.

## Startup and status behavior

- Startup reads and verifies the activation locally on the central host. A missing activation is a status, not a database-startup failure.
- A storage/decryption failure produces a recoverable Owner warning and a non-enforcing status. It must not create a new installation identity automatically when an existing activation record exists.
- Status returned to UI is a strict allowlist: `state`, `edition`, `issuedAt`, `expiresAt`, `hostBound`, and a short safe reason code. Never return the signed envelope, raw claims, public/private key material, or installation identity.
- Suggested states: `not-installed`, `valid`, `expired`, `invalid-file`, `signature-invalid`, `host-mismatch`, `storage-unavailable`, `storage-corrupt`, `clock-invalid`, `rehost-required`.
- Invalid import must not replace an existing valid activation. Expiry or corruption must not block Owner access to business data, backup, restore or export.
- Clock rollback/grace behavior is intentionally undefined until the Owner selects perpetual vs subscription and approves an explicit policy. Do not add hidden grace periods or enforcement assumptions.

## Owner UI and IPC boundary

Provide a small Owner-only Licensing section in host Settings:
- Current status and edition.
- Issue/expiry information when available.
- Import signed licence file.
- Re-check status.
- A recovery/rehost explanation and support reference, without exposing host identity.
- Confirmation before replacing a currently valid activation.

IPC must be registered only in the trusted Electron main process and require a fresh Owner authorization for import, replacement and any future reset/rehost action. Preload exposes narrow methods only. Do not add licensing commands to `LAN_CLIENT_COMMANDS`, LAN pairing, shop-client bootstrap, or any client API. Staff receives no licence status or file path.

## Future seat enforcement boundary (disabled until policy approval)

When Owner-approved seat rules exist:
- Count only active (non-revoked) paired devices according to the approved host-seat definition.
- Perform the seat count inside the same database transaction as pairing-code consumption and device insertion, immediately before insertion.
- If the seat check fails, throw inside the transaction so pairing-code consumption rolls back.
- Revoked devices do not consume seats; rejected pairing must not disconnect existing devices or invalidate their credentials.
- Test concurrent pairing to prove the limit cannot be exceeded.

No seat enforcement is part of this design-only checkpoint.

## Required regression and acceptance tests before production activation

- Valid import; wrong signer; altered payload; wrong product/schema; duplicate keys; malformed/oversized files.
- Host mismatch and invalid/expired timestamps.
- Invalid import preserves the previous valid activation byte-for-byte.
- DPAPI unavailable, decrypt failure, corrupted record, missing identity and atomic-write interruption.
- Existing identity is never silently regenerated after corruption or decryption failure.
- Same-PC restart/reinstall persistence and documented replacement-PC rehost.
- Owner-only IPC; staff denial; shop-client/LAN command denial.
- No activation data or host identity in logs, UI payloads, or LAN responses.
- Backup, restore and export work with every licence state.
- If seat enforcement is later approved: concurrent seat race, revoked-seat reuse and pairing-code rollback.

## Owner decisions still required

Do not implement production enforcement, issue real licences or generate the production signing key until the Owner confirms:
- Offer BOTH commercial models: Lifetime (perpetual) and Subscription. Customers choose; prices differ.
- The two plans may have different feature entitlements. Keep the everyday/core stock workflow in Lifetime; Subscription may include premium modules/services, larger limits, advanced reports, ongoing updates and priority support. Exact entitlements and prices are not approved yet.
- Lifetime claims use no expiry (`expiresAtMs: null`); Subscription claims use an explicit finite expiry. Both are signed and host-bound according to the same verifier contract.
- Number of shop-client seats and whether the host PC counts.
- Replacement-PC/reactivation allowance and approval process.
- Subscription offline grace period, renewal behavior and clock-rollback response.
- Exact module entitlements (Repairing Workspace, Android, iPhone, multi-business), edition names and stable feature identifiers.

## Decision

**Approved engineering direction for future implementation:** host-local, Owner-only, DPAPI-protected installation identity; signed-file verification on every startup; atomic activation replacement; no hardware fingerprint; no LAN exposure; no business-data lockout.

**Not approved / not implemented:** commercial terms, production key generation, activation enforcement, seat enforcement, subscription grace, automatic rehost, or feature gating.



## Offline activation request/export (implemented as an isolated store capability)

- The host-local store can create an offline activation request object after ensuring a protected installation identity exists.
- Request fields are limited to: request format version, product ID, licence schema version, random request ID, creation timestamp, and opaque host-binding value.
- The request contains no customer name/reference, machine serial, MAC address, disk/CPU identifier, plaintext installation secret, or private key.
- The opaque binding is included only in an owner-mediated request file intended to be saved locally and sent manually to the licence issuer. It must never be returned in ordinary renderer IPC, logs, shop-client bootstrap, or LAN responses.
- The future main-process flow must require a fresh Owner authorization, open a Save dialog, write the request file with restrictive local permissions, and return only a success/failure result plus the chosen file path to the Owner UI. The binding itself must not be exposed as an IPC result.
- Creating a request does not activate a licence, choose commercial terms, contact a server, or enforce seats/features. It may create the protected installation identity; it must not touch the business database.
- The request format is a technical exchange contract only. Issuer-side validation, customer/order association, signing policy, key custody, and production public-key embedding remain separate Owner-controlled work.


## Owner commercial decision — 19 December 2026

- **Confirmed:** offer both Lifetime and Subscription licences at separate prices; the customer chooses the model.
- **Confirmed direction:** differentiate the plans through signed feature entitlements. Lifetime should retain a useful perpetual core stock workflow; Subscription can include premium capabilities/services and larger limits. The final feature matrix and prices remain to be approved.
- **Data safety invariant:** expiry/cancellation may disable subscription-only capabilities after the approved grace/renewal policy, but must never delete, encrypt away, or block export/backup/restore of business data. Preserve safe access to existing business records.
- No commercial prices, exact seat limits, grace period, edition identifiers or feature IDs are set by this decision. No enforcement or production key generation is authorized yet.