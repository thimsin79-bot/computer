/* ==========================================================
   API and page tests — run with:  npm test
   Uses Node's built-in test runner and a throwaway in-memory
   Postgres (PGlite), so your real database is never touched.
   ========================================================== */

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
// A fresh database in the temp folder, and a known admin password
process.env.DATABASE_URL = "";
process.env.POSTGRES_URL = "";
process.env.PGLITE_DIR = "memory://";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASSWORD = "test-pass-123";

const app = require("../server/server");

let server;
let BASE;
let cookie = "";

/** Call the API; keeps the login cookie between calls */
async function call(method, url, body) {
  const res = await fetch(BASE + url, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0].endsWith("=") ? "" : setCookie.split(";")[0];
  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

const sample = {
  category: "laptop", brand: "Acer", name: "Test Book 14", code: "TST-0001",
  cpu: "Core 5", ram: "16GB", storage: "512GB SSD", screen: '14" FHD',
  os: "Windows 11 Home", price: 799, was: 899,
};

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  BASE = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await require("../server/db").close();
});

/* ---- Pages ---- */

test("store and admin pages load", async () => {
  for (const [url, status] of [["/", 200], ["/desktops", 200], ["/deals", 200], ["/search?q=dell", 200],
                               ["/product/LAL-0027", 200], ["/product/NOPE", 404], ["/nope", 404],
                               ["/admin", 200], ["/admin/products", 200]]) {
    const res = await fetch(BASE + url);
    assert.equal(res.status, status, url);
    const html = await res.text();
    assert.ok(!html.includes("{{"), `${url} has an unfilled placeholder`);
  }
});

test("private files are not served", async () => {
  for (const url of ["/server/server.js", "/package.json", "/server/templates/index.html", "/.env.example"]) {
    assert.equal((await fetch(BASE + url)).status, 404, url);
  }
});

test("bundles are cached for a year", async () => {
  const html = await (await fetch(BASE + "/")).text();
  const js = html.match(/\/assets\/build\/store\.\w+\.js/)[0];
  const res = await fetch(BASE + js);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /immutable/);
});

test("logged-out admin page holds no private data", async () => {
  const html = await (await fetch(BASE + "/admin")).text();
  assert.match(html, /window\.__NOVA__=\{"user":null\}/);
});

/* ---- Public API ---- */

test("list and filter products", async () => {
  assert.equal((await call("GET", "/api/products")).data.length, 49);
  assert.equal((await call("GET", "/api/products?category=desktop")).data.length, 18);
  assert.equal((await call("GET", "/api/products?q=rtx")).data.length, 1);
  assert.equal((await call("GET", "/api/products/lal-0027")).data.code, "LAL-0027");
  assert.equal((await call("GET", "/api/products/NOPE")).status, 404);
});

test("changes need a login", async () => {
  assert.equal((await call("POST", "/api/products", sample)).status, 401);
  assert.equal((await call("PUT", "/api/products/LAL-0027", sample)).status, 401);
  assert.equal((await call("DELETE", "/api/products/LAL-0027")).status, 401);
});

/* ---- Admin ---- */

test("login", async () => {
  assert.equal((await call("POST", "/api/auth/login", { username: "admin", password: "wrong" })).status, 401);
  const res = await call("POST", "/api/auth/login", { username: "admin", password: "test-pass-123" });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /HttpOnly/i);
  assert.equal((await call("GET", "/api/auth/me")).data.user.username, "admin");
});

test("create, update, delete a product", async () => {
  let res = await call("POST", "/api/products", { category: "laptop", price: -1, code: "bad code" });
  assert.equal(res.status, 400);
  assert.ok(res.data.errors.name && res.data.errors.code && res.data.errors.price);

  res = await call("POST", "/api/products", sample);
  assert.equal(res.status, 201);
  assert.equal((await call("POST", "/api/products", sample)).status, 400, "duplicate code");

  res = await call("PUT", "/api/products/TST-0001", { ...sample, code: "TST-0002", price: 749, was: "" });
  assert.equal(res.status, 200);
  assert.equal(res.data.price, 749);
  assert.equal(res.data.was, undefined);

  res = await call("DELETE", "/api/products/TST-0002");
  assert.equal(res.data.code, "TST-0002");
  assert.equal((await call("GET", "/api/products/TST-0002")).status, 404);
});

test("import and reset", async () => {
  assert.equal((await call("POST", "/api/products/import", { products: [sample, sample] })).status, 400);
  assert.equal((await call("POST", "/api/products/import", { products: [sample] })).data.count, 1);
  assert.equal((await call("GET", "/api/products")).data.length, 1);
  assert.equal((await call("POST", "/api/products/reset")).data.count, 49);
});

