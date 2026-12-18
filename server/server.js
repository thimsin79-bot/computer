/* ==========================================================
   Nova store — web server
   Start:  npm start      (or  npm run dev  to restart on changes)
   Open:   http://localhost:3000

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
     /admin/backup /admin/account /admin/login
   API
     /api/products     products   (routes/products.js)
     /api/auth         admin login (routes/auth.js)
   ========================================================== */

const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const compression = require("compression");

const config = require("./config");
const products = require("./models/products");
const users = require("./models/users");
const { loadUser } = require("./middleware/auth");
const { serveBundle, sendShell, buildAll } = require("./render");

/* ---- First start: sample products + admin account ---- */
const seeded = products.seedIfEmpty();
if (seeded) console.log(`Added ${seeded} sample products to the database.`);

if (users.count() === 0) {
  const password = config.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");
  users.setPassword(config.ADMIN_USER, password);
  console.log("\nCreated admin account");
  console.log(`  username: ${config.ADMIN_USER}`);
  console.log(config.ADMIN_PASSWORD ? "  password: (from ADMIN_PASSWORD in .env)" : `  password: ${password}   <- save this now`);
  console.log("  change it any time: npm run set-password -- admin NEW_PASSWORD\n");
}
users.deleteExpiredSessions();
buildAll(); // build CSS/JS bundles now, so the first visitor doesn't wait

/* ---- App ---- */
const app = express();
app.disable("x-powered-by");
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

app.use(express.json({ limit: "1mb" }));
app.use(loadUser);

/* ---- API ---- */
app.use("/api/auth", require("./routes/auth"));
app.use("/api/products", require("./routes/products"));
app.use("/api", (req, res) => res.status(404).json({ error: "Unknown API route" }));

/* ---- Store: one page shell for every store URL ---- */
const SITE = "Nova";

/** Store shell with the product list built in */
const store = (res, status, title, description) => sendShell(res, {
  app: "store", status, title, description,
  data: { products: products.list() },
});

app.get("/", (req, res) => store(res, 200, `Laptops · ${SITE}`,
  "Laptops from Acer, ASUS, Dell, HP, Lenovo, AOC and MSI with official warranty."));

app.get("/desktops", (req, res) => store(res, 200, `Desktops · ${SITE}`,
  "Towers, mini PCs and all-in-one desktops with official warranty."));

app.get("/deals", (req, res) => store(res, 200, `Deals · ${SITE}`, "Laptops and desktops on sale."));

app.get("/search", (req, res) => store(res, 200, `Search · ${SITE}`, "Search laptops and desktops."));

app.get("/product/:code", (req, res) => {
  const p = products.getByCode(req.params.code);
  if (!p) return store(res, 404, `Product not found · ${SITE}`, "This product doesn't exist.");
  store(res, 200, `${p.brand} ${p.name} · ${SITE}`,
    `${p.brand} ${p.name}: ${p.cpu}, ${p.ram}, ${p.storage}, ${p.screen}. ${p.price}.`);
});

/* ---- Admin: one page shell for every /admin URL ----
   A logged-in admin gets their user and the products built in, so views
   draw at once. Never cached: it holds private data. */
app.get(/^\/admin(\/.*)?$/, (req, res) => {
  sendShell(res, {
    app: "admin",
    title: `Admin · ${SITE}`,
    data: req.user ? { user: req.user, products: products.list() } : { user: null },
    cache: "no-store",
  });
});

/* ---- Files ---- */
app.get("/assets/build/:file", serveBundle);
app.get(["/index.html", "/admin.html"], (req, res) => res.redirect(301, req.path === "/admin.html" ? "/admin" : "/"));
app.use(express.static(config.PUBLIC_DIR, { index: false, maxAge: "1h" }));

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
  res.status(500).json({ error: "Something went wrong on the server" });
});

/* ---- Start ---- */
if (require.main === module) {
  app.listen(config.PORT, () => {
    console.log(`Nova store running at http://localhost:${config.PORT}`);
    console.log(`Admin:                http://localhost:${config.PORT}/admin`);
  });
}

module.exports = app;
