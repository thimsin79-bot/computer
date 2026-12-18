/* ==========================================================
   Users model — admin accounts, passwords and login sessions
   Passwords are hashed with scrypt; sessions store only a hash
   of the random token the browser keeps in its cookie.
   ========================================================== */

const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { query } = require("../db");

const scrypt = promisify(crypto.scrypt); // async: doesn't block other requests

/* ---- Passwords ---- */

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

async function checkPassword(password, stored) {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const test = await scrypt(password, salt, 64);
  const saved = Buffer.from(hash, "hex");
  return saved.length === test.length && crypto.timingSafeEqual(test, saved);
}

/* ---- Users ---- */

async function count() {
  return (await query("SELECT COUNT(*)::int AS n FROM users"))[0].n;
}

async function findByName(username) {
  return (await query("SELECT * FROM users WHERE lower(username) = lower($1)", [username]))[0] || null;
}

/** Create a user, or change the password if the user exists */
async function setPassword(username, password) {
  const hash = await hashPassword(password);
  const user = await findByName(username);
  if (user) {
    await query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, user.id]);
    await query("DELETE FROM sessions WHERE user_id = $1", [user.id]); // log out everywhere
  } else {
    await query("INSERT INTO users (username, password_hash) VALUES ($1, $2)", [username, hash]);
  }
}

/** Every admin, oldest first (no password hashes) */
async function list() {
  const rows = await query("SELECT id, username, created_at FROM users ORDER BY id");
  return rows.map((u) => ({
    id: u.id,
    username: u.username,
    createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at),
  }));
}

/** Add an admin. Returns null if the username is taken. */
async function create(username, password) {
  if (await findByName(username)) return null;
  const hash = await hashPassword(password);
  try {
    const [user] = await query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username", [username, hash]);
    return user;
  } catch (err) {
    if (err.code === "23505") return null; // added by someone else at the same moment
    throw err;
  }
}

/** Set another admin's password and sign them out everywhere. False if no such admin. */
async function setPasswordById(id, password) {
  const hash = await hashPassword(password);
  const rows = await query("UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id", [hash, id]);
  await query("DELETE FROM sessions WHERE user_id = $1", [id]);
  return rows.length > 0;
}

/** Delete an admin (their sessions go too). False if no such admin. */
async function remove(id) {
  const rows = await query("DELETE FROM users WHERE id = $1 RETURNING id", [id]);
  return rows.length > 0;
}

/** Change a username. Returns false if the new name is taken by someone else. */
async function rename(id, username) {
  const other = await findByName(username);
  if (other && other.id !== id) return false;
  await query("UPDATE users SET username = $1 WHERE id = $2", [username, id]);
  return true;
}

/** Username + password → user, or null */
async function verify(username, password) {
  const user = await findByName(username);
  if (!user || !(await checkPassword(password, user.password_hash))) return null;
  return { id: user.id, username: user.username };
}

/* ---- Sessions ---- */

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");

/** Start a session; returns the token for the cookie */
async function createSession(userId, days) {
  const token = crypto.randomBytes(32).toString("hex");
  await query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [sha256(token), userId, Date.now() + days * 86400000]);
  return token;
}

/** Token from cookie → user, or null if missing or expired */
async function getSessionUser(token) {
  if (!token) return null;
  const [row] = await query(`
    SELECT users.id, users.username, sessions.expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = $1`, [sha256(token)]);

  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await deleteSession(token);
    return null;
  }
  return { id: row.id, username: row.username };
}

async function deleteSession(token) {
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
}

async function deleteExpiredSessions() {
  await query("DELETE FROM sessions WHERE expires_at < $1", [Date.now()]);
}

module.exports = { count, list, findByName, create, setPassword, setPasswordById, rename, remove, verify, createSession, getSessionUser, deleteSession, deleteExpiredSessions };
