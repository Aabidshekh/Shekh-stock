# Offline Licence Integration Readiness

**Review date:** 21 December 2026  
**Branch:** `desktop-foundation`  
**Status:** Design/integration review complete; production activation is not implemented.

## Verified current state

- `electron/security/licence-verifier.cjs` is a standalone Ed25519 verifier. It validates the trusted public-key type, envelope size/shape, duplicate JSON keys, signature encoding/signature, product/schema, claim types, issue/expiry timestamps, optional host binding, seat bounds and unique feature identifiers.
- `tests/licence-verifier.test.cjs` covers positive and negative verifier cases, including duplicate nested keys, exact expiry, private-key PEM rejection and invalid clocks.
- `tests/licence-fixture-roundtrip.test.cjs` creates an ephemeral Ed25519 keypair, writes only a signed licence and public key to a temporary directory, imports/verifies them, asserts that no private key was persisted, and removes the directory.
- Latest Windows CI #1789 / run `50786160245` passed on Windows package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`: 410/410 application tests, signed offline fixture 1/1, encrypted-storage suite 29/29, dependency audit 0 known vulnerabilities, and all 22 Windows workflow steps including installer/upgrade/reinstall/uninstall, Owner recovery, native SQLite and Windows DPAPI safeStorage. CI validates the fixture/prototype, not production activation.
- The Ed25519 verifier is still **not wired into** `electron/main.cjs`, `electron/preload.cjs`, startup or LAN pairing. Separately, the request-only installation identity store and Owner-gated activation-request export are integrated in the central-host main process, trusted IPC/preload and Owner Settings UI. This request flow creates a DPAPI/safeStorage-protected local identity and exports an opaque host binding only into the Owner-selected request file; it does not import or verify a production activation.

## Current integration boundary — rechecked 21 December 2026

- Current database schema is v38. This licence checkpoint does not alter the schema or production activation state.
- Production public key is not provisioned; production activation import/status/startup verification, rehost recovery, seat enforcement and feature enforcement remain NOT IMPLEMENTED / OWNER-BLOCKED.
- The Owner-approved public Windows test artifact from CI #1789 is unsigned and is not a production release. Repository visibility remains Public.


### Local application startup and Owner UI

The Electron main/preload files expose only the Owner-only activation-request export API. Production activation import/status/startup verification is not integrated. Any future licence file selection/import must remain host-local and Owner-only. A shop client must never be able to import, replace, inspect, or reset the host's commercial licence through LAN commands.

### Central host and shop-client pairing

- `electron/security/device-pairing.cjs` owns `redeemPairingCode()`.
- Pairing-code consumption and insertion into `paired_devices` already occur inside one database transaction.
- `electron/host/lan-https-server.cjs` delegates its pairing endpoint to the pairing redemption callback.
- The licence seat check, once policy is approved, must run **inside the same transaction and immediately before device insertion**. Count only non-revoked paired devices according to the owner-approved seat definition. Do not perform a count outside the transaction: concurrent pairings could overrun the limit.
- Revoked devices must not consume an active seat. A failed seat check must roll back pairing-code consumption so a legitimate Owner can retry after resolving the seat issue.
- Existing paired shops must not be silently deleted or disconnected when a new pairing is rejected.

### Data safety

A licence mismatch, corruption, expiry, clock issue, or host replacement must never destroy or encrypt-over the only business database copy. Owner backup, restore and export/recovery paths must remain available. Licensing must remain separate from staff authentication, device pairing and database encryption.

## Implementation sequence

