/* ==========================================================
   Config — settings from environment variables (.env locally,
   Project Settings → Environment Variables on Vercel)
   ========================================================== */

const path = require("node:path");

const ROOT = path.join(__dirname, "..");

module.exports = {
  ROOT,
  PUBLIC_DIR: path.join(ROOT, "public"),
  TEMPLATES_DIR: path.join(__dirname, "templates"),
  PORT: Number(process.env.PORT) || 3000,

  // Postgres (Neon). Vercel's Neon integration sets DATABASE_URL.
  DATABASE_URL: process.env.DATABASE_URL || process.env.POSTGRES_URL || "",

  // Without DATABASE_URL: an embedded Postgres (PGlite) saved in this folder.
  // "memory://" keeps it in memory only (used by the tests).
  PGLITE_DIR: process.env.PGLITE_DIR || path.join(ROOT, "data", "pglite"),

  ADMIN_USER: process.env.ADMIN_USER || "admin",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  SESSION_DAYS: Number(process.env.SESSION_DAYS) || 7,

  // Vercel is always production (Secure cookies, bundles built once)
  IS_PRODUCTION: process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL),
  ON_VERCEL: Boolean(process.env.VERCEL),
};
