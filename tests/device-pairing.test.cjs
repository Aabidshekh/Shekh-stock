const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../electron/database/database.cjs");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createDevicePairingService, PAIRING_CODE_TTL_MS } = require("../electron/security/device-pairing.cjs");

async function setup() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-device-pairing-"));
  const database = openDatabase(directory);
  const auth = createAuthService(database.db);
  await auth.setupFirstOwner({
    username: "owner",
    displayName: "Owner",
    password: "Correct-Horse-42!"
  });
  const owner = (await auth.login({ username: "owner", password: "Correct-Horse-42!" })).token;
  database.db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop'),('godown-1','Godown','godown')").run();
  return { directory, database, auth, owner };
}

function cleanup(context) {
  context.database.close();
  fs.rmSync(context.directory, { recursive: true, force: true });
}

test("owner pairs a shop device once, stores only credential verifiers and can revoke it", async () => {
  const context = await setup();
  try {
    const { database, auth, owner } = context;
    const pairing = createDevicePairingService(database.db, auth);
    assert.equal(database.schemaVersion,40);
    assert.throws(() => pairing.createPairingCode(owner, "godown-1"), /active shop/);

    const issued = pairing.createPairingCode(owner, "shop-1");
    assert.equal(issued.pairingCode.length, 43);
    const storedCode = database.db.prepare("SELECT code_hash FROM device_pairing_codes").get().code_hash;
    assert.notEqual(storedCode, issued.pairingCode);

    const paired = pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Shop 1 Counter PC" });
    assert.equal(paired.locationId, "shop-1");
    assert.equal(paired.deviceCredential.length, 43);
    const storedCredential = database.db.prepare("SELECT credential_hash FROM paired_devices WHERE id = ?").get(paired.deviceId).credential_hash;
    assert.notEqual(storedCredential, paired.deviceCredential);
    assert.deepEqual(pairing.authenticateDevice(paired.deviceCredential), {
      deviceId: paired.deviceId,
      locationId: "shop-1"
    });
    await assert.rejects(async () => pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Second PC" }), /Invalid or expired/);

    const listed = pairing.listDevices(owner);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].label, "Shop 1 Counter PC");
    assert.equal(Object.hasOwn(listed[0], "credential_hash"), false);
    assert.deepEqual(pairing.revokeDevice(owner, paired.deviceId), { success: true, alreadyRevoked: false });
    assert.deepEqual(pairing.revokeDevice(owner, paired.deviceId), { success: true, alreadyRevoked: true });
    assert.throws(() => pairing.authenticateDevice(paired.deviceCredential), /not paired or has been revoked/);
    assert.ok(pairing.listDevices(owner)[0].revokedAt);
  } finally {
    cleanup(context);
  }
});

