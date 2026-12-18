/* ==========================================================
   Create an admin, or change an admin's password
   npm run set-password -- USERNAME NEW_PASSWORD
   ========================================================== */

const users = require("../models/users");

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  console.log("Usage: npm run set-password -- USERNAME NEW_PASSWORD");
  process.exit(1);
}
if (password.length < 8) {
  console.log("Use a password of at least 8 characters.");
  process.exit(1);
}

users.setPassword(username, password);
console.log(`Password set for "${username}". Existing logins for this user were signed out.`);
