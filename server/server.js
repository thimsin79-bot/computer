/* ==========================================================
   Nova store — web server
   Start:  npm start      (or  npm run dev  to restart on changes)
   Open:   http://localhost:3000
   Vercel: api/index.js loads this same app (see vercel.json)

   Store (one single page, views drawn in the browser)
     /                 laptops
     /desktops         desktops
     /deals            everything on sale
     /search?q=...     search both categories
     /product/CODE     one product
   Admin (a second single page, login required)
     /admin                     dashboard
     /admin/products            product table
     /admin/products/new        add (?from=CODE to copy)
     /admin/products/CODE/edit  edit
     /admin/users               admin accounts
     /admin/settings            social media links
     /admin/backup /admin/account /admin/login
   API
     /api/products     products   (routes/products.js)
     /api/auth         admin login (routes/auth.js)
     /api/users        admin accounts (routes/users.js)
     /api/settings     social links (routes/settings.js)
   ========================================================== */

const express = require("express");
const compression = require("compression");

const config = require("./config");
const products = require("./models/products");
const settings = require("./models/settings");
const { ensureReady } = require("./setup");
const { loadUser } = require("./middleware/auth");
const { serveBundle, sendShell, buildAll } = require("./render");

/* ---- App ---- */
const app = express();
app.disable("x-powered-by");
if (config.ON_VERCEL) app.set("trust proxy", true); // real visitor IP for the login limit
app.use(compression()); // gzip every text response

// Basic security headers
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
  });
  next();
});

/* ---- Files that need no database ---- */
app.get("/assets/build/:file", serveBundle);
app.get(["/index.html", "/admin.html"], (req, res) => res.redirect(301, req.path === "/admin.html" ? "/admin" : "/"));
app.use(express.static(config.PUBLIC_DIR, { index: false, maxAge: "1h" }));

/* ---- Health check: is the database working? ----
   Shows which setup step failed, never passwords or connection strings. */
const hideSecrets = (text) => String(text)
  .replace(/postgres(ql)?:\/\/\S+/gi, "postgres://…")
  .replace(/[\w.-]+\.(neon\.tech|vercel-storage\.com)/gi, "…");

app.get("/api/health", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const database = config.DATABASE_URL ? `postgres (from ${config.DATABASE_URL_NAME})`
    : config.ON_VERCEL ? "not set" : "local PGlite";
  try {
    await ensureReady();
    res.json({ ok: true, database, products: await products.count() });
  } catch (err) {
    res.status(503).json({
      ok: false, database, failedAt: err.setupStep || "connect",
      error: hideSecrets([err.code, err.message].filter(Boolean).join(": ")),
    });
  }
});

/* ---- Everything below needs the database ---- */
app.use(async (req, res, next) => {
  try {
    await ensureReady(); // tables, sample products, first admin (once per server)
  } catch (err) {
    err.databaseSetup = true;
    throw err;
  }
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use(loadUser);

/* ---- API ---- */
app.use("/api/auth", require("./routes/auth"));
app.use("/api/products", require("./routes/products"));
app.use("/api/users", require("./routes/users"));
app.use("/api/settings", require("./routes/settings"));
app.use("/api", (req, res) => res.status(404).json({ error: "Unknown API route" }));

/* ---- Store: one page shell for every store URL ---- */
const SITE = "Nova";

/** Store shell with the product list and social links built in */
const store = async (res, status, title, description) => {
  const [list, social] = await Promise.all([products.list(), settings.getSocial()]);
  sendShell(res, { app: "store", status, title, description, data: { products: list, social } });
};

app.get("/", (req, res) => store(res, 200, `Laptops · ${SITE}`,
  "Laptops from Acer, ASUS, Dell, HP, Lenovo, AOC and MSI with official warranty."));

app.get("/desktops", (req, res) => store(res, 200, `Desktops · ${SITE}`,
  "Towers, mini PCs and all-in-one desktops with official warranty."));

app.get("/deals", (req, res) => store(res, 200, `Deals · ${SITE}`, "Laptops and desktops on sale."));

app.get("/search", (req, res) => store(res, 200, `Search · ${SITE}`, "Search laptops and desktops."));

app.get("/product/:code", async (req, res) => {
  const p = await products.getByCode(req.params.code);
  if (!p) return store(res, 404, `Product not found · ${SITE}`, "This product doesn't exist.");
  store(res, 200, `${p.brand} ${p.name} · ${SITE}`,
    `${p.brand} ${p.name}: ${p.cpu}, ${p.ram}, ${p.storage}, ${p.screen}. ${p.price}.`);
});

/* ---- Admin: one page shell for every /admin URL ----
   A logged-in admin gets their user and the products built in, so views
   draw at once. Never cached: it holds private data. */
app.get(/^\/admin(\/.*)?$/, async (req, res) => {
  sendShell(res, {
    app: "admin",
    title: `Admin · ${SITE}`,
    data: req.user ? { user: req.user, products: await products.list() } : { user: null },
    cache: "no-store",
  });
});

/* ---- Anything else: the store's "not found" view ---- */
app.use((req, res) => store(res, 404, `Page not found · ${SITE}`, "Page not found."));

/* ---- Errors ---- */
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "The request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "The request is too large" });
  }
  console.error(err);
  if (err.databaseSetup) {
    return res.status(503).json({ error: "The database isn't ready. Open /api/health for details." });
  }
  res.status(500).json({ error: "Something went wrong on the server" });
});

/* ---- Start ---- */
if (require.main === module) {
  buildAll(); // build CSS/JS bundles now, so the first visitor doesn't wait
  ensureReady()
    .then(async () => console.log(`Database: ${(await require("./db").kind()) === "pglite"
      ? "local PGlite in " + config.PGLITE_DIR : "Postgres from DATABASE_URL"}`))
    .catch((err) => { console.error("Database setup failed:", err.message); process.exit(1); });

  app.listen(config.PORT, () => {
    console.log(`Nova store running at http://localhost:${config.PORT}`);
    console.log(`Admin:                http://localhost:${config.PORT}/admin`);
  });
}

module.exports = app;
