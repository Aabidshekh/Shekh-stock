# Windows Installer Code Signing — Release Gate

**Status (22 December 2026): OWNER-BLOCKED pending a trusted Windows code-signing certificate and protected CI secrets.**

Latest workflow validation: CI #1791 / run `50877055163` SUCCESS (22/22 steps), validating the guarded Dependabot workflow. Latest application/package test evidence remains CI #1789; installer remains unsigned.
**Branch:** `desktop-foundation`

## Current state

- Latest automated Windows release workflow: #1789 / run `50786160245`, SUCCESS (22/22 steps) on Windows package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`.
- The Owner-approved installer artifact from that run is ID `17431502556`, expires 4 January 2027, and remains an **unsigned test build**.
- The CI signed offline licence fixture is a test-only Ed25519 round-trip; it is unrelated to Windows Authenticode and does not sign the installer.

- The Windows x64 NSIS installer builds in CI, but it is currently unsigned; no trusted publisher certificate or protected signing secrets have been supplied.
- The repository does not contain a signing certificate or certificate password, and none should be committed to source control.
- Do not claim the installer is signed until the produced installer and executable are verified with Windows Authenticode tools.

## Required setup

1. The owner obtains a trusted Windows code-signing certificate appropriate for the publisher identity and intended distribution. Keep the private key protected; do not upload it to the repository or share it in chat.
2. For a file-based certificate, export a password-protected `.pfx` / `.p12` containing the signing certificate and private key.
3. Base64-encode the certificate for CI and add these GitHub Actions repository secrets:
   - `WIN_CSC_LINK`: base64-encoded PFX/P12 content (or a protected certificate URL/path supported by electron-builder).
   - `WIN_CSC_KEY_PASSWORD`: certificate password.
4. Wire these secrets only into the Windows installer build step in `.github/workflows/windows-build.yml`. Never echo them, print them, write them into logs, or store them in the repository.
5. Enable a fail-closed signing gate (electron-builder `forceCodeSigning` or equivalent) only after secrets are configured, so a missing/invalid certificate fails the release build instead of silently producing an unsigned installer.
6. Build a fresh installer and verify:
   - Authenticode signature status is valid.
   - Publisher/subject matches the intended business identity.
   - Certificate chain and timestamp are valid.
   - Both the installed application executable and installer are signed.
   - A clean Windows install still succeeds.
7. Record the CI run, commit, signer subject, signature verification output and artifact ID in this checkpoint and the owner acceptance record. Do not include the PFX or password in evidence.

## Release decision

Until the certificate is supplied and signing is verified, label the installer **unsigned**. This is a release trust/distribution limitation; it does not mean the app's database encryption is disabled.

## Official implementation reference

- electron-builder environment variables: https://www.electron.build/docs/environment-variables/
- electron-builder Windows code signing: https://www.electron.build/docs/features/code-signing/code-signing-win/
- electron-builder GitHub Actions guide: https://www.electron.build/docs/features/github-actions/
