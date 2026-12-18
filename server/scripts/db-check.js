/* ==========================================================
   Check the database connection and get it ready
   npm run db:check

   Uses DATABASE_URL from .env (your Neon connection string),
   or the local PGlite database when it is empty.
   Creates the tables, sample products and first admin if missing.
   ========================================================== */

const config = require("../config");
const db = require("../db");
const { ensureReady } = require("../setup");
const products = require("../models/products");
const users = require("../models/users");

/** "postgres://user:pass@host/db" → "host/db" (no user or password) */
function where(url) {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname}`;
  } catch {
    return "(the connection string is not a valid URL)";
  }
}

(async () => {
  if (config.DATABASE_URL) {
    console.log(`Connecting to ${where(config.DATABASE_URL)} (from ${config.DATABASE_URL_NAME}) …`);
  } else {
    console.log(`DATABASE_URL is empty: using the local database in ${config.PGLITE_DIR}`);
    console.log("To use Neon, paste its connection string into DATABASE_URL in .env\n");
  }

  const started = Date.now();
  const [{ version }] = await db.query("SELECT version()");
  console.log(`Connected in ${Date.now() - started} ms: ${version.split(",")[0]}`);

  await ensureReady();
  console.log(`Tables ready. Products: ${await products.count()}. Admin accounts: ${await users.count()}.`);
  console.log("\nAll good.");
  await db.close();
})().catch(async (err) => {
  console.error(`\nCould not use the database: ${[err.code, err.message].filter(Boolean).join(": ")}`);
  const hints = {
    "28P01": "Wrong user or password: copy the connection string from Neon again.",
    ENOTFOUND: "Host not found: check the connection string, and your internet connection.",
    ETIMEDOUT: "Timed out: the Neon database may be waking up. Try again in a few seconds.",
    "3D000": "That database name doesn't exist in Neon: check the part after the last /.",
  };
  if (hints[err.code]) console.error(hints[err.code]);
  await db.close().catch(() => {});
  process.exit(1);
});
