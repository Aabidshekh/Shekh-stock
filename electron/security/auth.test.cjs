const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../database/database.cjs");
const { createAuthService } = require("./auth.cjs");

test("owner can list and deactivate staff without exposing password hashes", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-auth-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES (?,?,?)")
      .run("shop-1", "Shop 1", "shop");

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

    const users = auth.listUsers(owner.token);
    assert.equal(users.length, 2);
    const staff = users.find(user => user.username === "staff.test");
    assert.ok(staff);
    assert.equal(staff.locationId, "shop-1");
    assert.equal(staff.isActive, true);
    assert.equal(Object.hasOwn(staff, "password_hash"), false);
    assert.equal(Object.hasOwn(staff, "passwordHash"), false);

    auth.deactivateStaff(owner.token, staff.id);
    assert.throws(() => auth.requireSession(staffLogin.token), /inactive/i);
    await assert.rejects(
      auth.login({ username: "staff.test", password: "StaffPassword123!" }),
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
