> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative Windows package/test baseline is schema v38, package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62` is included. The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

# Central Host and Shop Client Security Boundary

**Status (21 December 2026):** LAN host/client implementation is wired into the desktop app and remains disabled by default. Source-level authorization and Windows CI checks passed through #1785; live multi-PC deployment is still not approved until Owner physical W10 acceptance passes.

## Architecture

- The **host PC** owns the only business database and encryption key. The database stays in the host's per-user application-data directory.
- A **shop client PC** stores only its paired-device credential (protected by Windows DPAPI/safeStorage), the pinned host address/fingerprint, pending request IDs (DPAPI-encrypted), and non-sensitive UI preferences.
- A first-run shop client selection opens `client-setup.html`. It does not initialize or fall back to a local stock database.
- The owner starts and stops the host listener from Settings. It binds to one active private IPv4 interface on port **47652**; it is not started automatically.
- Windows Firewall is not modified by the app. The owner must allow the app on **Private networks only**, never Public networks.

## Pairing and transport

1. The owner generates a one-time pairing code for one shop. It expires after 10 minutes and can be redeemed only once.
2. The host presents its HTTPS address and SHA-256 certificate fingerprint.
3. The client checks the pinned fingerprint before sending the pairing code. The host returns a device credential once; the client protects it with asynchronous safeStorage/DPAPI.
4. Every command uses HTTPS with TLS 1.2 or later. The client checks the host certificate fingerprint before transmitting its paired-device credential or command.
5. The host accepts connections only from private IPv4 clients, applies request/body limits and per-IP rate limits, and exposes only the explicit staff command allowlist.
6. Pairing identifies the device; staff must still sign in separately. The host rejects owner accounts and staff not assigned to the device's paired shop.
7. The host resolves device ID and shop assignment from its own pairing database. Client-supplied device/location IDs are never trusted.

## Shop-client command boundary

The current allowlist is intentionally limited to staff workflows:
- Staff login, logout and password change.
- Safe location names and staff-visible product catalog reads.
- Shop-scoped device, batch and inventory reads.
- Transfer request, transfer details and transfer receipt.
- Sales, customer returns and damage transactions.
- Shop-scoped sales history/details and dashboard summary.

Owner-only product/category administration, purchases, supplier ledgers/payments, stock adjustments/out, transfer approval/dispatch, global reports, database backup/restore, imports, migrations, recovery-code management and paired-device administration remain host-local.

The shop-client authorizer binds location filters for device, batch, sales-history and dashboard reads to the paired shop. Existing business services continue to enforce staff location and role permissions on writes and detail reads. The safe staff location list contains location names only; it does not expose other shops' stock, valuation or GSTIN.

## Replay and uncertain network outcomes

- Schema v32 adds persistent per-device LAN request receipts with unique request IDs and SHA-256 request fingerprints.
- The host consumes a request ID only after paired-device and staff-session authorization.
- The client keeps pending write request IDs in a DPAPI-encrypted file. If the network drops after a request may have reached the host, the client reuses the same ID rather than silently issuing a new write.
- Successful requests clear their pending receipt. An explicit host rejection clears it; uncertain network failures keep it. A replay receives HTTP 409 and asks the user to check the host records before retrying.
- Pending requests older than the replay-retention window are blocked rather than automatically assigned a new ID.

## Host-local boundary

The LAN API must never expose:
- Native file pickers or local filesystem paths.
- Backup selection, backup restore, import, or legacy migration.
- Raw SQLite access, SQL execution, database paths, encryption keys or recovery codes.
- Owner-only administration, staff management, global inventory valuation or host shutdown/restart controls.

Errors returned to a shop client are sanitized. The client has no local stock database fallback: if the host is offline, business commands fail rather than writing to a separate ledger.

## Current implementation files

- `electron/host/lan-command-policy.cjs`: fixed allowlist, versioned request envelope, size limit, device authentication, staff authorization and persistent replay guard.
- `electron/host/lan-https-server.cjs`: private-interface HTTPS listener, pairing endpoint, command endpoint, rate limits and bounded request/response sizes.
- `electron/host/lan-https-client.cjs`: pinned HTTPS command transport and one-time pairing redemption.
- `electron/security/lan-tls-identity.cjs`: self-signed host identity with private key protected by asynchronous safeStorage/DPAPI.
- `electron/security/lan-request-replay.cjs` and migration `032_lan_request_replay.sql`: persistent replay receipts.
- `electron/host/shop-client-bootstrap.cjs` and `shop-client-config.cjs`: pairing, DPAPI credential storage, host pin configuration and encrypted pending-write IDs.
- `electron/main.cjs`, `electron/preload.cjs`, `client-setup.html`, and the owner Settings panel: host/client startup mode, owner listener controls and shop-client pairing.

## Verification still required before live use

- Current Windows CI must pass the new LAN transport, pairing, DPAPI, replay, shop-scope and shop-client no-local-database tests, plus installer build.
- Test two or more physical shop PCs on a private LAN with concurrent sales, returns, damage, transfers and host restart.
- Verify Windows Firewall is limited to Private networks and that public interfaces are not listening.
- Verify revoked devices, wrong-shop staff, host shutdown, interrupted writes, backup/restore and certificate-fingerprint mismatch on real Windows PCs.
- Owner must confirm the host's encrypted data, recovery code and a separate encrypted backup before using the host as the live source of truth.

Do not describe multi-PC operation as production-ready until these gates and physical Windows acceptance are complete.
