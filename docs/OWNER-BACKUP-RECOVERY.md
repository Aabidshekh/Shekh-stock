# Shekh Stock — Owner Backup & Recovery Guide

Status: software workflow documented and source/CI reviewed through schema v38 / Windows CI #1789; workflow follow-up CI #1791 passed 22/22 steps on 22 December 2026. Physical second-drive acceptance is still pending.

## Configure automatic backups to a second drive

1. Sign in to Shekh Stock using the Owner account. Staff accounts cannot manage the database backup controls.
2. Open **Backup & Restore**.
3. Under **SQLite Database Backup**, select **Configure Automatic Backups**.
4. Choose the retention period (7, 14, 30, 60, 90, 180 or 365 days).
5. In the Windows folder picker, choose or create a dedicated folder on the second physical drive, for example `E:\ShekhStockBackups`. Confirm the drive letter is the separate HDD/SSD, not another folder on the Windows system drive.
6. Wait for the success/status message. Shekh Stock attempts an immediate backup after configuration; check whether it reports a verified backup or a backup warning.
7. Select **Automatic Backup Status**. Confirm the displayed folder is on the second drive and that **Last verified** shows a recent backup. If the folder or verification is wrong, do not assume backup protection is active.

The desktop app creates at most one automatic dated snapshot per India calendar day. Retention is configurable. If Windows reports that the selected filesystem cannot flush directory metadata, the app warns and preserves older snapshots rather than pruning them. A verified file is not a guarantee against every sudden power-loss or drive failure.

## Make an additional manual backup

1. In **Backup & Restore**, choose **Create Database Backup**.
2. Save the SQLite backup to a separate drive or a separately stored location.
3. Wait for the success message. The app verifies the backup after creation.
4. Keep at least one recent copy disconnected from the PC when practical. Do not rely on only one disk or one folder.

## Restore a database backup

1. Sign in as Owner. Make sure the backup file is accessible and is a Shekh Stock SQLite backup (`.sqlite` or `.db`).
2. Open **Backup & Restore** and select **Verify & Restore Database**.
3. Read the confirmation carefully. The current database is backed up before replacement.
4. Select the intended backup file in the Windows file picker.
5. Allow verification and restore to finish. The application restarts automatically after a successful restore.
6. After restart, sign in and verify representative products, IMEIs, stock by location, purchases, sales, invoices, supplier balances and recent transactions.
7. Check **Automatic Backup Status** again. Confirm the configured folder and latest verified backup.

Do not interrupt power or remove the backup drive during restore. If restore reports an error, do not repeatedly retry against the only copy; preserve the source backup and the app's current database files and ask for recovery assistance.

## If the primary drive or Windows PC fails

- Do not format, initialize or overwrite the second drive when connecting it to a replacement PC.
- Preserve the full backup folder and its files. Copy it to another safe location before attempting recovery.
- Install a compatible Shekh Stock Windows build on the replacement PC and use the supported Owner recovery path. The encrypted database may require its original recovery material; a copied encrypted file alone may not be sufficient.
- Use **Verify & Restore Database** to select a known-good backup only after the application is set up with the correct recovery credentials.
- Keep the old drive unchanged until the restored data has been checked and a new verified backup has been created.

## Acceptance still required

The guide does not replace physical acceptance. Before release, test on the actual Windows PC and second HDD:
- Configure the second-drive folder and verify the first automatic snapshot.
- Restart Windows and confirm the same folder and latest verified backup are detected.
- Disconnect or make the second drive unavailable, confirm the app reports the backup failure clearly, then reconnect it and verify recovery.
- Restore a disposable test database from the second drive and reconcile sample stock, IMEIs, sales and supplier data.
- Simulate primary-drive failure only with disposable test data and a safe recovery setup. Never perform destructive tests on live business data.

Physical second-HDD tests and W11 acceptance remain pending. This guide is not a claim that those tests have been run.
