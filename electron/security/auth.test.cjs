const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../database/database.cjs");
const { createAuthService } = require("./auth.cjs");

test("staff password reset and its audit record commit atomically", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-auth-reset-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)").run("shop-1", "Shop 1", "shop");
    await auth.setupFirstOwner({ username:"owner.reset", displayName:"Owner", password:"OwnerPassword123!" });
    const owner = await auth.login({ username:"owner.reset", password:"OwnerPassword123!" });
    await auth.createStaff(owner.token, {
      username:"staff.reset", displayName:"Shop Staff", password:"StaffPassword123!", locationId:"shop-1"
    });
    const before = database.db.prepare("SELECT password_hash, must_change_password FROM users WHERE username='staff.reset'").get();
    database.db.exec(`CREATE TRIGGER reject_staff_reset_audit BEFORE INSERT ON audit_logs
      WHEN NEW.action = 'staff_password_reset'
      BEGIN SELECT RAISE(ABORT, 'audit write blocked'); END;`);
    await assert.rejects(auth.resetStaffPassword(owner.token, "not-a-user-id", "NewStaffPassword123!"), /Only an existing staff account/);
    await assert.rejects(auth.resetStaffPassword(owner.token,
      database.db.prepare("SELECT id FROM users WHERE username='staff.reset'").get().id,
      "NewStaffPassword123!"), /audit write blocked/);
    const after = database.db.prepare("SELECT password_hash, must_change_password FROM users WHERE username='staff.reset'").get();
    assert.deepEqual(after, before);
  } finally {
    database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});

test("staff shop assignment and deactivation roll back if audit logging fails", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-auth-access-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-1','Shop 1','shop'),('shop-2','Shop 2','shop')").run();
    await auth.setupFirstOwner({ username:"owner.access", displayName:"Owner", password:"OwnerPassword123!" });
    const owner = await auth.login({ username:"owner.access", password:"OwnerPassword123!" });
    await auth.createStaff(owner.token, {
      username:"staff.access", displayName:"Shop Staff", password:"StaffPassword123!", locationId:"shop-1"
    });
    const staffId = database.db.prepare("SELECT id FROM users WHERE username='staff.access'").get().id;
    database.db.exec(`CREATE TRIGGER reject_staff_access_audit BEFORE INSERT ON audit_logs
      WHEN NEW.action IN ('staff_shop_reassigned','staff_deactivated')
      BEGIN SELECT RAISE(ABORT, 'audit write blocked'); END;`);
    assert.throws(() => auth.assignStaffToShop(owner.token, staffId, "shop-2"), /audit write blocked/);
    assert.equal(database.db.prepare("SELECT assigned_location_id FROM users WHERE id=?").get(staffId).assigned_location_id, "shop-1");
    assert.throws(() => auth.deactivateStaff(owner.token, staffId), /audit write blocked/);
    assert.equal(database.db.prepare("SELECT is_active FROM users WHERE id=?").get(staffId).is_active, 1);
  } finally {
    database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});

