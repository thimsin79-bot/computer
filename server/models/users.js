/* ==========================================================
   Users model — admin accounts, passwords and login sessions
   Passwords are hashed with scrypt; sessions store only a hash
   of the random token the browser keeps in its cookie.
   ========================================================== */

const crypto = require("node:crypto");
const { db } = require("../db");

/* ---- Passwords ---- */

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  const saved = Buffer.from(hash, "hex");
  return saved.length === test.length && crypto.timingSafeEqual(test, saved);
}

/* ---- Users ---- */

function count() {
  return db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
}

function findByName(username) {
  return db.prepare("SELECT * FROM users WHERE username = :username").get({ username });
}

/** Create a user, or change the password if the user exists */
function setPassword(username, password) {
  const hash = hashPassword(password);
  const user = findByName(username);
  if (user) {
    db.prepare("UPDATE users SET password_hash = :hash WHERE id = :id").run({ hash, id: user.id });
    db.prepare("DELETE FROM sessions WHERE user_id = :id").run({ id: user.id }); // log out everywhere
  } else {
    db.prepare("INSERT INTO users (username, password_hash) VALUES (:username, :hash)").run({ username, hash });
  }
}

/** Change a username. Returns false if the new name is taken by someone else. */
function rename(id, username) {
  const other = findByName(username);
  if (other && other.id !== id) return false;
  db.prepare("UPDATE users SET username = :username WHERE id = :id").run({ username, id });
  return true;
}

/** Username + password → user, or null */
function verify(username, password) {
  const user = findByName(username);
  if (!user || !checkPassword(password, user.password_hash)) return null;
  return { id: user.id, username: user.username };
}

/* ---- Sessions ---- */

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");

/** Start a session; returns the token for the cookie */
function createSession(userId, days) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at)
              VALUES (:token_hash, :user_id, :expires_at)`)
    .run({ token_hash: sha256(token), user_id: userId, expires_at: Date.now() + days * 86400000 });
  return token;
}

/** Token from cookie → user, or null if missing or expired */
function getSessionUser(token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT users.id, users.username, sessions.expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = :token_hash
  `).get({ token_hash: sha256(token) });

  if (!row) return null;
  if (row.expires_at < Date.now()) {
    deleteSession(token);
    return null;
  }
  return { id: row.id, username: row.username };
}

function deleteSession(token) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = :t").run({ t: sha256(token) });
}

function deleteExpiredSessions() {
  db.prepare("DELETE FROM sessions WHERE expires_at < :now").run({ now: Date.now() });
}

module.exports = { count, setPassword, rename, verify, createSession, getSessionUser, deleteSession, deleteExpiredSessions };
