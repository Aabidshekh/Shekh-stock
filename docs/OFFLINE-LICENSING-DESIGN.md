# Offline Commercial Licensing — Design and Release Gate

**Status:** Design only. No licence enforcement is implemented.
**Branch:** `desktop-foundation`
**Scope:** Commercial authorization for the installed Windows host and paired shop clients. This is separate from staff login, LAN pairing, and database encryption.

## Product intent

Shekh Stock is intended to run offline on an owner-controlled Windows host with shop clients on the private LAN. Commercial licensing must therefore work without a cloud login, phone-home check, or continuous internet connection.

The first implementation should support:
- One licensed business/installation.
- One central Windows host installation.
- A configurable number of paired shop-client seats, with the default deployment policy to be confirmed by the owner.
- A documented owner-controlled process to move the licence to a replacement host PC.
- No loss of inventory data or access to backups merely because a licence expires or a hardware identifier changes.

Do not hard-code the user's three-shop topology as a permanent licence limit. Commercial seat counts and editions must be claims in the signed licence.

## Keep four security concepts separate

1. **Staff authentication:** Owner/staff usernames, password hashes, roles and shop scope.
2. **LAN device pairing:** Unique device credential, one-time pairing code, TLS certificate pinning, and owner revocation. This controls which terminals can connect to the host.
3. **Database encryption:** Protects the central SQLite file and backups at rest.
4. **Commercial licence:** Proves that this copy of Shekh Stock is authorized for a business, edition, host and a defined number of client seats.

A paired device is not automatically a paid/licensed seat. A valid licence does not bypass staff roles or device pairing.

## Licence format and cryptography

Use a digitally signed, versioned JSON licence envelope. Recommended signature: Ed25519 via Node's built-in `crypto` APIs.

- The signing private key is held offline by the product owner and is never committed, shipped, or stored in the application.
- The application contains only the public verification key.
- The licence payload is canonicalized before signing; the verifier rejects unknown critical fields, malformed types, unsupported versions, duplicate/ambiguous JSON keys, and invalid signatures.
- Signature verification is local and deterministic; no server request is required.
- Include a random licence ID and schema version to support revocation/reissue records outside the app.
- Do not use a shared secret embedded in the executable. A customer who extracts the app must not be able to mint a valid licence.

Suggested signed claims (exact commercial values remain configurable):
- Product identifier and licence schema version.
- Licence ID.
- Business/customer display reference (avoid storing unnecessary personal data).
- Edition and feature entitlements.
- Issued-at timestamp.
- Optional expiry timestamp or perpetual flag.
- Host binding identifier (when binding is enabled).
- Maximum paired-client seats.
- Optional support/maintenance entitlement end date, separate from core app usability.
- Rehost/recovery policy identifier.

The verifier must validate every required claim and reject a licence for a different product, malformed dates, impossible seat limits, unsupported editions, or an invalid signature.

## Offline activation flow

1. On first Owner setup, the app creates a local installation identity and shows a short activation request code/file.
2. The owner sends that request to the licensor through a separate trusted channel.
3. The licensor signs a licence file using the offline private key.
4. The owner imports the signed licence file in Shekh Stock.
5. The app verifies the signature and claims locally, then records the activation state in a tamper-evident local record.
6. The app continues to work without internet access. No recurring cloud heartbeat is required.
7. Licence status is visible to the Owner: edition, licensed business, host binding state, client seats used/allowed, issue/expiry and recovery instructions.

Do not put a private signing key, password, or reusable activation secret in the activation request.

## Host identity and hardware binding

Hardware binding should apply to the central host installation, not independently to every staff login.

