/* ==========================================================
   Put the sample products back (admin accounts are kept)
   npm run reset-db
   Uses DATABASE_URL from .env (Neon), or the local PGlite database.
   ========================================================== */

const { ensureReady } = require("../setup");
const products = require("../models/products");
const db = require("../db");

(async () => {
  await ensureReady();
  const count = await products.resetToSeed();
  console.log(`Products reset: ${count} sample products loaded.`);
  await db.close();
})().catch((err) => { console.error(err.message); process.exit(1); });
