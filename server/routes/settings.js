/* ==========================================================
   Settings API — /api/settings
     GET  /   public: { social: { facebook: "https://…", … } }
     PUT  /   admin:  { social: { facebook: "…", … } }  ("" removes a link)
   ========================================================== */

const express = require("express");
const settings = require("../models/settings");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

/** Problem with a social link, or "" if it's fine. Empty is fine (no link). */
function linkError(url) {
  if (!url) return "";
  if (url.length > 300) return "Keep it under 300 characters";
  let u;
  try {
    u = new URL(url);
  } catch {
    return "Paste the full link, starting with https://";
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "Use a link that starts with https://";
  return "";
}

router.get("/", async (req, res) => {
  res.json({ social: await settings.getSocial() });
});

router.put("/", requireAdmin, async (req, res) => {
  const input = req.body?.social;
  if (!input || typeof input !== "object") {
    return res.status(400).json({ error: "Send { social: { facebook: \"https://…\", … } }" });
  }

  const clean = {};
  const errors = {};
  for (const p of settings.SOCIAL_PLATFORMS) {
    let url = String(input[p] ?? "").trim();
    if (url && !/^[a-z]+:\/\//i.test(url)) url = "https://" + url; // "facebook.com/nova" is fine too
    clean[p] = url;
    if (linkError(url)) errors[p] = linkError(url);
  }
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the links", errors });

  res.json({ social: await settings.setSocial(clean) });
});

module.exports = router;