1. **Completed:** standalone verifier and test-only Ed25519 key coverage.
2. **Completed:** signed-file round-trip fixture and Windows CI step (#1672 PASS).
3. **Before production integration:** Owner confirms commercial policy (see below); define exact edition and feature identifiers and decide how the host PC is counted.
4. **Pending / blocked:** add a host-local activation service that accepts a bounded signed file, verifies it with the production public key and exposes only minimal status to Owner UI. No private signing key may enter the application or repository.
5. **Partially complete:** the request-only DPAPI/safeStorage-protected installation identity, bounded atomic request export and opaque host binding exist and are integrated. The separate signed activation record/import path still needs production key provisioning and rehost recovery design.
6. **Pending / blocked:** add Owner-only activation import/status/rehost UI through trusted Electron IPC. The current Settings UI only exports an activation request. Never expose licence import or raw activation state through shop-client LAN commands.
7. Add a host-side entitlement provider. Until a valid production licence is installed, do not enable commercial seat/feature enforcement by default in existing deployments.
8. Once policy is approved, add the seat check inside the pairing transaction described above. Preserve existing devices; reject only the new pairing when the active seat limit is reached.
9. Add recovery-safe behavior for expired/mismatched/corrupt licences. Keep Owner data export, backup and restore available in every state.
10. Add tests for concurrent pairing seat races, revoked-seat reuse, failed-pairing rollback, invalid/tampered activation files, storage corruption, clock rollback/grace policy, rehost recovery and Owner-only access. Run the complete Windows CI and physical replacement-PC acceptance.
11. Generate the production Ed25519 private key offline under owner-controlled custody. Never upload it to GitHub, CI secrets, the installer, or this repository.

## Owner decisions required

These are genuine product/commercial decisions; implementation must not guess them:

- **Confirmed:** offer both Lifetime and Subscription at separate prices; the customer chooses.
- **Confirmed direction:** signed entitlements may differ. Lifetime keeps a useful perpetual core stock workflow; Subscription may add premium modules/services, higher limits, advanced reporting, ongoing updates and priority support. Exact matrix/prices remain open.
- How many shop-client PCs are included, and does the host PC count as a seat?
- How many replacement-PC/reactivation events are allowed, and who approves them?
- What offline grace period, renewal behavior and clock-rollback response apply to Subscription?
- Which future modules (Repairing Workspace, Android companion, iPhone support, multi-business) are included in each plan?
- Which exact edition names and stable feature identifiers should be issued?

## Acceptance tests before enforcement

- Valid licence import is Owner-only and remains offline.
- Wrong signer, wrong product/schema, duplicate JSON keys, altered payload, invalid host, expired licence and malformed file are rejected without changing the current valid activation.
- Storage corruption produces a recoverable Owner warning and never touches business data.
- Host identity survives ordinary restart/reinstall; replacement-PC recovery follows the Owner-approved process.
- Two concurrent pairing requests cannot exceed the seat limit.
- Revoked seats become reusable; rejected pairings do not consume the one-time pairing code.
- Existing paired devices continue working when a new pairing is denied.
- Invalid/expired licence never blocks Owner backup, restore or data export.
- No licence secret, signing key, activation token or raw host identity appears in logs or shop-client responses.

## Release status

- Verifier prototype: **DONE + CI**.
- Signed fixture and Windows workflow: **DONE + CI #1672**.
- Request-only host identity and Owner activation-request export: **IMPLEMENTED + CI** (central-host main process, trusted IPC/preload and Settings UI).
- Production activation import/status/startup verification, production public key, rehost process, seat enforcement and feature enforcement: **NOT IMPLEMENTED / OWNER-BLOCKED**.
- Physical W01–W12 acceptance, trusted Authenticode signing, repository privacy decision and Owner commercial-policy/key-custody decisions remain separate release gates. Public test artifact upload was explicitly approved; no commercial installer distribution is approved.


## Additional verifier hardening — sparse array canonicalization (19 December 2026)

- Code review found that the exported canonicalizer could silently treat sparse JavaScript arrays as empty slots. Parsed JSON licence files cannot contain sparse arrays, but the signing/canonicalization helper is also used with in-memory claim objects; accepting sparse/custom-property arrays creates an avoidable representation ambiguity.
- Hardened `canonicalize()` to reject arrays unless every index is present and the array has no extra enumerable properties. No licence format or production activation behavior changed.
- Production code commit: `744c9d2d2c8a71b9f4e707e767941a3b5b6d4180`; regression tests commit: `c4862201ab459f33be8d9347ee4551612e3136a2`.
- Windows CI #1673 / run `50382454462` targets the production hardening; #1674 / run `50382474290` targets the regression tests. Both were in progress at the latest poll; require exact-run full Windows success before marking DONE + CI.


## Host-local storage implementation checkpoint — 19 December 2026

- Added isolated module `electron/security/licence-activation-store.cjs` (initial implementation commit `be09d684b717d82efce61bb7e4a7ec162c0e884b`, subsequent hardening commits `89d8055ebd4bbc64ef8de2d4c8b03acd570e7234` and `0e5c40ef536f276a47de511741f51af7c101868b`).
- Added focused tests in `tests/licence-activation-store.test.cjs`; final clean test-file rewrite commit `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- The module provides DPAPI/safeStorage-protected random installation identity, domain-separated HMAC host binding, bounded signed-envelope storage, re-verification on read, safe status allowlist, corruption/missing-identity handling, duplicate JSON-key rejection, and rollback to the previous activation if persisted read-back verification fails.
- The module is **not wired into Electron main/preload or UI**. No trusted production public key exists yet; no production signing key was generated. No database migration, LAN command, feature enforcement or seat enforcement was added.
- Intermediate CI runs #1676–#1682 failed because interim test-file commits had two assertion mistakes and literal escaped newline characters. Those test fixtures were corrected and rewritten as a clean 10-test suite in commit `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- Latest exact CI #1683 / run `50384424883` targets that clean test commit. At the latest poll, dependency audit had passed and automated tests were still running. Do not mark the module DONE + CI until #1683 and all applicable Windows gates complete successfully.
- Prior verifier hardening CI #1673 / run `50382454462` and #1674 / run `50382474290` both completed successfully.


## Verified host-local activation store — 19 December 2026

- Final clean test suite commit: `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- Windows CI #1683 / run `50384424883`, job `155445578926`: **success**. All applicable steps completed successfully: dependency advisory review, automated tests, signed offline fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Installer upload was **skipped** by the public-repository gate; no installer was published by this run.
- The isolated `electron/security/licence-activation-store.cjs` module and its 10 focused regression tests are now **DONE + CI** for automated/Windows CI verification. This does not constitute physical shop-PC acceptance.
- The module remains deliberately unwired to Electron main/preload/UI. No production public/private key, activation enforcement, seat enforcement, feature gating, database migration or LAN exposure was added. Owner commercial policy is still required before production activation integration.
- Previous interim test commits #1676–#1682 had test-file errors and were superseded by the clean test rewrite above; #1683 is the successful exact verification.
- Physical W01–W12 acceptance, installer signing, repository privacy/release preparation and old artifact cleanup remain pending.



## Offline activation request capability — 19 December 2026

- Added createActivationRequest() to the isolated host-local store. It creates/reuses the DPAPI-protected installation identity and returns a bounded data object containing request version, product ID, licence schema version, random request ID, timestamp, and opaque host binding.
- The host binding is intended only for a future Owner-mediated offline request file. Do not expose it through renderer IPC, logs, LAN/client responses, or ordinary status payloads.
- Added regression tests for stable host binding across repeated requests, unique request IDs, the exact allowlisted request shape, absence of secret fields, and invalid-clock rejection without creating an identity.
- No UI, IPC, save dialog, issuer service, production public key, production signing key, activation enforcement, seat enforcement, feature gating, or database changes were added. The main-process Owner flow remains a separate integration task.



## Shop-client licensing isolation review — 19 December 2026

- Static review of the current main-process trusted-frame IPC registration, shop-client authorizer, LAN command allowlist, and pairing adapter found the licence store is not exposed to the LAN/client command surface.
- The shop-client command policy remains an explicit allowlist; licensing status, activation request/import/reset, and rehost command names are now covered by a regression test that asserts they remain denied and that no licence-prefixed command enters the allowlist.
- Existing client authorization continues to require a paired-device context and a staff session assigned to that paired shop; owner login on a shop client is rejected and the issued owner token is revoked. Location-scoped reads are bound by the authorizer or service-level role checks.
- This was a focused static review, not a complete penetration test or physical two-PC acceptance. No confirmed defect was found in the reviewed boundary.



## Verification status for activation-request and LAN-isolation batch — 19 December 2026

- Code commit: 5862173a0c736418fd7fae313d891631025eba61.
- Activation-request tests commit: 269f838d5261ba4a2eb09931fad548815728543b; Windows CI #1685 / run 50461172140 is running. At latest poll, dependency audit passed and automated tests were in progress.
- LAN-isolation regression test commit: 4df54c13165989dfd2cc90a08542c47ee32cb59b; Windows CI #1686 / run 50461261452 is running. At latest poll, Node setup was in progress.
- Neither batch is DONE + CI until the exact #1686 run completes all applicable Windows checks. #1686 includes the request implementation and both new test additions.


## Confirmed commercial direction — 19 December 2026

- Owner selected a dual offer: Lifetime and Subscription, with separate prices and customer choice.
- The signed licence schema already supports nullable expiry and a signed feature list. Design mapping: Lifetime = `expiresAtMs: null`; Subscription = finite `expiresAtMs`. This is a policy mapping only; no issuance/enforcement is enabled.
- Feature differences will be represented by signed feature entitlements, not hard-coded renderer-only checks. Lifetime must retain the core inventory workflow. Subscription can include premium modules/services, higher limits, advanced reports, ongoing updates and priority support, subject to the final approved matrix.
- Non-negotiable: licence expiry/cancellation must not lock or delete business data or block Owner backup, restore and export. Exact grace, seats, rehost, feature IDs and prices remain undecided.

## Integration audit checkpoint — 19 December 2026

Desktop integration review confirms that the activation store and request builder are still isolated from Electron startup/IPC. Existing main-process controls provide trusted-frame validation and `auth.requireOwner(token)`; shop-client commands are separately restricted by `LAN_CLIENT_COMMANDS`. The licence verifier deliberately requires an Ed25519 public key, but no production public-key configuration/custody has been approved or wired into startup. Do not use a fixture key or generate a production key as a shortcut.

**Status:** Owner-only activation request export IPC/UI remains pending. First split request/host-identity creation from verifier-dependent activation import/verification, then add main-process-only Save-dialog export with Owner-session checks, bounded atomic file output, renderer payload minimization, and LAN-denial regression tests. Existing standalone request/store tests do not constitute desktop integration.
## Windows CI completion — 19 December 2026

CI #1685 (run `50461172140`, tested commit `269f838d5261ba4a2eb09931fad548815728543b`) and CI #1686 (run `50461261452`, tested commit `4df54c13165989dfd2cc90a08542c47ee32cb59b`) both completed successfully. The latest run includes the activation-request shape/clock tests and LAN licence-command denial regression. Windows installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, encrypted database/WAL/backup checks and automated tests passed. Installer upload was skipped because the repository is public; no release artifact was published.

This CI success does not remove the production-key configuration blocker or mean activation export is integrated into Electron.
## Request-store decoupling checkpoint — 19 December 2026

- Code commit `aa33e4fbe98c486b442d520be13e7e723141b206`: `createLicenceActivationRequestStore()` now exposes only `createActivationRequest()` and can initialize/read the DPAPI-protected installation identity without a verifier, production public key, or activation-file path.
- The existing `createLicenceActivationStore()` remains backward-compatible for verifier-enabled status/import behavior; verifier-dependent methods are only exposed when a verifier and activation path are configured.
- Test commit `e7d7288c7ad26bdc19b4de5dd533cb391846437a`: added tests for verifier-independent request generation and refusal to overwrite a corrupt existing identity.
- CI #1688, run `50462298729`, was triggered on test commit `e7d7288c7ad26bdc19b4de5dd533cb391846437a`; it was in progress at this record. Do not mark this change CI-verified until the run completes successfully.
- This is still a standalone security-store capability. No Electron IPC, preload, UI, production key, licence enforcement, DB change, or LAN command was added.
## Owner export service checkpoint — 19 December 2026

- `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425`: added an isolated Owner-gated activation request export service. It authorizes via `auth.requireOwner`, opens a native Save dialog, validates an exact allowlist of request fields, writes a new JSON file using a same-folder temporary file + exclusive hard-link creation, verifies read-back, and never returns the host binding in its result.
- The exporter refuses to overwrite any existing destination and refuses symlink/non-regular destinations or folders. Save cancellation happens before request generation, so it does not create an installation identity.
- `3c71787ada1543b2a1cc9687dd6760d68996ae93`: added focused export-service tests for Owner denial, cancel, successful bounded output, no host-binding return, no overwrite, malformed request rejection, and extension validation.
- `e84255dcfa3114d73a95fe380fcc81aa1458ee14` and `3457159fb683e3b34bb4f4818951b06931fd9439`: added supported date-range validation and a regression test.
- CI #1692 / run `50462437609` targets test commit `3457159fb683e3b34bb4f4818951b06931fd9439`; it was in progress when this record was written. CI #1688 / run `50462298729` also remained in progress on the earlier request-store test commit. Poll final states before marking verified.
- The export service is still not registered in Electron IPC/preload/UI. No production public key, activation enforcement, database change, or LAN exposure has been added.
## Electron integration checkpoint — 19 December 2026

**Completed implementation commits (all on `desktop-foundation`):**
- `aa33e4fbe98c486b442d520be13e7e723141b206` — verifier-independent request-only store.
- `e7d7288c7ad26bdc19b4de5dd533cb391846437a` — request-only store tests.
- `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425` — Owner-gated export service.
- `3c71787ada1543b2a1cc9687dd6760d68996ae93` — export service tests.
- `e84255dcfa3114d73a95fe380fcc81aa1458ee14` and `3457159fb683e3b34bb4f4818951b06931fd9439` — timestamp range validation and test.
- `fd4f296dc1d1d1181c4ab73f4f029e5480a675ed` and `163178b3e3b874216d8528afc3c8c028fe83be76` — destination preflight before identity creation and regression test.
- `43cd3a178c639c3d316f9c9347e040e96711939a` — host-only trusted IPC handler.
- `7afb08d79dd88b4df2fe1e4a1e2dcdcf4ff4e04c` — narrow preload method.
- `9f54421776e5d81325550ed2e77e290cc28da938` — IPC-surface test count update.
- `d47018897354cf11d7d4ce50c0148d65397fdf2d` — explicit LAN denial regression.

**Integration contract now in source:** request store is created only in the central host process after Owner auth/database startup; Save dialog and strict request validation are in the export service; IPC uses the trusted-frame wrapper; shop-client mode rejects the channel because it is not in the LAN allowlist; preload returns only cancel/filePath result, never the host binding. No renderer UI has been added yet.

**CI history:** overlapping push workflows #1687–#1698 were triggered by the individual code/test commits. Latest run #1698 (`50462579489`) targets the combined integration/test commit `163178b3e3b874216d8528afc3c8c028fe83be76`; it was still in progress at this checkpoint. Runs #1688 (`50462298729`) and #1689–#1697 also remained in progress when last polled. Do not label this integration CI-verified until #1698 finishes successfully. To avoid repeated builds, batch future code/test changes into one commit before waiting for CI.

**Current branch HEAD when recorded:** `163178b3e3b874216d8528afc3c8c028fe83be76`. **main:** `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
## Test correction and latest verification — 19 December 2026

- CI #1690 / run `50462396459` failed at `npm test` with one test-only error: `tests/licence-request-export.test.cjs` referenced fixture variable `f` inside the options passed to initialize `f` (temporal-dead-zone ReferenceError). The other 381 of 382 tests passed. No production-code failure was reported by that run.
- Fixed the test by creating the fixture first, then constructing the service using its output directory: commit `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`.
- CI #1699 / run `50462710448` targets the corrected latest commit and was queued/in progress when last checked. CI #1698 / run `50462579489` tests the prior combined integration commit and is expected to contain the same pre-fix test issue; do not count it as final verification.
- Latest branch HEAD: `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Next handoff: poll CI #1699; if tests pass, allow all Windows installer/DPAPI/SQLite gates to finish. Then add an Owner Settings UI entry for the already-wired preload method only after CI is green. Do not add production licence verification/enforcement or seat limits.

## Owner activation-request UI checkpoint — 19 December 2026

- CI #1699 / run `50462710448`, attempt 2: dependency advisory review, automated test suite, signed offline licence fixture, and isolated encryption dependency installation completed successfully. Encrypted SQLite/WAL/wrong-key/backup gate was still running at the time this UI batch was prepared; installer, upgrade, Owner recovery, Electron native SQLite, and Windows DPAPI gates remain pending. Do not mark the full Windows validation green until every applicable gate completes.
- Attempt 1 had a Windows native process crash in the test step (exit `3221225477`); attempt 2 completed the automated test step successfully. Treat the first attempt as an intermittent native test-process crash, not as a proven code defect or a resolved root-cause analysis.
- Added an Owner-only Settings control to export the offline activation request using the already reviewed preload API. The UI reports only cancellation or the confirmed saved file path; it never reads or displays the opaque host binding. Export remains host-only and the channel remains excluded from LAN forwarding.
- Added static UI regression coverage to the existing pairing/security UI test file. Existing IPC count remains unchanged because the preload channel was already registered in the earlier integration batch.
- No production signing key, activation enforcement, subscription expiry enforcement, seat enforcement, database schema/data, Dashboard layout, or `main` branch changes.
- Commercial decisions still open: Lifetime major-upgrade entitlement, exact tier feature matrix/prices, shop/device seat rules, rehost allowance, offline subscription grace/clock rollback, and production signing-key custody.
- Next: verify this batch in CI, finish all Windows installer/SQLite/DPAPI/recovery gates, then refresh all three project records with the resulting commit and exact CI status.


## Verified checkpoint — Owner offline activation request UI and Windows CI #1701 (19 December 2026)

- Owner-only Database Security panel now exposes **Export Activation Request** through the trusted preload API. Renderer handles only cancel/saved-path outcomes; it never reads or displays the opaque host binding.
- The request export remains central-host-only, Owner-authenticated, bounded, and excluded from the shop-client LAN command allowlist. Save cancellation and invalid destinations do not create an installation identity.
- UI regression test initially had an assertion mismatch: it expected a positive filePath type-check while production code correctly uses a fail-closed negative guard. Only the test assertion was corrected in `db472b9a39d7edfe025dbee35896a088b06a0336`; no production behavior was changed by that correction.
- Windows workflow **#1701 / run `50464043997`**, exact head `db472b9a39d7edfe025dbee35896a088b06a0336`: **SUCCESS**. Automated tests, signed offline fixture, isolated encryption dependency, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage all passed.
- Installer upload was skipped by the public-repository safeguard. CI built and smoke-tested the installer; no installer was published.
- Browser smoke workflow #400 / run `50463655380` on the preceding UI commit `526394597d5ac3634e47ad2d7797666e81ebfd56` also passed, including the Chromium page checks. The subsequent commit only corrected a static test assertion.
- Current verified branch: `desktop-foundation` at `db472b9a39d7edfe025dbee35896a088b06a0336`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- No production signing key, production activation/seat/feature enforcement, subscription expiry enforcement, database schema/data change, or Dashboard redesign was introduced. Lifetime/Subscription matrix and pricing, seats, rehost, grace/clock policy, Lifetime upgrade policy, and signing-key custody remain open Owner decisions.
- Next: continue policy-neutral security/acceptance work and complete the remaining physical multi-PC/recovery and release-readiness checks. Do not enable production enforcement or generate the production signing key until policy and key custody are approved.


## Physical LAN acceptance protocol W01–W12 — 19 December 2026

**Purpose:** run this checklist on two real Windows PCs on the same trusted private LAN before calling multi-PC deployment accepted. Automated CI is not a substitute for these physical checks. Use a disposable/test database and test staff accounts; never test destructive restore steps against the only live business database.

**Record before testing:** app commit/build; Windows versions on Host and Shop PC; host/shop labels; router/Wi-Fi or Ethernet; host LAN IP; test database backup identifier; operator; date. Record pass/fail, evidence, and any defect for each case. Do not record passwords, pairing codes, device credentials, activation requests, or private keys in screenshots/logs.

| ID | Physical test | Pass condition |
|---|---|---|
| W01 | Fresh host install and first Owner setup | Host opens locally, Owner can sign in, database initializes, and recovery/backup options are available. |
| W02 | Host LAN binding and Windows Firewall | Host listens only on its selected private IPv4 interface; no public/wildcard binding; only the intended private-LAN client can reach the service. |
| W03 | TLS identity persistence | Record the host certificate fingerprint, restart the host app/PC, and confirm the fingerprint remains stable; a changed/untrusted fingerprint is rejected. |
| W04 | Owner creates a pairing code | Only Owner can create it; it is for an active shop, expires within the configured 10-minute window, and is not stored as plaintext in the host database. |
| W05 | First shop-PC pairing | Client pairs over the pinned host fingerprint, receives its device identity, and appears in Owner device management with the correct shop and label. |
| W06 | Invalid, expired, and duplicate pairing | Wrong/expired code and second use of a consumed code fail; no extra paired-device row is created. |
| W07 | Staff role and shop assignment | Staff assigned to the paired shop can sign in; Owner login and staff from another shop are rejected on that client. |
| W08 | Cross-shop/location tampering | Attempt to alter shop/location filters from the client; host enforces the paired shop for scoped inventory, batch, sales-history and dashboard reads. No other shop's stock or records are returned. |
| W09 | Duplicate/replayed command | Submit the same request twice (including a sale test); the second attempt is rejected and no duplicate business transaction is created. |
| W10 | Owner revokes a paired device | Revoked client can no longer authenticate or dispatch commands; other paired devices remain usable. |
| W11 | Network loss and host restart | Disconnect/reconnect the LAN and restart the host; client recovers after the host is available, and committed test data remains intact with no duplicate writes. |
| W12 | Backup and isolated restore | Create a fresh backup, restore only into an isolated test location/database, verify record counts and sample stock/sales, and confirm Owner can still export/backup. Never overwrite the live database during this test. |

**Current evidence boundary:** the repository already has automated pairing, TLS pinning, one-time redemption, replay protection, per-IP rate-limit, shop-role/location authorization, and device revocation coverage, including tests/lan-client-end-to-end.test.cjs and tests/lan-https-transport.test.cjs. W01–W12 above remain **NOT RUN physically** until two actual Windows PCs and a real private LAN are tested. CI success must not be reported as physical acceptance.


## Shop-client data-scope review — 19 December 2026

- Reviewed the current LAN command allowlist and main-process registrations for locations, products, inventory overview, dashboard summary, batch lookup, sales history, transfer details/create/receive, and staff session handling.
- Confirmed the LAN command adapter authenticates the paired device and authorizes the staff session before consuming the replay ID. The authorizer binds location filters for devices, batches, batch-by-barcode, sales history, and dashboard summary to the paired shop; service-level authorization additionally scopes inventory overview, sales, sale details, returns, transfer details, dispatch, and receipt.
- Confirmed staff inventory overview returns only the staff member's assigned shop and omits purchase/selling valuation. Staff product listing omits purchase cost. Staff location listing intentionally exposes active location names/types (not GSTIN or stock valuation) so a shop can request stock from a source location; this behavior is explicitly documented in the commerce service.
- Transfer workflow requires Owner approval for staff requests; dispatch is limited to Owner or the sending shop, and receipt is limited to Owner or the receiving shop. No cross-shop inventory read or confirmed authorization bypass was found in the reviewed paths.
- Automated regression coverage already exists in tests/security-inventory.test.cjs, tests/transfer-workflow.test.cjs, tests/shop-client-authorizer.test.cjs, tests/lan-client-end-to-end.test.cjs, and tests/lan-command-policy.test.cjs.
- This is a focused source/test review, not a penetration test. Physical two-PC acceptance W01–W12 remains NOT RUN. No application source, database, production licence enforcement, or Dashboard UI was changed in this checkpoint.

## 2026-12-19 checkpoint — pairing shop-state race closure

- Reviewed LAN HTTPS request handling, pairing redemption, paired-device credential persistence, replay protection, TLS identity, and rate-limit behavior.
- Closed a narrow pairing race: the assigned shop's active/shop status is now re-checked inside the same database transaction that consumes the one-time pairing code and inserts the paired device. This prevents a shop deactivated between the initial lookup and redemption transaction from receiving a new paired device.
- Added a regression test that deactivates the shop immediately before the redemption transaction begins and verifies that redemption fails, no device is inserted, and the pairing code remains unconsumed.
- Code/test commit: `80599925e35125bdf22089498af8e9de8de8b270` (`fix: recheck shop activation during device pairing`).
- Windows CI run #1702 (`50465383660`) was triggered for this commit and is pending at this checkpoint; do not treat the change as CI-verified until it completes.
- Existing caveats remain: W01–W12 two-PC LAN acceptance has not been physically run; this is a focused source/test audit, not a full penetration test. A command already authorized and in flight may finish around the time its device is revoked; revocation blocks subsequent authentications.

## 2026-12-19 checkpoint — device revocation/authentication race closure

- Further review found a narrow time-of-check/time-of-use gap in paired-device authentication: the credential row was checked for revocation, then a conditional last-seen update ran, but its affected-row count was ignored.
- Authentication now fails closed unless the conditional update confirms exactly one still-unrevoked device row. If revocation wins between the lookup and update, the stale device identity is not returned to LAN authorization.
- Added a regression test injecting revocation between lookup and the conditional update; it verifies authentication rejects.
- Code/test commit: `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb` (`fix: fail closed when device revocation wins authentication race`).
- Windows CI for the preceding pairing shop-state fix (#1702, run `50465383660`) was still running at this checkpoint. The new commit requires its own CI verification; no pass is claimed yet.
- Installer build in run #1702 had completed, but the installer upload step is deliberately disabled for the public repository. No downloadable installer artifact is available from that run. Keep release binaries out of public artifacts; arrange a private delivery route before sharing an installer.
- Physical W01–W12 two-PC LAN acceptance remains NOT RUN.

## 2026-12-19 checkpoint — Windows CI #1702 completed

- Windows workflow run #1702 (`50465383660`), for pairing shop-state race commit `80599925e35125bdf22089498af8e9de8de8b270`, completed successfully.
- Passed: dependency advisory gate, automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup tests, previous-version installer build, Windows installer build, upgrade/reinstall/uninstall smoke, first-run/Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage.
- Installer upload was skipped by the workflow's explicit guard because repository visibility is Public. No installer binary artifact exists from this run; only the package-lock review artifact was uploaded. Do not claim an installer download is available.
- Newer run #1703 is validating device revocation/authentication race commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`; automated tests were still running at this checkpoint.
- Repository metadata currently reports `visibility=public`; this session did not change repository visibility. GitHub metadata alone does not establish who selected Public when the repository was created.
- Safe installer delivery remains open. Do not upload a Windows installer to a public artifact/release location without an explicit security decision. Owner can build locally from source if needed; no claim of binary delivery is made.


## 2026-12-19 checkpoint — restore public Windows installer artifact delivery

- Historical verification: Windows workflow #1578 / run `50309683473` on commit `af6af42544a53bf9ba66a970d4a24437309f4271` successfully uploaded the `Shekh-Stock-Windows-Installer` artifact (artifact ID `17232463753`, 132,624,861 bytes). The repository was Public at the time. This confirms the earlier delivery method was a GitHub Actions artifact, not a private release route.
- The later `if: github.repository_visibility == 'private'` guard was an explicit workflow safeguard, not a GitHub technical limitation. It caused the installer upload step to be skipped on Public runs.
- Restored the previous user-facing delivery behavior: the Windows workflow now uploads the tested installer artifact on both Public and Private repository runs, with 14-day retention. The artifact is publicly downloadable when the repository is Public; this is intentional for the requested test-build delivery and must not be described as private.
- Packaging uses the explicit Electron Builder file allowlist. The installer is a test build of the public application source; it must not contain customer databases, private signing keys, or production secrets. No production licence signing key has been generated or added to the repository.
- This change does not alter repository visibility, production licence enforcement, commercial entitlement policy, database data, Dashboard design, or the `main` branch. It restores installer artifact delivery only; it does not create a signed production release.
- CI #1703 / run `50465969906` has passed automated tests, signed fixture, encryption prototype, SQLite/WAL/backup tests, previous-version installer build, and current installer build. Upgrade/reinstall/uninstall and remaining Windows recovery/native/DPAPI gates were still running when this checkpoint was prepared. The new workflow commit will trigger a fresh run with installer upload enabled; do not mark delivery complete until that run finishes and its artifact is confirmed.


## CI completion update — device revocation race and installer-delivery workflow (19 December 2026)

- Windows CI #1703 / run `50465969906`, exact application commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`: **SUCCESS**. The device revocation/authentication race fix passed the full Windows workflow, including automated tests, signed offline fixture, encrypted SQLite/WAL/backup, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- The current #1703 installer upload step was still guarded by the old Private-only condition, so that run did not produce a Windows installer artifact. It did produce the package-lock review artifact only.
- Workflow delivery change commit: `bd84c9bad679487e1bb620dbf3a380dae7083f88`. The Private-only condition has been removed; future Windows runs upload `Shekh-Stock-Windows-Installer` with the existing 14-day retention, including on this Public repository. Public visibility means the artifact is publicly downloadable; no confidentiality is implied.
- Fresh Windows CI #1704 / run `50466520566` is running against the workflow change and will verify the restored artifact upload. Do not mark delivery complete until #1704 succeeds and the installer artifact is present.
- `desktop-foundation` includes the workflow change; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.


## 2026-12-19 checkpoint — shop-client pending-request concurrency fix

- Focused LAN/client review found a real read-modify-write race in `electron/host/shop-client-bootstrap.cjs`: two simultaneous business requests could both read the same pending-request list and then overwrite one another's encrypted file update. If the lost record belonged to a sale whose host response was lost, a later retry could receive a fresh request ID, weakening duplicate-sale protection.
- Fix commit: `dc41fcdb08bda99043ff1703fabe96970e4a1f24`. Pending request creation, completion, pairing cleanup and reset now use a serialized in-process queue, so each read/modify/write sees the previous completed update.
- Regression coverage: `13be001cfdaea7d89026085a34d06e4166aa5468` adds concurrent sale/return request coverage and verifies all three encrypted receipts remain present, then checks that completing one preserves the other two. Test source was corrected and independently committed after the implementation commit; CI #1706 / run `50466849862` is the run for the corrected regression test and is pending.
- Earlier implementation-only CI #1705 / run `50466815886` was triggered before the test-source correction; do not treat it as the authoritative final test result. CI #1704 / run `50466520566` is separately verifying public installer artifact delivery.
- This is a focused concurrency fix, not proof of full LAN penetration testing. Physical two-PC acceptance W01–W12 remains NOT RUN.
- Current `desktop-foundation` includes this code/test fix. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and has not been changed.


## 2026-12-19 checkpoint — concurrent LAN TLS identity initialization

- Focused review of Owner LAN start IPC found that two simultaneous start requests could both observe a missing TLS identity and generate separate certificates before either server began listening. One request could start with certificate A while certificate B overwrote the persisted identity, causing a pin mismatch after host restart.
- `createLanTlsIdentityStore()` now shares one in-flight `getOrCreate()` initialization promise. Concurrent callers receive the same identity; a failed initialization clears the promise so a later explicit retry remains possible.
- Added a regression test that calls `getOrCreate()` and `loadOrCreate()` concurrently, checks all returned fingerprints match, and confirms the persisted identity matches.
- This fix does not change TLS certificate format, pinning policy, Owner confirmation, database data, production licence policy, Dashboard, or `main` branch.
- CI is pending for implementation and test commits; do not call this fix CI-verified until the Windows workflow passes.
- Physical W01–W12 LAN acceptance remains NOT RUN; this is a focused source/test review, not a full penetration test.


## CI verification update — concurrent LAN TLS initialization (19 December 2026)

- Windows CI #1707 / run `50467632884` for implementation commit `2ad1dc706d7976b464eecf1c00206135ee93d651`: **SUCCESS**.
- Windows CI #1708 / run `50467636158` for regression-test commit `3caee703223e7344a266bfaeb396eec9a539959a`: **SUCCESS**. Both runs passed automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and installer artifact upload.
- Confirmed latest test artifact: `Shekh-Stock-Windows-Installer`, artifact ID `17301668879`, 132,631,388 bytes, expires 2 January 2027. ZIP SHA-256: `11ebee32f99fde8bb14beac4b102aea13130086862c741844dfb495e8ef978ed`. It contains `Shekh Stock Setup 1.0.0.exe`; extracted installer SHA-256: `3cc6050d520d6468bdbec58c4668b1de446bb53c92a9219df34976f8fcb078a8`.
- Artifact is publicly downloadable because the repository is Public. This is a test build, not a signed production release. No production signing key or customer data is included by the explicit packaging allowlist.
- Physical W01–W12 two-PC acceptance remains NOT RUN; CI does not replace it.

## CI verification update — CI #1710 and backup/LAN source review (19 December 2026)

- Windows CI #1710 / run `50470137168`, head `cc6d4195cc69c9d3d985816f8f4d8f44c8ca842a`: **SUCCESS**. All workflow steps passed, including automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup, previous/current Windows installer, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, dependency lockfile review and installer upload.
- The pending-request failure-injection regression test was corrected to intercept the randomized temporary file opened with exclusive-create semantics. This was a test fixture correction; the serialized pending-request implementation was unchanged.
- Artifact ID `17303255680`, `Shekh-Stock-Windows-Installer`, 132,631,411 bytes, expiry 2 January 2027. ZIP SHA-256 `0438b464ee08fa78ee16d0932a9ee44be9989663c54868f31af0b48afe348b5f`. Extracted EXE SHA-256 `4cdada0340a7ca0aa28458e25494bfbc5d821a86390d8e3b3465fe4fcbeecd42`, PE header verified.
- Artifact is publicly downloadable because repository visibility is Public. It is an unsigned test build, not a production-signed release. The packaging allowlist excludes customer data and production signing keys.
- Source review of automatic backup, restore recovery, encrypted pending shop-client receipts, LAN TLS identity and TLS-pinned client transport found no confirmed new defect in this pass. Existing body-size, timeout and connection limits remain in place; physical LAN and removable-drive behavior have not been accepted on actual hardware.
- Physical W01–W12 and second-HDD restore acceptance remain NOT RUN. This does not constitute a full penetration test.

## Owner backup/recovery guide (19 December 2026)

- Added `docs/OWNER-BACKUP-RECOVERY.md` with the current Owner UI steps for selecting a second-drive automatic backup folder, checking status, making a manual verified backup, restoring a SQLite backup and handling a replacement-PC scenario.
- This is documentation of the implemented workflow, not physical acceptance. Second-HDD disconnect/reconnect, Windows restart persistence and W11 restore/recovery tests remain pending.

## 2026-12-19 checkpoint — LAN command body cap, CI #1711 and shop-isolation review

- Added a regression test for an oversized chunked `/v1/command` body with no Content-Length. The HTTPS host returns 413 and does not call the command adapter.
- Windows CI #1711 / run `50471008622`, source head `be1d06840e3ac68b7cdbf4be9264a47d148dd4a5`: **SUCCESS**. Automated tests, encrypted database/backup checks, Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, DPAPI safeStorage and artifact upload all passed.
- Latest installer artifact ID `17303266958`, size 132,631,357 bytes, expires 2 January 2027. ZIP SHA-256 `780fc707e1f99890130c45c5918480c14ecd6f53f45a938e3c221c55b92308f9`. Extracted `Shekh Stock Setup 1.0.0.exe` size 132,624,743 bytes; SHA-256 `935078b9e26f8ad522ecd789d2a9eb342ca4408b6c9ff10e7f0c8302f73a135c`; MZ/PE signatures verified. This remains an unsigned test build; artifact is public because repository visibility is Public.
- Reviewed LAN allowlist, shop-client authorizer, commerce queries, sales/returns/damage, inventory overview, and transfer lifecycle. Staff inventory and sales/history/dashboard queries are scoped to the assigned shop; purchase-cost fields are withheld from staff; sale/return/damage writes enforce shop assignment; transfer requests to a shop require Owner approval, dispatch is limited to the sending shop/Owner, and receipt to the receiving shop/Owner. `locations:list` intentionally exposes active location names/types for transfer requests, not GSTINs or other-shop stock. No confirmed new defect found in this bounded source/test review.
- Existing regression coverage includes shop isolation, staff reassignment/session revocation, cross-shop return denial, owner-only stock adjustment and replacement receipt, and transfer approval/dispatch/receipt gates. This is not a full penetration test. Physical two-PC W01–W12 and second-HDD recovery remain pending.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged; Dashboard design unchanged.

## 2026-12-19 checkpoint — restore-journal bound verified; backup-folder hardening in CI

- Windows CI #1712 / run `50472059510`, implementation commit `52d88f47f67cddb9abd4edb63e644c655781308f`: **SUCCESS**.
- Windows CI #1713 / run `50472072027`, regression-test commit `7f6389afef491b859d22cfe203860a810b3c9cdb`: **SUCCESS**. The 16 KB restore-journal bound and regression test passed the full Windows workflow, including encrypted SQLite/WAL/backup, installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite, DPAPI safeStorage and installer upload.
- CI #1713 installer artifact ID `17303219534`, 132,631,574 bytes, expiry 2 January 2027; artifact is a test build and is publicly downloadable because the repository is Public. It predates the subsequent backup-folder cleanup hardening and is not the latest source build.
- Follow-up backup hardening: commit `d9e37ae9e1b3b384f6664067c01690a07acc92b4` limits orphan-temp cleanup to the currently selected backup directory; commit `fc9f31a3588418f1267a0682e0e00cbf7f6df67c` makes legacy plaintext quarantine reject symlinked/non-directory backup paths. Regression tests are in `65e6c3ab91e3ba928914fcce563113d81394ff48` and `a09efc926770e80f36fc993a98ff7740dff76a7a`.
- CI #1714–#1717 are running for these backup changes. At this checkpoint, #1717 has passed automated tests and is building the Windows installer; upgrade/recovery/DPAPI/artifact-upload gates are still pending. Do not call this latest backup hardening fully verified until #1717 completes successfully.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; physical second-HDD and W01–W12 tests remain pending.

## Owner-approved licence administration design — 2026-12-22

The commercial licence system is intended to be administered through a separate secure online Owner Control Panel and central licence service; it is not administered by shop staff or ordinary service providers.

### Roles and authority
- **Super Admin / Owner:** full customer/licence/seat/pricing/provider administration, approve high-risk device transfers and revocations, manage staff roles and view audit history.
- **Admin staff:** only explicitly granted operational tasks (for example customer lookup, renewal recording or preparing activation requests); cannot change global pricing, production keys, role grants or revoke licences by default.
- **Service provider / reseller:** assigned-customer support and submit requests (activation assistance, replacement-PC transfer, renewal); no direct price edits, production-key access, or unilateral licence revocation. Optional limited actions must be individually granted and audited.
- **Customer Owner:** manage their own registered devices and request a replacement/seat addition, within purchased entitlements.

### Control Panel capabilities (planned)
Customer records; Lifetime/Subscription plans; configurable base and additional-seat prices; offers/discounts and expiry; licence issue/renewal/status; included and purchased seats; registered devices; replacement-PC transfer requests; service-provider assignment; role/permission management; immutable audit events; payment/reference recording or future payment integration.

### Offline and trust boundary
- Central service issues cryptographically signed licence/activation payloads. Desktop app verifies signatures locally using a pinned production public key; the private signing key is never embedded in the app or exposed to support staff.
- Offline activation and recovery use request/response files that can be carried by USB. A failed old PC can be revoked after Owner-verified recovery; replacement activation must not require the old PC to be online.
- Online check-ins may synchronize renewal, seat and revocation state when available, but routine offline shop operation must continue within the approved licence/grace policy.
- Never let licence expiry, service outage, device replacement or invalid activation block reading/exporting business records, invoices, reports, backups or restoring data. After approved subscription grace, only new transactional writes may be paused.
- Sensitive actions require MFA, least-privilege roles, audit trail, rate limits and explicit Owner approval. Production key custody and backup/recovery are a separate restricted procedure.

### Implementation status
This section is an approved target design only. The current code has a standalone Ed25519 verifier and test fixture plus request-only installation identity/activation-request export. The production Control Panel, central issuance service, production key, activation import/status, provider roles, production seat enforcement, online synchronization and recovery workflow are **not implemented**. Do not describe them as available until built and tested. Production key provisioning and enforcement remain blocked on secure release setup.


## Current sequencing decision — 2026-12-22

The Owner has directed that production licence authentication and the online Owner Control Panel are to be implemented only after the current Windows stock-management product and its core workflows are complete and tested. Until then, keep licence design/policy documented, do not add production network dependencies to the current offline-first app, and do not let licensing work delay stock, purchase, sales, transfer, return, backup, restore or Windows release hardening. Commercial selling is considered only after core product completion, physical acceptance and release preparation.