test("change username and password", async () => {
  assert.equal((await call("PUT", "/api/auth/username", { username: "boss", current: "wrong" })).status, 400);
  assert.equal((await call("PUT", "/api/auth/username", { username: "boss", current: "test-pass-123" })).status, 200);
  assert.equal((await call("PUT", "/api/auth/password", { current: "test-pass-123", next: "short" })).status, 400);
  assert.equal((await call("PUT", "/api/auth/password", { current: "test-pass-123", next: "new-pass-456" })).status, 200);
  assert.equal((await call("GET", "/api/auth/me")).data.user.username, "boss");

  await call("POST", "/api/auth/logout");
  assert.equal((await call("POST", "/api/auth/login", { username: "boss", password: "new-pass-456" })).status, 200);
});

test("logout ends the session", async () => {
  await call("POST", "/api/auth/logout");
  assert.equal((await call("POST", "/api/products", sample)).status, 401);
});

/* ---- Admin accounts ---- */

test("add, reset and delete admin users", async () => {
  // Needs a login
  const saved = cookie;
  cookie = "";
  assert.equal((await call("GET", "/api/users")).status, 401);
  cookie = saved;
  if (!cookie) {
    // Earlier tests renamed the admin to "boss" and logged out
    const login = await call("POST", "/api/auth/login", { username: "boss", password: "new-pass-456" });
    assert.equal(login.status, 200);
  }

  const list = await call("GET", "/api/users");
  assert.equal(list.status, 200);
  const me = list.data.find((u) => u.you);
  assert.ok(me, "the logged-in admin is marked as you");
  assert.ok(!("password_hash" in me) && !("passwordHash" in me), "no password hashes in the list");

  // Validation
  let r = await call("POST", "/api/users", { username: "x", password: "short" });
  assert.equal(r.status, 400);
  assert.ok(r.data.errors.username && r.data.errors.password);
  r = await call("POST", "/api/users", { username: me.username.toUpperCase(), password: "long-enough-1" });
  assert.equal(r.status, 400, "names are unique whatever the case");

  // Add, then the new admin can log in
  r = await call("POST", "/api/users", { username: "staff.one", password: "staff-pass-1" });
  assert.equal(r.status, 201);
  const id = r.data.user.id;
  const res = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "staff.one", password: "staff-pass-1" }) });
  assert.equal(res.status, 200);
  const staffCookie = res.headers.get("set-cookie").split(";")[0];

  // New password: the old one stops working and their session ends
  assert.equal((await call("PUT", `/api/users/${id}/password`, { password: "short" })).status, 400);
  assert.equal((await call("PUT", `/api/users/${id}/password`, { password: "staff-pass-2" })).status, 200);
  const me2 = await fetch(BASE + "/api/auth/me", { headers: { Cookie: staffCookie } });
  assert.equal(me2.status, 401, "their old session was ended");

  // Can't reset or delete yourself here
  assert.equal((await call("PUT", `/api/users/${me.id}/password`, { password: "whatever-123" })).status, 400);
  assert.equal((await call("DELETE", `/api/users/${me.id}`)).status, 400);

  // Delete
  assert.equal((await call("DELETE", `/api/users/${id}`)).status, 200);
  assert.equal((await call("DELETE", `/api/users/${id}`)).status, 404);
  assert.equal((await call("DELETE", `/api/users/abc`)).status, 404);
  assert.equal((await call("GET", "/api/users")).data.length, list.data.length);
});

/* ---- Settings: social links ---- */

test("social links: public read, admin save, shown on the store page", async () => {
  let r = await call("GET", "/api/settings");
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.social, {});

  const saved = cookie;
  cookie = "";
  assert.equal((await call("PUT", "/api/settings", { social: { facebook: "https://facebook.com/nova" } })).status, 401);
  cookie = saved || cookie;
  if (!cookie) {
    assert.equal((await call("POST", "/api/auth/login", { username: "boss", password: "new-pass-456" })).status, 200);
  }

  r = await call("PUT", "/api/settings", { social: { facebook: "javascript:alert(1)", x: "not a link at all" } });
  assert.equal(r.status, 400);
  assert.ok(r.data.errors.facebook && r.data.errors.x, "bad links are refused");

  r = await call("PUT", "/api/settings", { social: { facebook: "facebook.com/nova", telegram: "https://t.me/nova", tiktok: "" } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.social, { facebook: "https://facebook.com/nova", telegram: "https://t.me/nova" });

  const page = await (await fetch(BASE + "/")).text();
  assert.ok(page.includes('"social":{"facebook":"https://facebook.com/nova","telegram":"https://t.me/nova"}'),
    "store page has the links built in");

  // Clearing a box removes the link
  r = await call("PUT", "/api/settings", { social: { telegram: "https://t.me/nova" } });
  assert.deepEqual(r.data.social, { telegram: "https://t.me/nova" });
});
