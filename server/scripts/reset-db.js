/* ==========================================================
   Put the sample products back (admin accounts are kept)
   npm run reset-db
   ========================================================== */

const products = require("../models/products");

const count = products.resetToSeed();
console.log(`Products reset: ${count} sample products loaded.`);
