/* ==========================================================
   Config — settings from .env, with defaults
   ========================================================== */

const path = require("node:path");

const ROOT = path.join(__dirname, "..");

module.exports = {
  ROOT,
  PUBLIC_DIR: path.join(ROOT, "public"),
  PORT: Number(process.env.PORT) || 3000,
  DB_PATH: path.resolve(ROOT, process.env.DB_PATH || "data/nova.db"),
  ADMIN_USER: process.env.ADMIN_USER || "admin",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  SESSION_DAYS: Number(process.env.SESSION_DAYS) || 7,
  IS_PRODUCTION: process.env.NODE_ENV === "production",
};
