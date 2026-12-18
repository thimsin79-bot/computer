/* ==========================================================
   Setup — gets the database ready before the first request
   1. creates the tables (if missing)
   2. adds the sample products (if the table is empty)
   3. creates the first admin (if there are no admins)

   On Vercel there is no "start", so every new server instance runs
   this once, on its first request. All steps are safe to repeat.
   ========================================================== */

const crypto = require("node:crypto");
const config = require("./config");
const db = require("./db");
const SCHEMA = require("./schema");
const products = require("./models/products");
const users = require("./models/users");

let ready = null;
let step = "";  // the setup step running now (shown on /api/health if it fails)

async function createTables() {
  try {
    await db.exec(SCHEMA);
  } catch (err) {
    // Two new instances creating tables at the same moment: the other one won
    if (err.code === "23505" || err.code === "42P07") await db.exec(SCHEMA);
    else throw err;
  }
}

async function createFirstAdmin() {
  if ((await users.count()) > 0) return;

  const password = config.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");
  try {
    await users.setPassword(config.ADMIN_USER, password);
  } catch (err) {
    if (err.code === "23505") return; // another instance just created it
    throw err;
  }

  console.log("\nCreated admin account");
  console.log(`  username: ${config.ADMIN_USER}`);
  console.log(config.ADMIN_PASSWORD
    ? "  password: (from ADMIN_PASSWORD)"
    : `  password: ${password}   <- save this now`);
  console.log("  change it any time on /admin/account\n");
}

async function addSampleProducts() {
  try {
    const seeded = await products.seedIfEmpty();
    if (seeded) console.log(`Added ${seeded} sample products to the database.`);
  } catch (err) {
    if (err.code !== "23505") throw err; // another instance added them at the same moment
  }
}

async function init() {
  step = "connect";        await db.query("SELECT 1");
  step = "create tables";  await createTables();
  step = "sample products"; await addSampleProducts();
  step = "first admin";    await createFirstAdmin();
  step = "old sessions";   await users.deleteExpiredSessions();
  step = "";
}

/** Resolves when the database is ready. Runs setup only once per instance. */
function ensureReady() {
  if (!ready) {
    ready = init().catch((err) => {
      ready = null; // try again on the next request
      err.setupStep = step;
      console.error(`Database setup failed at "${step}":`, err);
      throw err;
    });
  }
  return ready;
}

module.exports = { ensureReady };
