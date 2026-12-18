/* ==========================================================
   Admin accounts API — /api/users  (every route needs a login)
     GET    /                 list admins
     POST   /                 add one        { username, password }
     PUT    /:id/password     new password   { password }  (signs them out)
     DELETE /:id              delete one     (not yourself)
   Your own name and password are changed on /api/auth instead.
   ========================================================== */

const express = require("express");
const users = require("../models/users");
const { usernameError, passwordError } = require("../validate");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();
router.use(requireAdmin);

/** :id from the URL as a number, or null */
const idOf = (req) => (/^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null);
const notFound = (res) => res.status(404).json({ error: "That admin doesn't exist" });

router.get("/", async (req, res) => {
  const list = await users.list();
  res.json(list.map((u) => ({ ...u, you: u.id === req.user.id })));
});

router.post("/", async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const errors = {};
  if (usernameError(username)) errors.username = usernameError(username);
  if (passwordError(password)) errors.password = passwordError(password);
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the form", errors });

  const user = await users.create(username, password);
  if (!user) {
    return res.status(400).json({ error: "Check the form", errors: { username: "Another admin already uses this name" } });
  }
  res.status(201).json({ user });
});

router.put("/:id/password", async (req, res) => {
  const id = idOf(req);
  if (id === null) return notFound(res);
  if (id === req.user.id) {
    return res.status(400).json({ error: "Change your own password on the Account page" });
  }

  const password = String(req.body?.password || "");
  if (passwordError(password)) {
    return res.status(400).json({ error: passwordError(password), errors: { password: passwordError(password) } });
  }
  if (!(await users.setPasswordById(id, password))) return notFound(res);
  res.json({ ok: true });
});

router.delete("/:id", async (req, res) => {
  const id = idOf(req);
  if (id === null) return notFound(res);
  if (id === req.user.id) return res.status(400).json({ error: "You can't delete your own account" });
  if (!(await users.remove(id))) return notFound(res);
  res.json({ ok: true });
});

module.exports = router;
