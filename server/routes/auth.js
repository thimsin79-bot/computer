/* ==========================================================
   Auth routes — /api/auth
     POST /login    { username, password }
     POST /logout
     GET  /me       who is logged in
     PUT  /password { current, next }  change your password
   ========================================================== */

const express = require("express");
const users = require("../models/users");
const { SESSION_DAYS } = require("../config");
const { setSessionCookie, clearSessionCookie, requireAdmin } = require("../middleware/auth");

const router = express.Router();

/* Slow down password guessing: 5 failed tries per 15 minutes per IP */
const LIMIT = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map(); // ip → { count, since }

function tooManyTries(ip) {
  const f = failures.get(ip);
  if (!f) return false;
  if (Date.now() - f.since > WINDOW_MS) {
    failures.delete(ip);
    return false;
  }
  return f.count >= LIMIT;
}

function recordFailure(ip) {
  const f = failures.get(ip) || { count: 0, since: Date.now() };
  f.count += 1;
  failures.set(ip, f);
}

router.post("/login", async (req, res) => {
  if (tooManyTries(req.ip)) {
    return res.status(429).json({ error: "Too many tries. Wait 15 minutes and try again." });
  }

  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const user = username && password ? await users.verify(username, password) : null;

  if (!user) {
    recordFailure(req.ip);
    return res.status(401).json({ error: "Wrong username or password" });
  }

  failures.delete(req.ip);
  setSessionCookie(res, await users.createSession(user.id, SESSION_DAYS));
  res.json({ user });
});

router.post("/logout", async (req, res) => {
  await users.deleteSession(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get("/me", (req, res) => {
  if (!req.user) return res.status(401).json({ error: "Not logged in" });
  res.json({ user: req.user });
});

/* Change your own password: { current, next }
   Signs out every other session, keeps this one logged in. */
router.put("/password", requireAdmin, async (req, res) => {
  const current = String(req.body?.current || "");
  const next = String(req.body?.next || "");
  const errors = {};

  if (!(await users.verify(req.user.username, current))) errors.current = "That isn't your current password";
  if (next.length < 8) errors.next = "Use at least 8 characters";
  else if (next.length > 200) errors.next = "Keep it under 200 characters";
  else if (next === current) errors.next = "Choose a different password";
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the form", errors });

  await users.setPassword(req.user.username, next);
  setSessionCookie(res, await users.createSession(req.user.id, SESSION_DAYS));
  res.json({ ok: true });
});

/* Change your own username: { username, current }
   Needs your current password. You stay logged in. */
router.put("/username", requireAdmin, async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const current = String(req.body?.current || "");
  const errors = {};

  if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
    errors.username = "Use 3–30 letters, digits, dots, dashes or underscores";
  } else if (username === req.user.username) {
    errors.username = "That is already your username";
  }
  if (!(await users.verify(req.user.username, current))) errors.current = "That isn't your current password";

  if (!errors.username && !errors.current && !(await users.rename(req.user.id, username))) {
    errors.username = "Another admin already uses this name";
  }
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the form", errors });

  res.json({ user: { id: req.user.id, username } });
});

module.exports = router;
