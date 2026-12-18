/* ==========================================================
   Create an admin, or change an admin's password
   npm run set-password -- USERNAME NEW_PASSWORD
   Uses DATABASE_URL from .env (Neon), or the local PGlite database.
   ========================================================== */

const { ensureReady } = require("../setup");
const users = require("../models/users");
const db = require("../db");

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  console.log("Usage: npm run set-password -- USERNAME NEW_PASSWORD");
  process.exit(1);
}
if (password.length < 8) {
  console.log("Use a password of at least 8 characters.");
  process.exit(1);
}

(async () => {
  await ensureReady();
  await users.setPassword(username, password);
  console.log(`Password set for "${username}". Existing logins for this user were signed out.`);
  await db.close();
})().catch((err) => { console.error(err.message); process.exit(1); });
