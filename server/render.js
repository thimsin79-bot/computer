/* ==========================================================
   Render — builds the two single-page apps: store and admin

   1. Bundles: for each app, joins every CSS file into one
      <app>.<hash>.css and its scripts into one <app>.<hash>.js.
      Fewer requests = faster page. The hash changes when a file
      changes, so browsers cache bundles for a year and still get
      updates at once.
   2. Shell: fills the app's HTML page with the bundle links, the
      page title and starting data (so the page draws without
      waiting for the API).

   Production builds once at start; otherwise it rebuilds on every page
   load, so edits in public/ show after a refresh.
   ========================================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { PUBLIC_DIR, TEMPLATES_DIR, IS_PRODUCTION } = require("./config");

/* The two apps. template: from server/templates/ (kept out of public/ so
   nobody gets the unfilled page). js: scripts in load order, from public/assets/js/ */
const APPS = {
  store: {
    template: "index.html",
    css: "assets/css/main.css",
    js: [
      "api.js", "utils.js", "templates.js", "cart.js", "ui.js", "router.js",
      "views/list.js", "views/product.js", "views/search.js", "views/not-found.js",
      "menu.js", "main.js",
    ],
  },
  admin: {
    template: "admin.html",
    css: "assets/css/admin.css",
    js: [
      "api.js", "utils.js", "templates.js", "ui.js", "router.js",
      "admin/core.js",
      "admin/views/login.js", "admin/views/dashboard.js", "admin/views/products.js",
      "admin/views/product-form.js", "admin/views/backup.js", "admin/views/users.js", "admin/views/settings.js", "admin/views/account.js",
      "admin/views/not-found.js",
      "admin/main.js",
    ],
  },
};

const JS_DIR = path.join(PUBLIC_DIR, "assets/js");

/* ---- 1. Bundles ---- */

/** Read a CSS file and replace each @import with the imported file's content */
function inlineCss(file) {
  const css = fs.readFileSync(file, "utf8");
  return css.replace(/@import\s+url\(["']?([^"')]+)["']?\);?/g, (m, rel) =>
    `/* ${rel} */\n` + inlineCss(path.resolve(path.dirname(file), rel)));
}

function buildJs(files) {
  return files
    .map((f) => `/* ${f} */\n` + fs.readFileSync(path.join(JS_DIR, f), "utf8"))
    .join("\n;\n");
}

const hashOf = (text) => crypto.createHash("sha1").update(text).digest("hex").slice(0, 10);

function makeBundle(appName, ext, body) {
  const name = `${appName}.${hashOf(body)}.${ext}`;
  return { name, url: `/assets/build/${name}`, body, type: ext === "css" ? "text/css" : "text/javascript" };
}

const built = {}; // appName → { css, js }

function getBundles(appName) {
  if (!built[appName] || !IS_PRODUCTION) {
    const app = APPS[appName];
    built[appName] = {
      css: makeBundle(appName, "css", inlineCss(path.join(PUBLIC_DIR, app.css))),
      js: makeBundle(appName, "js", buildJs(app.js)),
    };
  }
  return built[appName];
}

function buildAll() {
  Object.keys(APPS).forEach(getBundles);
}

/** Express handler for /assets/build/:file */
function serveBundle(req, res, next) {
  for (const appName of Object.keys(APPS)) {
    const { css, js } = getBundles(appName);
    const bundle = [css, js].find((b) => b.name === req.params.file);
    if (bundle) {
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      return res.type(bundle.type).send(bundle.body);
    }
  }
  next();
}


/* ---- 2. Shell ---- */

const templates = {};

function getTemplate(appName) {
  if (!templates[appName] || !IS_PRODUCTION) {
    templates[appName] = fs.readFileSync(path.join(TEMPLATES_DIR, APPS[appName].template), "utf8");
  }
  return templates[appName];
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** JSON that is safe inside a <script> tag */
const safeJson = (data) => JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "");

/**
 * Send an app's page shell.
 *   app:         "store" | "admin"
 *   status:      HTTP status
 *   title, description: for this URL
 *   data:        starting data, available as window.__NOVA__
 *   cache:       Cache-Control value (default "no-cache")
 */
function sendShell(res, { app, status = 200, title, description = "", data = {}, cache = "no-cache" }) {
  const { css, js } = getBundles(app);

  const html = getTemplate(app)
    .replace("{{TITLE}}", escapeHtml(title))
    .replace("{{DESCRIPTION}}", escapeHtml(description))
    .replace("{{CSS}}", `<link rel="stylesheet" href="${css.url}">`)
    .replace("{{DATA}}", `<script>window.__NOVA__=${safeJson(data)}</script>`)
    .replace("{{JS}}", `<script src="${js.url}" defer></script>`);

  res.status(status).set("Cache-Control", cache).type("html").send(html);
}

module.exports = { serveBundle, sendShell, buildAll };