- Prefer a privacy-minimized, stable, locally generated installation identity protected by Windows DPAPI/safeStorage, with carefully selected hardware signals used only as supporting evidence.
- Avoid relying on one mutable component such as MAC address, disk serial, Windows username, or CPU identifier as the sole binding.
- Do not upload machine identifiers; licensing is offline.
- Treat a hardware change as a possible rehost/recovery event, not proof of piracy.
- Define a documented Owner reactivation process for motherboard replacement, Windows reinstall, failed disk, or a replacement PC.
- Rehosting should invalidate the previous host entitlement only after the replacement activation succeeds or the owner explicitly confirms the transfer.
- Preserve access to database recovery and backups during a licence problem. Never make the only copy of business data inaccessible due to an activation mismatch.

Hardware binding is a deterrent and entitlement check, not unbreakable anti-copy protection. A local administrator or reverse engineer may patch a client-side check; keep sensitive business authorization and host operations behind the existing central-host boundary.

## Client seat policy

The licence's `maxClientSeats` claim should be checked by the central host when the Owner pairs a new shop device.

- Existing paired devices remain listed and manageable.
- Revoked devices do not consume an active seat.
- Replacing a broken PC requires revoking/transferring the old seat or an Owner-approved recovery path.
- Never silently delete a device or block all existing shops because a new pairing exceeds the limit.
- Pairing remains Owner-only and uses the existing one-time, expiring pairing code.
- The host must enforce the seat limit transactionally to prevent two simultaneous pairing requests from exceeding it.

The exact seat count, grace policy and whether the host PC counts as a seat require owner confirmation before enforcement.

## Expiry, time changes and grace

The Owner must choose one commercial model before implementation:
- Perpetual core licence with optional separately dated support entitlement; or
- Time-limited subscription licence with offline expiry.

If expiry is used, implement a documented offline grace period and safe handling of clock rollback. Do not suddenly lock out stock, invoices, backup, restore, or data export. A licence expiry should restrict only the features legally tied to the expired entitlement, with clear Owner warnings and a recovery/export path.

## Threat model and limits

This design protects against casual copying and unauthorized use by making licence issuance dependent on an offline signing key and binding the entitlement to an installation. It does not make a Windows desktop application impossible to patch, copy, or reverse engineer.

Defences:
- Private signing key never ships.
- Public-key signature verification in the app.
- Host-side checks for client seats and licensed feature entitlements.
- Audit log for activation, rehost, seat addition and revocation.
- No secrets or machine identifiers in logs.
- Secure local persistence and backup/recovery.
- Tests for malformed licences, wrong product, wrong host, tampered payload, duplicate activation, seat races, clock rollback and replacement-PC recovery.

Out of scope:
- Cloud activation or continuous internet checks.
- Collecting personal or hardware data remotely.
- DRM claims that promise the software cannot be cracked.
- Encrypting or withholding the user's own data as a licence enforcement mechanism.

## Implementation sequence

1. Freeze the licence policy: perpetual vs subscription, seat count, host binding, replacement-PC allowance, and grace/expiry.
2. Add a standalone pure licence verifier with a test-only keypair. Do not add production signing private keys to the repo.
3. Add licence persistence and Owner status UI with tamper/corruption recovery behavior.
4. Integrate host binding and rehost flow with DPAPI-protected installation identity.
5. Enforce client-seat count inside the host's transactional pairing path.
6. Enforce only explicitly licensed optional modules; never block access to existing business data, backup or restore.
7. Add signed test licences and negative tests; include the verifier and host pairing paths in Windows CI.
8. Have the Owner generate and safeguard the production signing key outside GitHub and the application environment.

## Release gate

Offline licensing remains **NOT IMPLEMENTED** until the verifier, host binding/recovery, seat enforcement, Owner UI, signed test fixtures, Windows CI and replacement-PC acceptance all pass. Code signing of the Windows installer is a separate requirement documented in `docs/RELEASE-SIGNING.md`.

## Owner decisions required before production enforcement

- Perpetual licence or subscription?
- How many shop-client PCs are included by default, and is the host PC counted?
- How many replacement-PC/reactivation events should be allowed, and who approves them?
- If subscription is selected, what offline grace period should apply?
- Which future modules (for example Repairing Workspace or Android companion) are separate paid entitlements?
