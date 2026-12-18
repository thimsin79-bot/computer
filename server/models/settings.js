/* ==========================================================
   Settings model — shop settings edited in admin
   Stored as key/value rows; social links use keys "social.<platform>".
   ========================================================== */

const { query, transaction } = require("../db");

/** Social platforms, in the order they are shown */
const SOCIAL_PLATFORMS = ["facebook", "instagram", "tiktok", "youtube", "telegram", "x"];

/** { facebook: "https://…", … } — only platforms with a link */
async function getSocial() {
  const rows = await query("SELECT key, value FROM settings WHERE key LIKE 'social.%'");
  const found = Object.fromEntries(rows.map((r) => [r.key.slice(7), r.value]));
  const social = {};
  for (const p of SOCIAL_PLATFORMS) if (found[p]) social[p] = found[p];
  return social;
}

/** Save every platform at once: a link sets it, "" removes it */
async function setSocial(links) {
  await transaction(async (tx) => {
    for (const p of SOCIAL_PLATFORMS) {
      const url = links[p] || "";
      if (url) {
        await tx.query(`
          INSERT INTO settings (key, value) VALUES ($1, $2)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, ["social." + p, url]);
      } else {
        await tx.query("DELETE FROM settings WHERE key = $1", ["social." + p]);
      }
    }
  });
  return getSocial();
}

module.exports = { SOCIAL_PLATFORMS, getSocial, setSocial };
