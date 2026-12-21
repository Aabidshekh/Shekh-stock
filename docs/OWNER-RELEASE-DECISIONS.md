# Shekh Stock — Owner Release Decisions

**Review date:** 21 December 2026 — README, Windows acceptance checklist and signing gate reconciled to CI #1789 in the current documentation batch.
**Status:** Preparation only. No repository setting, signing identity, production key, or enforcement has been changed.
**Branch:** `desktop-foundation`
**Purpose:** Collect the Owner decisions and external items that cannot safely be guessed by engineering.

## 1. Repository privacy and source protection

- Current repository visibility is **Public**.
- Recommendation: make the repository Private before commercial source distribution or customer deployment. This is an Owner action; no visibility change is made by this document.
- Review collaborator access and recovery before enabling branch protection.
- Public test-build artifact upload was explicitly approved by the Owner. The latest verified artifact from CI #1789 is ID `17431502556`, expires 4 January 2027, and is publicly downloadable while the repository is public. It is unsigned and is not a commercial release. Do not publish commercial/customer installers or change visibility without a new explicit Owner decision.
- Review old public Actions artifacts and delete only if the Owner explicitly approves; otherwise allow their stated expiry.

**Owner decision:** approve repository privacy change and review collaborator access.

## 2. Windows Authenticode signing

- Current Windows installer is **unsigned**.
- Obtain a legitimate trusted Windows code-signing certificate for the intended publisher identity.
- Keep the private key and certificate password outside source control and chat. Configure only protected CI secrets after the certificate is obtained.
- Enable fail-closed signing and verify both installer and application executable signatures, publisher identity, certificate chain and timestamp.
- Do not label any installer signed until the produced files pass Windows signature verification.

**Owner action:** obtain certificate and configure protected CI secrets using `docs/RELEASE-SIGNING.md`.

## 3. Commercial licensing policy

The code currently has a standalone Ed25519 verifier, signed test fixture, protected installation identity and Owner activation-request export. Production activation import/status, production public key, seat enforcement and feature enforcement are not active.

Decisions required before production integration:

| Decision | What must be confirmed |
|---|---|
| Plans | Lifetime and Subscription both remain offered; confirm final names and pricing outside the codebase. |
| Client seats | Exact number of shop-client PCs included; whether the central host counts; whether a godown terminal is a separate seat. |
| Rehosting | Allowed replacement-PC events, approval process and emergency recovery path. |
| Subscription offline grace | Grace duration, renewal behavior and what happens to premium entitlements after expiry. |
| Clock rollback | How to detect and respond without locking business data or core stock workflows. |
| Entitlements | Stable feature IDs and exact Lifetime vs Subscription feature matrix. |
| Signing-key custody | Who holds the production Ed25519 private key, offline backup, recovery and issuance procedure. |

**Safety rule:** licence expiry, invalidity, host replacement or storage corruption must never block access to business data, inventory, invoices, backup, restore or export. Do not generate a production key, ship a test key, or enforce seats/features until the Owner approves the policy.

## 4. Physical acceptance (deferred by Owner)

W01–W12 are deliberately deferred until the Owner has the Windows PC(s), second physical drive, LAN, barcode scanner and printer available. Use disposable test data only. Record PASS/FAIL/BLOCKED; CI does not count as physical acceptance.

## 5. Engineering boundary

As of 21 December 2026, all currently unblocked software-only source audits for the Windows release have been reconciled through schema v38 / CI #1789. Engineering may continue only reproducible defect fixes and documentation on `desktop-foundation`; no additional release-critical application-code task is currently unblocked. It must not guess commercial terms, change repository visibility, enable production enforcement, sign with an untrusted/test certificate, distribute a commercial installer, delete artifacts, or modify `main`.