test("owner can list and deactivate staff without exposing password hashes", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-auth-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)").run("shop-1", "Shop 1", "shop");
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)").run("godown-1", "Main Godown", "godown");

    await auth.setupFirstOwner({
      username: "owner.test",
      displayName: "Owner",
      password: "OwnerPassword123!"
    });
    const owner = await auth.login({ username: "owner.test", password: "OwnerPassword123!" });

    await auth.createStaff(owner.token, {
      username: "staff.test",
      displayName: "Shop Staff",
      password: "StaffPassword123!",
      locationId: "shop-1"
    });
    const staffLogin = await auth.login({ username: "staff.test", password: "StaffPassword123!" });

    await assert.rejects(auth.createStaff(owner.token, {
      username: "godown.staff",
      displayName: "Godown Staff",
      password: "StaffPassword123!",
      locationId: "godown-1"
    }), /active shop/i);

    const users = auth.listUsers(owner.token);
    assert.equal(users.length, 2);
    const staff = users.find(user => user.username === "staff.test");
    assert.ok(staff);
    assert.equal(staff.locationId, "shop-1");
    assert.equal(staff.isActive, true);
    assert.equal(Object.hasOwn(staff, "password_hash"), false);
    assert.equal(Object.hasOwn(staff, "passwordHash"), false);

    assert.throws(() => auth.assignStaffToShop(owner.token, staff.id, "godown-1"), /active shop/i);
    auth.assignStaffToShop(owner.token, staff.id, "shop-1");
    await auth.resetStaffPassword(owner.token, staff.id, "NewStaffPassword123!");
    const resetUser = database.db.prepare("SELECT must_change_password FROM users WHERE id=?").get(staff.id);
    assert.equal(resetUser.must_change_password, 1);
    const resetLogin = await auth.login({ username: "staff.test", password: "NewStaffPassword123!" });
    assert.equal(resetLogin.user.mustChangePassword, true);

    auth.deactivateStaff(owner.token, staff.id);
    assert.throws(() => auth.requireSession(resetLogin.token), /Session expired|inactive/i);
    await assert.rejects(
      auth.login({ username: "staff.test", password: "NewStaffPassword123!" }),
      /incorrect/i
    );
    assert.equal(auth.listUsers(owner.token).find(user => user.id === staff.id).isActive, false);
    assert.equal(
      database.db.prepare("SELECT COUNT(*) AS count FROM audit_logs WHERE action='staff_deactivated' AND entity_id=?")
        .get(staff.id).count,
      1
    );
  } finally {
    database.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("password change cannot commit after its session is revoked during password verification", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-auth-revoke-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    await auth.setupFirstOwner({ username:"owner.revoke", displayName:"Owner", password:"OwnerPassword123!" });
    const login = await auth.login({ username:"owner.revoke", password:"OwnerPassword123!" });
    const pendingChange = auth.changePassword(login.token, "OwnerPassword123!", "ChangedPassword123!");
    auth.logout(login.token);
    await assert.rejects(pendingChange, /Session expired/);
    const stored = database.db.prepare("SELECT password_hash FROM users WHERE username='owner.revoke'").get();
    const { verifyPassword } = require("./auth.cjs");
    assert.equal(await verifyPassword("OwnerPassword123!", stored.password_hash), true);
    assert.equal(await verifyPassword("ChangedPassword123!", stored.password_hash), false);
  } finally {
    database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});

test("login lockout survives auth-service recreation and application restart", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-login-lock-"));
  let database = openDatabase(directory);
  try {
    let auth = createAuthService(database.db);
    await auth.setupFirstOwner({ username:"owner.lock", displayName:"Owner", password:"OwnerLockPassword123!" });
    for (let attempt = 0; attempt < 5; attempt++) {
      await assert.rejects(auth.login({ username:"owner.lock", password:"WrongPassword123!" }), /incorrect/i);
    }
    const ownerId = database.db.prepare("SELECT id FROM users WHERE username='owner.lock'").get().id;
    const lock = database.db.prepare("SELECT failed_attempts,locked_until_ms FROM login_attempts WHERE user_id=?").get(ownerId);
    assert.equal(lock.failed_attempts, 5);
    assert.ok(lock.locked_until_ms > Date.now());
    database.close();

    database = openDatabase(directory);
    auth = createAuthService(database.db);
    await assert.rejects(auth.login({ username:"owner.lock", password:"OwnerLockPassword123!" }), /Too many failed sign-in attempts/);
    assert.equal(database.db.prepare("SELECT failed_attempts FROM login_attempts WHERE user_id=?").get(ownerId).failed_attempts, 5);

    database.db.prepare("UPDATE login_attempts SET locked_until_ms=1 WHERE user_id=?").run(ownerId);
    await assert.rejects(auth.login({ username:"owner.lock", password:"WrongPassword123!" }), /incorrect/i);
    const restarted = database.db.prepare("SELECT failed_attempts,locked_until_ms FROM login_attempts WHERE user_id=?").get(ownerId);
    assert.equal(restarted.failed_attempts, 1);
    assert.equal(restarted.locked_until_ms, 0);
    const valid = await auth.login({ username:"owner.lock", password:"OwnerLockPassword123!" });
    assert.ok(valid.token);
    assert.equal(database.db.prepare("SELECT COUNT(*) AS count FROM login_attempts WHERE user_id=?").get(ownerId).count, 0);
  } finally {
    if (database?.db?.open) database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});

test("unknown usernames do not create unbounded persistent login-throttle rows", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-login-unknown-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    await auth.setupFirstOwner({ username:"owner.known", displayName:"Owner", password:"OwnerKnownPassword123!" });
    for (let attempt = 0; attempt < 10; attempt++) {
      await assert.rejects(auth.login({ username:`unknown-${attempt}`, password:"WrongPassword123!" }), /incorrect/i);
    }
    assert.equal(database.db.prepare("SELECT COUNT(*) AS count FROM login_attempts").get().count, 0);
  } finally {
    database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});
