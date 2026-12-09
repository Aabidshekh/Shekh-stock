const crypto = require("node:crypto");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);
const { randomUUID } = crypto;

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const LOGIN_LOCK_MS = 60 * 1000;

async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 256) {
    throw new Error("Password must be 12 to 256 characters.");
  }
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

const DUMMY_PASSWORD_HASH = hashPassword("ShekhStockUnknownAccountDummyPassword!");

async function verifyPassword(password, stored) {
  if (typeof password !== "string" || password.length > 256 || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  try {
    const salt = Buffer.from(parts[1], "hex");
    const expected = Buffer.from(parts[2], "hex");
    const actual = await scrypt(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}

function createAuthService(db) {
  const sessions = new Map();
  const getLoginAttempt = db.prepare("SELECT failed_attempts, locked_until_ms FROM login_attempts WHERE user_id = ?");
  const recordLoginFailure = db.prepare(`INSERT INTO login_attempts(user_id,failed_attempts,locked_until_ms,updated_at)
    VALUES (?,1,0,CURRENT_TIMESTAMP)
    ON CONFLICT(user_id) DO UPDATE SET
      failed_attempts = CASE WHEN login_attempts.locked_until_ms > ? THEN login_attempts.failed_attempts
        WHEN login_attempts.locked_until_ms > 0 THEN 1
        ELSE MIN(login_attempts.failed_attempts + 1, 5) END,
      locked_until_ms = CASE WHEN login_attempts.locked_until_ms > ? THEN login_attempts.locked_until_ms
        WHEN login_attempts.locked_until_ms > 0 THEN 0
        WHEN login_attempts.failed_attempts + 1 >= 5 THEN ? ELSE 0 END,
      updated_at = CURRENT_TIMESTAMP`);
  const clearLoginAttempts = db.prepare("DELETE FROM login_attempts WHERE user_id = ?");
  const findUser = db.prepare(`
    SELECT id, username, display_name, password_hash, role, assigned_location_id,
           is_active, must_change_password
    FROM users WHERE username = ? COLLATE NOCASE
  `);
  const countUsers = db.prepare("SELECT COUNT(*) AS count FROM users");
  const insertUser = db.prepare(`
    INSERT INTO users(id, username, display_name, password_hash, role, assigned_location_id)
    VALUES (?, ?, ?, ?, 'owner', NULL)
  `);
  const insertFirstOwner = db.transaction((id, username, displayName, passwordHash) => {
    if (countUsers.get().count !== 0) throw new Error("Initial owner setup has already been completed.");
    insertUser.run(id, username, displayName, passwordHash);
  });

  async function setupFirstOwner({ username, displayName, password }) {
    if (countUsers.get().count !== 0) throw new Error("Initial owner setup has already been completed.");
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username || "")) throw new Error("Username must be 3–40 letters, numbers, dots, underscores or hyphens.");
    if (typeof displayName !== "string" || !displayName.trim()) throw new Error("Owner name is required.");
    const passwordHash = await hashPassword(password);
    insertFirstOwner(randomUUID(), username.trim(), displayName.trim(), passwordHash);
    return { success: true };
  }

  async function login({ username, password }) {
    const normalizedUsername = String(username || "").trim().slice(0, 40).toLowerCase();
    const user = findUser.get(normalizedUsername);
    const now = Date.now();
    const failure = user ? getLoginAttempt.get(user.id) : null;
    if (failure?.locked_until_ms > now) {
      const seconds = Math.ceil((failure.locked_until_ms - now) / 1000);
      throw new Error(`Too many failed sign-in attempts. Try again in ${seconds} seconds.`);
    }
    // Bound password input before scrypt and perform a dummy scrypt check for unknown
    // or inactive usernames so account existence is not trivially exposed by timing.
    const suppliedPassword = typeof password === "string" && password.length <= 256 ? password : "";
    const storedPasswordHash = user?.password_hash || await DUMMY_PASSWORD_HASH;
    const passwordMatches = await verifyPassword(suppliedPassword, storedPasswordHash);
    const valid = Boolean(user && user.is_active && passwordMatches);
    if (!valid) {
      if (user) {
        recordLoginFailure.run(user.id, now, now, now + LOGIN_LOCK_MS);
      }
      throw new Error("Username or password is incorrect.");
    }
    clearLoginAttempts.run(user.id);
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: user.role,
        locationId: user.assigned_location_id,
        mustChangePassword: Boolean(user.must_change_password)
      }
    };
  }

  function requireSession(token, { allowPasswordChange = false } = {}) {
    const session = sessions.get(token);
    if (!session || session.expiresAt <= Date.now()) {
      if (session) sessions.delete(token);
      throw new Error("Session expired. Please sign in again.");
    }
    const user = db.prepare("SELECT id, username, display_name, role, assigned_location_id, is_active, must_change_password FROM users WHERE id = ?").get(session.userId);
    if (!user || !user.is_active) {
      sessions.delete(token);
      throw new Error("This account is inactive.");
    }
    if (user.role === "staff" && user.must_change_password && !allowPasswordChange) {
      throw new Error("You must change your temporary password before using the shop workspace.");
    }
    return {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
      locationId: user.assigned_location_id
    };
  }

  function logout(token) { sessions.delete(token); }

  async function changePassword(token, currentPassword, newPassword) {
    const sessionUser = requireSession(token, { allowPasswordChange: true });
    const user = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(sessionUser.id);
    if (!(await verifyPassword(currentPassword, user.password_hash))) throw new Error("Current password is incorrect.");
    const passwordHash = await hashPassword(newPassword);
    // Password verification and hashing yield to the event loop. A logout, staff reset,
    // reassignment, or deactivation may revoke this session while hashing is in flight.
    // Re-check immediately before the synchronous database write to prevent stale-session commits.
    const currentSessionUser = requireSession(token, { allowPasswordChange: true });
    if (currentSessionUser.id !== sessionUser.id) throw new Error("Session expired. Please sign in again.");
    db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(passwordHash, sessionUser.id);
    for (const [activeToken, session] of sessions) {
      if (session.userId === sessionUser.id) sessions.delete(activeToken);
    }
    return { success: true, signInAgain: true };
  }

  function requireOwner(token) {
    const user = requireSession(token);
    if (user.role !== "owner") throw new Error("Owner permission is required.");
    return user;
  }

  async function createStaff(token, { username, displayName, password, locationId }) {
    requireOwner(token);
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username || "")) throw new Error("Invalid username.");
    if (typeof displayName !== "string" || !displayName.trim()) throw new Error("Staff name is required.");
    if (typeof password !== "string" || password.length < 12 || password.length > 256) throw new Error("Staff password must contain 12 to 256 characters.");
    const initialLocation = db.prepare("SELECT id FROM locations WHERE id = ? AND type = 'shop' AND is_active = 1").get(locationId);
    if (!initialLocation) throw new Error("Select a valid active shop.");
    const passwordHash = await hashPassword(password);
    // Hashing is asynchronous: re-check the owner session before committing.
    const owner = requireOwner(token);
    const createRecord = db.transaction(() => {
      const location = db.prepare("SELECT id FROM locations WHERE id = ? AND type = 'shop' AND is_active = 1").get(locationId);
      if (!location) throw new Error("Select a valid active shop.");
      db.prepare(`INSERT INTO users(id, username, display_name, password_hash, role, assigned_location_id)
        VALUES (?, ?, ?, ?, 'staff', ?)`).run(randomUUID(), username.trim(), displayName.trim(), passwordHash, locationId);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,details_json) VALUES (?,?,?,?,?)")
        .run(randomUUID(), owner.id, "staff_created", "user", JSON.stringify({ username: username.trim(), locationId }));
    });
    createRecord();
    return { success: true };
  }

  function listUsers(token) {
    requireOwner(token);
    return db.prepare(`
      SELECT id, username, display_name AS displayName, role,
             assigned_location_id AS locationId, is_active AS isActive,
             created_at AS createdAt
      FROM users
      ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END, display_name COLLATE NOCASE
    `).all().map(user => ({ ...user, isActive: Boolean(user.isActive) }));
  }

  async function resetStaffPassword(token, staffId, newPassword) {
    requireOwner(token);
    if (typeof staffId !== "string" || !staffId.trim()) throw new Error("Select a valid staff account.");
    const passwordHash = await hashPassword(newPassword);
    const owner = requireOwner(token);
    const resetRecord = db.transaction(() => {
      const staff = db.prepare("SELECT id, role FROM users WHERE id = ?").get(staffId);
      if (!staff || staff.role !== "staff") throw new Error("Only an existing staff account can be reset.");
      db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(passwordHash, staffId);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(randomUUID(), owner.id, "staff_password_reset", "user", staffId, JSON.stringify({ staffId }));
    });
    resetRecord();
    for (const [activeToken, session] of sessions) { if (session.userId === staffId) sessions.delete(activeToken); }
    return { success: true, mustChangePassword: true };
  }

  function assignStaffToShop(token, staffId, locationId) {
    const owner = requireOwner(token);
    if (typeof staffId !== "string" || !staffId.trim()) throw new Error("Select a valid staff account.");
    const reassignRecord = db.transaction(() => {
      const staff = db.prepare("SELECT id, role FROM users WHERE id = ?").get(staffId);
      if (!staff || staff.role !== "staff") throw new Error("Only an existing staff account can be reassigned.");
      const location = db.prepare("SELECT id FROM locations WHERE id = ? AND type = 'shop' AND is_active = 1").get(locationId);
      if (!location) throw new Error("Staff can be assigned only to an active shop.");
      db.prepare("UPDATE users SET assigned_location_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(locationId, staffId);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(randomUUID(), owner.id, "staff_shop_reassigned", "user", staffId, JSON.stringify({ staffId, locationId }));
    });
    reassignRecord();
    for (const [activeToken, session] of sessions) { if (session.userId === staffId) sessions.delete(activeToken); }
    return { success: true, locationId };
  }
  function deactivateStaff(token, staffId) {
    const owner = requireOwner(token);
    if (typeof staffId !== "string" || !staffId.trim()) throw new Error("Select a valid staff account.");
    const deactivateRecord = db.transaction(() => {
      const staff = db.prepare("SELECT id, role, is_active FROM users WHERE id = ?").get(staffId);
      if (!staff || staff.role !== "staff") throw new Error("Only an existing staff account can be deactivated.");
      if (!staff.is_active) return false;
      db.prepare("UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(staffId);
      db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
        .run(randomUUID(), owner.id, "staff_deactivated", "user", staffId, JSON.stringify({ staffId }));
      return true;
    });
    const changed = deactivateRecord();
    if (!changed) return { success: true, alreadyInactive: true };
    for (const [activeToken, session] of sessions) { if (session.userId === staffId) sessions.delete(activeToken); }
    return { success: true };
  }

  return { setupFirstOwner, login, requireSession, requireOwner, logout, changePassword, createStaff, listUsers, deactivateStaff, resetStaffPassword, assignStaffToShop };
}

module.exports = { createAuthService, hashPassword, verifyPassword };
