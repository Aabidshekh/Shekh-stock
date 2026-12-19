const crypto = require("node:crypto");

const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;
const DEVICE_LABEL_MAX = 60;

function digest(value) {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function createDevicePairingService(db, auth, { now = () => Date.now() } = {}) {
  if (!db || typeof db.prepare !== "function") throw new Error("A database connection is required.");
  if (!auth || typeof auth.requireOwner !== "function") throw new Error("Owner authentication is required.");

  const findLocation = db.prepare("SELECT id FROM locations WHERE id = ? AND type = 'shop' AND is_active = 1");
  const findPairingCode = db.prepare("SELECT id, location_id, created_by, expires_at_ms, consumed_at_ms FROM device_pairing_codes WHERE code_hash = ?");
  const findDeviceByCredential = db.prepare("SELECT id, location_id, revoked_at FROM paired_devices WHERE credential_hash = ?");
  const insertPairingCode = db.prepare("INSERT INTO device_pairing_codes(id,code_hash,location_id,created_by,expires_at_ms) VALUES (?,?,?,?,?)");
  const insertDevice = db.prepare("INSERT INTO paired_devices(id,label,location_id,credential_hash,created_by) VALUES (?,?,?,?,?)");

  function createPairingCode(token, locationId) {
    const owner = auth.requireOwner(token);
    if (typeof locationId !== "string" || !findLocation.get(locationId)) {
      throw new Error("Choose an active shop for this device.");
    }
    const pairingCode = crypto.randomBytes(32).toString("base64url");
    const id = crypto.randomUUID();
    const expiresAt = now() + PAIRING_CODE_TTL_MS;
    db.transaction(() => {
      db.prepare("DELETE FROM device_pairing_codes WHERE consumed_at_ms IS NOT NULL OR expires_at_ms <= ?").run(now());
      insertPairingCode.run(id, digest(pairingCode), locationId, owner.id, expiresAt);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(crypto.randomUUID(), owner.id, "device_pairing_code_created", "device_pairing_code", id,
          JSON.stringify({ locationId, expiresAt }));
    })();
    return { pairingCode, expiresAt, locationId };
  }

  function redeemPairingCode(input = {}) {
    const pairingCode = typeof input.pairingCode === "string" ? input.pairingCode : "";
    const label = typeof input.label === "string" ? input.label.trim() : "";
    if (pairingCode.length < 40 || pairingCode.length > 128) throw new Error("Invalid or expired device pairing code.");
    if (!label || label.length > DEVICE_LABEL_MAX || /[\u0000-\u001f\u007f]/.test(label)) {
      throw new Error("Device name must contain 1 to 60 printable characters.");
    }
    const row = findPairingCode.get(digest(pairingCode));
    const timestamp = now();
    if (!row || row.consumed_at_ms !== null || row.expires_at_ms <= timestamp) {
      throw new Error("Invalid or expired device pairing code.");
    }
    if (!findLocation.get(row.location_id)) throw new Error("The assigned shop is no longer active.");
    const deviceId = crypto.randomUUID();
    const deviceCredential = crypto.randomBytes(32).toString("base64url");
    db.transaction(() => {
      // Re-check the shop inside the same write transaction as redemption.
      // This closes the gap between the initial lookup and consuming the code.
      if (!findLocation.get(row.location_id)) {
        throw new Error("The assigned shop is no longer active.");
      }
      const consumed = db.prepare("UPDATE device_pairing_codes SET consumed_at_ms = ? WHERE id = ? AND consumed_at_ms IS NULL AND expires_at_ms > ?")
        .run(timestamp, row.id, timestamp);
      if (consumed.changes !== 1) throw new Error("Invalid or expired device pairing code.");
      insertDevice.run(deviceId, label, row.location_id, digest(deviceCredential), row.created_by);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(crypto.randomUUID(), row.created_by, "device_paired", "device", deviceId,
          JSON.stringify({ label, locationId: row.location_id }));
    })();
    return { deviceId, deviceCredential, label, locationId: row.location_id };
  }

  function authenticateDevice(deviceCredential) {
    if (typeof deviceCredential !== "string" || deviceCredential.length < 40 || deviceCredential.length > 128) {
      throw new Error("Device is not paired or has been revoked.");
    }
    const row = findDeviceByCredential.get(digest(deviceCredential));
    if (!row || row.revoked_at) throw new Error("Device is not paired or has been revoked.");
    // Treat the conditional update as the final authentication check. If
    // revocation wins after the lookup, changes is zero and no stale device
    // identity is returned to the LAN authorizer.
    const touched = db.prepare("UPDATE paired_devices SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ? AND revoked_at IS NULL")
      .run(row.id);
    if (touched.changes !== 1) throw new Error("Device is not paired or has been revoked.");
    return { deviceId: row.id, locationId: row.location_id };
  }

  function listDevices(token) {
    auth.requireOwner(token);
    return db.prepare(`
      SELECT d.id, d.label, d.location_id AS locationId, l.name AS locationName,
             d.created_at AS createdAt, d.last_seen_at AS lastSeenAt,
             d.revoked_at AS revokedAt
      FROM paired_devices d JOIN locations l ON l.id = d.location_id
      ORDER BY d.created_at DESC, d.label COLLATE NOCASE
    `).all();
  }

  function revokeDevice(token, deviceId) {
    const owner = auth.requireOwner(token);
    if (typeof deviceId !== "string" || !deviceId.trim()) throw new Error("Select a valid paired device.");
    const changed = db.transaction(() => {
      const device = db.prepare("SELECT id, revoked_at FROM paired_devices WHERE id = ?").get(deviceId);
      if (!device) throw new Error("Paired device was not found.");
      if (device.revoked_at) return false;
      db.prepare("UPDATE paired_devices SET revoked_at = CURRENT_TIMESTAMP, revoked_by = ? WHERE id = ? AND revoked_at IS NULL")
        .run(owner.id, deviceId);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(crypto.randomUUID(), owner.id, "device_revoked", "device", deviceId, JSON.stringify({ deviceId }));
      return true;
    })();
    return { success: true, alreadyRevoked: !changed };
  }

  return Object.freeze({ createPairingCode, redeemPairingCode, authenticateDevice, listDevices, revokeDevice });
}

module.exports = { createDevicePairingService, PAIRING_CODE_TTL_MS };
