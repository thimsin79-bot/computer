/* ==========================================================
   Products model — every SQL query for the products table
   ========================================================== */

const { db, transaction } = require("../db");
const seed = require("../data/seed-products.json");

const COLUMNS = ["code", "category", "brand", "name", "form", "cpu", "ram", "storage",
                 "screen", "gpu", "os", "weight", "warranty", "price", "was"];

/** Database row → product object (no id, no empty fields) */
function toProduct(row) {
  if (!row) return null;
  const p = {};
  for (const col of COLUMNS) {
    if (row[col] != null) p[col] = row[col];
  }
  p.updatedAt = row.updated_at;
  return p;
}

/** Product object → named parameters for SQL (missing fields become NULL) */
function toParams(p) {
  const params = {};
  for (const col of COLUMNS) params[col] = p[col] ?? null;
  return params;
}

/* ---- Read ---- */

/** List products. Filters are optional: { category, brand, q } */
function list({ category, brand, q } = {}) {
  const where = [];
  const params = {};

  if (category) { where.push("category = :category"); params.category = category; }
  if (brand)    { where.push("brand = :brand COLLATE NOCASE"); params.brand = brand; }
  if (q) {
    where.push(`(name LIKE :q OR brand LIKE :q OR code LIKE :q OR cpu LIKE :q
                 OR ram LIKE :q OR gpu LIKE :q OR screen LIKE :q)`);
    params.q = `%${q}%`;
  }

  const sql = `SELECT * FROM products
               ${where.length ? "WHERE " + where.join(" AND ") : ""}
               ORDER BY sort_order, id`;
  return db.prepare(sql).all(params).map(toProduct);
}

function getByCode(code) {
  return toProduct(db.prepare("SELECT * FROM products WHERE code = :code").get({ code }));
}

function exists(code) {
  return Boolean(db.prepare("SELECT 1 FROM products WHERE code = :code").get({ code }));
}

function count() {
  return db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
}

/* ---- Create ---- */

/** Insert a product. New products go to the top of the list. */
function create(p) {
  const first = db.prepare("SELECT COALESCE(MIN(sort_order), 0) AS n FROM products").get().n;
  db.prepare(`
    INSERT INTO products (${COLUMNS.join(", ")}, sort_order)
    VALUES (${COLUMNS.map((c) => ":" + c).join(", ")}, :sort_order)
  `).run({ ...toParams(p), sort_order: first - 1 });
  return getByCode(p.code);
}

/* ---- Update ---- */

/** Replace a product's fields. The code itself may change. */
function update(code, p) {
  const result = db.prepare(`
    UPDATE products
    SET ${COLUMNS.map((c) => `${c} = :${c}`).join(", ")}, updated_at = datetime('now')
    WHERE code = :old_code
  `).run({ ...toParams(p), old_code: code });
  return result.changes ? getByCode(p.code) : null;
}

/* ---- Delete ---- */

function remove(code) {
  const product = getByCode(code);
  if (!product) return null;
  db.prepare("DELETE FROM products WHERE code = :code").run({ code });
  return product;
}

/* ---- Bulk ---- */

/** Delete everything and insert this list, in order (all or nothing) */
function replaceAll(products) {
  return transaction(() => {
    db.exec("DELETE FROM products");
    const insert = db.prepare(`
      INSERT INTO products (${COLUMNS.join(", ")}, sort_order)
      VALUES (${COLUMNS.map((c) => ":" + c).join(", ")}, :sort_order)
    `);
    products.forEach((p, i) => insert.run({ ...toParams(p), sort_order: i }));
    return products.length;
  });
}

/** Put the sample catalogue back */
function resetToSeed() {
  return replaceAll(seed);
}

/** Fill an empty database with the sample catalogue */
function seedIfEmpty() {
  if (count() === 0) return resetToSeed();
  return 0;
}

module.exports = { list, getByCode, exists, count, create, update, remove, replaceAll, resetToSeed, seedIfEmpty };
