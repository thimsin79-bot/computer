/* ==========================================================
   API and page tests — run with:  npm test
   Uses Node's built-in test runner and a throwaway database,
   so your real data/nova.db is never touched.
   ========================================================== */

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// A fresh database in the temp folder, and a known admin password
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nova-test-"));
process.env.DB_PATH = path.join(TMP, "test.db");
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
  require("../server/db").db.close(); // Windows can't delete an open database
  fs.rmSync(TMP, { recursive: true, force: true });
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
  for (const url of ["/server/server.js", "/package.json", "/data/nova.db", "/.env.example"]) {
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
