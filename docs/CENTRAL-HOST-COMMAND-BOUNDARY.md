# Central Host Command Boundary

**Status:** Implementation prerequisite; this document does not enable a network listener.

## Current boundary

The desktop app already has a transport-neutral command dispatcher in `electron/host/command-dispatcher.cjs`. Electron IPC is currently one adapter over that dispatcher. Business services are constructed in `electron/main.cjs`, and command handlers are registered there.

The dispatcher is intentionally generic: it accepts any registered command and forwards arguments to its handler. It is not, by itself, a safe network API. A future LAN adapter must not expose every registered command or accept arbitrary command names from a client.

## Separate commands by trust boundary

### Candidate LAN business commands

These commands may be considered for the explicit LAN allowlist after request schemas, device authentication, staff authorization, shop scoping, request-size limits, rate limits and audit behavior are implemented and tested:

- Authentication: `auth:login`, `auth:logout`, `auth:change-password`
- Shop-scoped inventory and commerce: product/category reads and writes, stock and batch reads, purchases, sales, returns, damage, replacement, transfer requests/approval/dispatch/receipt, inventory overview, sales history/details, purchase history/details, supplier ledger, notifications, and dashboard summary.
- Owner administration: location and staff management, paired-device listing/revocation, and owner-only global reports. Each operation must retain its existing owner check and be revalidated by the host.
- Device bootstrap: a dedicated pairing-code redemption operation and device-authentication operation. These are not yet exposed through the current Electron preload bridge and must not be treated as implemented LAN endpoints.

This is a candidate list, not authorization to publish the current IPC surface as an HTTP API. Each command must be reviewed individually before inclusion.

### Host-local / desktop-only commands

Do not expose these through the shop-client LAN API:

- File-picker based import and backup selection: `import:preview-external`, `import:validate-json`, `database:backup`, `database:restore`, and `database:configure-backups`.
- Legacy migration and local-file import workflows until they have a dedicated host-admin interface and explicit host-side safeguards.
- App status details that reveal host setup or filesystem state beyond a minimal health response.
- Any future command that accepts a local filesystem path, opens a native dialog, restarts the host process, or accesses host-only files.

These operations remain available only through a trusted local owner session on the host desktop.

## Required adapter contract

1. Keep business services and command handlers transport-neutral. Do not make business services depend on Electron events, renderer objects, HTTP requests, or sockets.
2. Keep Electron IPC and LAN transport as separate adapters. The IPC adapter must continue to verify the trusted app frame.
3. The LAN adapter must use a fixed, reviewed allowlist. Never dispatch a client-supplied arbitrary command name.
4. Validate a versioned request envelope and per-command input schema before dispatch. Reject unknown fields where practical, oversized bodies, malformed identifiers, and invalid types.
5. Authenticate the paired device before dispatch. Bind the authenticated device ID and assigned shop to a server-created request context; never trust a client-supplied device ID or shop ID as proof of identity.
6. Authenticate the staff session independently. Re-check role and shop scope inside the business service for every request; device pairing does not grant staff privileges.
7. Apply replay/idempotency protection to writes, with transaction-level enforcement and audit records. Retries must not create duplicate sales, purchases, transfers or payments.
8. Return sanitized errors. Never expose stack traces, SQL, filesystem paths, secrets, session tokens, database keys or internal exception details to clients.
9. Do not offer a local database fallback on shop clients. If the host is unavailable, clearly report disconnected status and pause stock-changing operations.
10. Keep the database and encryption key exclusively on the host. The client must never receive a database path, raw SQLite file, SQL capability or encryption key.

## Test gates before enabling LAN transport

- A client cannot invoke a command outside the explicit allowlist, even if that command is registered for Electron IPC.
- A client cannot call host-local import, backup, restore or migration commands.
- An unpaired or revoked device is rejected before command dispatch.
- A paired device cannot change its assigned shop by editing request fields.
- Staff cannot elevate to owner or read another shop's data by changing IDs or filters.
- Duplicate/replayed writes are safely rejected or return the original idempotent result.
- Malformed, oversized and unsupported-version requests fail closed.
- Error responses contain no secrets, stack traces or host filesystem details.
- Host shutdown/network loss does not create or silently switch to a separate client database.
- Windows integration tests cover TLS certificate pinning, LAN binding, firewall guidance, simultaneous shop writes, restart and backup recovery.

## Current implementation gaps

- No LAN server or client transport adapter is enabled.
- Pairing-code redemption exists in the service but has no Electron IPC/preload endpoint or client credential-protection workflow.
- Current command handlers are registered in `electron/main.cjs`; a reusable service/command-registration module has not yet been extracted.
- The current app opens a local SQLite database on each installation. It is not yet a shared multi-shop ledger.
- Production database encryption is integrated in the Windows desktop startup path. Existing plaintext databases are migrated into a separately verified encrypted database; the original is retained until owner verification and explicit deletion. This does not enable LAN transport.

Do not claim multi-PC pairing or shared-shop operation until the test gates above pass.

## Implementation progress (desktop-foundation)

The following security building blocks now exist, but they are not yet a working network service:

- `electron/host/lan-command-policy.cjs`: fixed shop-client command allowlist, versioned envelope validation, strict top-level fields and 256 KB request cap.
- `createLanCommandAdapter`: requires host-side paired-device authentication and a separate authorization callback before dispatch. It does not accept a caller-supplied device/shop context.
- `electron/host/shop-client-authorizer.cjs`: allows shop-client sign-in only for staff assigned to the paired shop; checks the active staff session and shop assignment for subsequent commands; normalizes logout input; revokes an owner/wrong-shop login session.
- `electron/security/device-credential-store.cjs`: stores a paired-device credential using Electron asynchronous safeStorage and atomic file replacement. It fails closed when secure storage is unavailable.
- Tests cover allowlist bypass, malformed/oversized envelopes, pairing/revocation, shop assignment, owner-login rejection and credential persistence. The Windows safeStorage smoke test now also exercises paired-device credential protection.

Still not integrated / not enabled:

- The LAN adapter is not registered to a network listener. There is no TLS server, certificate pinning, firewall setup or shop-client transport.
- Owner Settings now has a pairing-code generator, paired-device list and revoke controls. Pairing redemption and credential storage are not yet connected to a shop-client startup flow.
- The existing desktop IPC handlers still live in `electron/main.cjs`; the LAN allowlist/adapter is not yet connected to those production handlers.
- The new credential store is a reusable security module, not yet called by the installed app.
- The production encrypted SQLite database, DPAPI safeStorage key custody, separate owner recovery-code workflow, encrypted backup/restore, migration receipt and plaintext-retention safeguards are integrated. Windows CI verifies the encrypted SQLite native module under Electron and Windows DPAPI. The shop-client LAN transport remains disabled.
