/* ==========================================================
   Auth middleware — reads the session cookie, guards admin routes
   ========================================================== */

const users = require("../models/users");
const { SESSION_DAYS, IS_PRODUCTION } = require("../config");

const COOKIE = "nova_session";

/** Read one cookie from the request header */
function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,          // page scripts can't read it
    sameSite: "strict",      // not sent from other sites
    secure: IS_PRODUCTION,   // HTTPS only in production
    maxAge: SESSION_DAYS * 86400000,
    path: "/",
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { path: "/" });
}

/** Puts the logged-in user (or null) on req.user */
async function loadUser(req, res, next) {
  req.sessionToken = readCookie(req, COOKIE);
  req.user = await users.getSessionUser(req.sessionToken);
  next();
}

/** Stops the request unless an admin is logged in */
function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please log in" });
  next();
}

module.exports = { loadUser, requireAdmin, setSessionCookie, clearSessionCookie };
