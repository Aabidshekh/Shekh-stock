> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative Windows package/test baseline is schema v38, package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62` is included. The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

# Shekh Stock Central Host Security Architecture

**Status:** Design proposal; no network server has been enabled.  
**Purpose:** Define the security boundary needed before the three shops share one central stock database.

## Why this design is needed

The current desktop branch opens a SQLite file in the local Windows user's application-data directory. Installing this build independently on multiple shop PCs would create separate databases, not one shared stock ledger. A shared SQLite file placed on an SMB/network folder is not the recommended solution: it exposes the database file to every client and makes file-locking, crash recovery, and access control harder to enforce.

## Proposed topology

- One owner-controlled Windows PC acts as the central offline host and owns the single encrypted SQLite database.
- The host runs a small local-network service. Shop PCs run the Shekh Stock desktop client and send authenticated business operations to that service.
- Shop clients never open the host's SQLite file directly and never receive the database encryption key.
- The service listens only on the selected private LAN interface. It does not bind to public interfaces and does not require cloud hosting.
- Windows Firewall permits the service port only from the trusted shop LAN/subnet. Router port-forwarding and public remote access remain disabled.

## Authentication and authorization

1. Each shop PC is paired by the owner and receives a unique device credential. Credentials can be revoked without resetting every shop.
2. Staff sign in with their own app account. Owner and staff roles are enforced by the host service, not only by the renderer.
3. Every request is scoped to the assigned shop and permitted operations. Staff cannot change shop IDs in requests to access other shops or godown stock.
4. Owner-only actions (staff management, shop/godown setup, backup, restore, imports, global inventory and cost visibility) are checked again on the host.
5. Rate limiting, session expiry, revocation, and security-event audit logging are performed centrally.
6. Passwords, session tokens, device credentials, and database keys are never written to logs.

## Transport and network boundary

- Use TLS for client-to-host traffic even on a private LAN. A private certificate authority or pinned host certificate can support an offline installation.
- Prefer per-device authentication in addition to staff login, so a copied app folder does not automatically become a trusted shop terminal.
- Bind to the host's chosen LAN address only. Reject requests from untrusted interfaces and validate the Host/Origin/connection context as appropriate for the chosen protocol.
- Windows Firewall rules should allow only the shop subnet. Do not create router port-forwarding rules.
- The service must not expose a general file browser, SQL console, arbitrary filesystem path, shell command, or generic IPC endpoint.

## Database and key custody

- The central host alone opens the encrypted SQLite database.
- The raw database key is loaded only by the host process and is never sent to clients.
- Windows DPAPI/safeStorage protects the host's local key file from other Windows accounts. The host Windows account and its app-data directory must be restricted to the owner/service.
- A separate owner-controlled recovery mechanism is required before production encryption. It must allow restoration to a replacement host without placing the recovery secret beside the backup.
- Backups are created by a tested encryption-aware provider and verified using the correct key. A plaintext temporary backup is not acceptable.

## Offline and failure behavior

- If the host PC is off or the LAN is unavailable, clients must show a clear disconnected state and must not silently create separate databases that look like the central ledger.
- If offline shop-side transaction queues are later required, each queued operation needs a unique idempotency key, device identity, timestamp, shop scope, and conflict/reconciliation rules. This is a separate feature and must not be simulated by silently writing to an independent SQLite database.
- Host shutdown must close the database cleanly, checkpoint WAL safely, and preserve recoverable backups.

## Operational controls

- Use a dedicated non-administrator Windows account for normal host operation where practical.
- Restrict interactive access to the host, keep Windows patched, enable BitLocker/Device Encryption, and protect external backup drives.
- Keep at least one verified backup disconnected from the host after backup completes.
- Provide owner-visible host status, last successful backup, free disk space, connected devices, and recent security events.
- Test host failure, power loss, network interruption, device revocation, backup restore to replacement hardware, and database/key recovery.

## Implementation sequence

This architecture is a prerequisite for the three-shop shared-ledger deployment. Do not install separate independent SQLite databases at each shop and treat them as one business.

1. **Extract a host-side command boundary.** Reuse the existing inventory, commerce, auth and reporting services behind a single typed command dispatcher. Keep the Electron IPC boundary and host API as separate adapters over the same business services.
2. **Build host identity and pairing.** The owner explicitly pairs each shop PC. Generate unique device credentials, store only a verifier on the host, protect client credentials with Windows DPAPI/safeStorage, and support immediate device revocation.
3. **Build the private LAN transport.** Use TLS with a pinned host certificate or an offline private CA. Bind only to the selected LAN interface; add a Windows Firewall rule restricted to the trusted shop subnet. No public listener, router port-forwarding or cloud relay.
4. **Build the client transport adapter.** Shop clients call the host API through the preload bridge. They never open the host SQLite file, receive the database key, or fall back silently to a separate local business database.
5. **Enforce central authorization and replay protection.** The host revalidates staff role, assigned shop, device identity, request size, idempotency key and business constraints for every command. All writes are transactional and audited centrally.
6. **Migrate one existing local database safely.** Take and verify a backup, import into the host DB with count/value/IMEI reconciliation, and keep the original unchanged until owner acceptance.
7. **Run multi-shop failure tests.** Exercise simultaneous sales/transfers, duplicate retries, host restart, network loss, revoked devices, power interruption, backup restore and recovery to replacement hardware before production rollout.

## Offline-write policy — owner decision required

The safe default for the first shared-ledger release is: when a shop client cannot reach the host, show a clear disconnected state and pause new stock-changing operations. The host PC can continue to use its own local database while it is running offline. Do not silently write to independent client databases, because two disconnected shops could sell the same last unit or create conflicting stock transfers.

If shop clients must continue selling while the host is off, that requires a separate offline transaction queue with reserved stock snapshots, device sequence numbers, idempotency keys, conflict handling and a visible pending-sync state. It must be designed and tested as its own feature; it is not equivalent to ordinary offline browser storage.

## Go/no-go gate

Do not deploy shared multi-shop operation until the host service enforces authentication and shop-level authorization on every write, clients cannot directly access the DB file, the LAN boundary is tested, and host backup/restore plus key recovery have passed Windows integration tests.
