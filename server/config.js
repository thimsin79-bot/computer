/* ==========================================================
   Config — settings from environment variables (.env locally,
   Project Settings → Environment Variables on Vercel)
   ========================================================== */

const path = require("node:path");

const ROOT = path.join(__dirname, "..");

/* Postgres connection string. Vercel's Neon integration names it DATABASE_URL,
   or e.g. STORAGE_DATABASE_URL if a prefix was chosen when connecting. */
function findDatabaseUrl() {
  const env = process.env;
  const names = ["DATABASE_URL", "POSTGRES_URL",
    ...Object.keys(env).filter((k) => /_(DATABASE_URL|POSTGRES_URL)$/.test(k)).sort()];
  const name = names.find((k) => env[k] && env[k].trim());
  if (!name) return { url: "", name: "" };

  // Accept the value as Neon shows it too: psql 'postgresql://…' or with quotes
  const raw = env[name].trim();
  const found = raw.match(/postgres(?:ql)?:\/\/[^\s'"]+/);
  return { url: found ? found[0] : raw, name };
}
const DB = findDatabaseUrl();

module.exports = {
  ROOT,
  PUBLIC_DIR: path.join(ROOT, "public"),
  TEMPLATES_DIR: path.join(__dirname, "templates"),
  PORT: Number(process.env.PORT) || 3000,

  // Postgres (Neon). Vercel's Neon integration sets DATABASE_URL.
  DATABASE_URL: DB.url,
  DATABASE_URL_NAME: DB.name, // which variable it came from (shown on /api/health)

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