test("pairing codes expire, device labels are validated and device management is owner-only", async () => {
  const context = await setup();
  try {
    const { database, auth, owner } = context;
    let clock = 10_000;
    const pairing = createDevicePairingService(database.db, auth, { now: () => clock });
    const issued = pairing.createPairingCode(owner, "shop-1");
    assert.equal(issued.expiresAt, clock + PAIRING_CODE_TTL_MS);
    assert.throws(() => pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Bad\nName" }), /printable characters/);
    clock += PAIRING_CODE_TTL_MS;
    assert.throws(() => pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Shop PC" }), /Invalid or expired/);

    await auth.createStaff(owner, {
      username: "staff-1",
      displayName: "Shop Staff",
      password: "Staff-Password-42!",
      locationId: "shop-1"
    });
    const temporaryStaff = await auth.login({ username: "staff-1", password: "Staff-Password-42!" });
    await auth.changePassword(temporaryStaff.token, "Staff-Password-42!", "Staff-Password-43!");
    const staff = await auth.login({ username: "staff-1", password: "Staff-Password-43!" });
    assert.throws(() => pairing.createPairingCode(staff.token, "shop-1"), /Owner permission/);
    assert.throws(() => pairing.listDevices(staff.token), /Owner permission/);
    assert.throws(() => pairing.revokeDevice(staff.token, "unknown-device"), /Owner permission/);
  } finally {
    cleanup(context);
  }
});

test("a pairing code cannot be redeemed twice, including competing redemption attempts", async () => {
  const context = await setup();
  try {
    const pairing = createDevicePairingService(context.database.db, context.auth);
    const issued = pairing.createPairingCode(context.owner, "shop-1");
    const attempts = await Promise.allSettled([
      Promise.resolve().then(() => pairing.redeemPairingCode({ pairingCode:issued.pairingCode, label:"Shop PC A" })),
      Promise.resolve().then(() => pairing.redeemPairingCode({ pairingCode:issued.pairingCode, label:"Shop PC B" }))
    ]);
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    assert.equal(attempts.filter(result => result.status === "rejected").length, 1);
    assert.equal(context.database.db.prepare("SELECT COUNT(*) AS count FROM paired_devices").get().count, 1);
    const audit = context.database.db.prepare("SELECT details_json FROM audit_logs WHERE action='device_paired'").get();
    assert.ok(audit);
    assert.equal(audit.details_json.includes("deviceCredential"), false);
    assert.equal(audit.details_json.includes(issued.pairingCode), false);
  } finally {
    cleanup(context);
  }
});

test("pairing code cannot attach a device after its assigned shop is deactivated", async () => {
  const context = await setup();
  try {
    const pairing = createDevicePairingService(context.database.db, context.auth);
    const issued = pairing.createPairingCode(context.owner, "shop-1");
    context.database.db.prepare("UPDATE locations SET is_active=0 WHERE id='shop-1'").run();
    assert.throws(
      () => pairing.redeemPairingCode({ pairingCode:issued.pairingCode, label:"Inactive Shop PC" }),
      /assigned shop is no longer active/
    );
    assert.equal(context.database.db.prepare("SELECT COUNT(*) AS count FROM paired_devices").get().count, 0);
  } finally {
    cleanup(context);
  }
});

test("shop deactivation immediately before redemption is re-checked inside the redemption transaction", async () => {
  const context = await setup();
  try {
    const database = context.database.db;
    const issued = createDevicePairingService(database, context.auth).createPairingCode(context.owner, "shop-1");
    let deactivated = false;
    const guardedDatabase = {
      prepare: database.prepare.bind(database),
      transaction(work) {
        const transaction = database.transaction(work);
        return (...args) => {
          if (!deactivated) {
            deactivated = true;
            database.prepare("UPDATE locations SET is_active=0 WHERE id='shop-1'").run();
          }
          return transaction(...args);
        };
      }
    };
    const pairing = createDevicePairingService(guardedDatabase, context.auth);
    assert.throws(
      () => pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Race Shop PC" }),
      /assigned shop is no longer active/
    );
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM paired_devices").get().count, 0);
    assert.equal(database.prepare("SELECT consumed_at_ms FROM device_pairing_codes").get().consumed_at_ms, null);
  } finally {
    cleanup(context);
  }
});

test("device authentication fails closed when revocation wins after credential lookup", async () => {
  const context = await setup();
  try {
    const pairing = createDevicePairingService(context.database.db, context.auth);
    const issued = pairing.createPairingCode(context.owner, "shop-1");
    const paired = pairing.redeemPairingCode({ pairingCode: issued.pairingCode, label: "Race Shop PC" });
    let revocationInjected = false;
    const guardedDatabase = {
      prepare(sql) {
        if (sql.startsWith("UPDATE paired_devices SET last_seen_at = CURRENT_TIMESTAMP")) {
          return {
            run(deviceId) {
              assert.equal(deviceId, paired.deviceId);
              revocationInjected = true;
              context.database.db.prepare(
                "UPDATE paired_devices SET revoked_at = CURRENT_TIMESTAMP WHERE id = ? AND revoked_at IS NULL"
              ).run(deviceId);
              return { changes: 0 };
            }
          };
        }
        return context.database.db.prepare(sql);
      },
      transaction: context.database.db.transaction.bind(context.database.db)
    };
    const guardedPairing = createDevicePairingService(guardedDatabase, context.auth);
    assert.throws(
      () => guardedPairing.authenticateDevice(paired.deviceCredential),
      /not paired or has been revoked/
    );
    assert.equal(revocationInjected, true);
    assert.ok(context.database.db.prepare("SELECT revoked_at FROM paired_devices WHERE id = ?").get(paired.deviceId).revoked_at);
  } finally {
    cleanup(context);
  }
});
