/* ==========================================================
   Products model — every SQL query for the products table
   ========================================================== */

const { query, transaction } = require("../db");
const seed = require("../data/seed-products.json");

const COLUMNS = ["code", "category", "brand", "name", "form", "cpu", "ram", "storage",
                 "screen", "gpu", "os", "weight", "warranty", "price", "was"];
const COLS = COLUMNS.join(", ");

/** Database row → product object (no id, no empty fields) */
function toProduct(row) {
  if (!row) return null;
  const p = {};
  for (const col of COLUMNS) {
    if (row[col] != null) p[col] = row[col];
  }
  const updated = row.updated_at;
  p.updatedAt = updated instanceof Date ? updated.toISOString() : String(updated);
  return p;
}

/** Product → values in COLUMNS order (missing fields become NULL) */
const valuesOf = (p) => COLUMNS.map((c) => p[c] ?? null);

/** "$1, $2, …" starting at a given number */
const placeholders = (count, start = 1) =>
  Array.from({ length: count }, (_, i) => "$" + (start + i)).join(", ");

/** Text for ILIKE, with its own wildcards switched off */
const likeText = (text) => "%" + text.replace(/[\\%_]/g, "\\$&") + "%";

/* ---- Read ---- */

/** List products. Filters are optional: { category, brand, q } */
async function list({ category, brand, q } = {}) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll("?", "$" + params.length));
  };

  if (category) add("category = ?", category);
  if (brand) add("lower(brand) = lower(?)", brand);
  if (q) add(`(name ILIKE ? OR brand ILIKE ? OR code ILIKE ? OR cpu ILIKE ?
               OR ram ILIKE ? OR gpu ILIKE ? OR screen ILIKE ?)`, likeText(q));

  const rows = await query(
    `SELECT * FROM products ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY sort_order, id`,
    params);
  return rows.map(toProduct);
}

async function getByCode(code) {
  const rows = await query("SELECT * FROM products WHERE lower(code) = lower($1)", [code]);
  return toProduct(rows[0]);
}

async function exists(code) {
  const rows = await query("SELECT 1 FROM products WHERE lower(code) = lower($1)", [code]);
  return rows.length > 0;
}

async function count() {
  const rows = await query("SELECT COUNT(*)::int AS n FROM products");
  return rows[0].n;
}

/* ---- Create ---- */

/** Insert a product. New products go to the top of the list. */
async function create(p) {
  const rows = await query(`
    INSERT INTO products (${COLS}, sort_order)
    VALUES (${placeholders(COLUMNS.length)},
            (SELECT COALESCE(MIN(sort_order), 0) - 1 FROM products))
    RETURNING *`, valuesOf(p));
  return toProduct(rows[0]);
}

/* ---- Update ---- */

/** Replace a product's fields. The code itself may change. */
async function update(code, p) {
  const sets = COLUMNS.map((c, i) => `${c} = $${i + 1}`).join(", ");
  const rows = await query(`
    UPDATE products SET ${sets}, updated_at = now()
    WHERE lower(code) = lower($${COLUMNS.length + 1})
    RETURNING *`, [...valuesOf(p), code]);
  return toProduct(rows[0]);
}

/* ---- Delete ---- */

/** Delete a product; returns it (for undo), or null if it wasn't there */
async function remove(code) {
  const rows = await query("DELETE FROM products WHERE lower(code) = lower($1) RETURNING *", [code]);
  return toProduct(rows[0]);
}

/* ---- Bulk ---- */

/** Delete everything and insert this list, in order (all or nothing) */
async function replaceAll(products) {
  return transaction(async (tx) => {
    await tx.query("DELETE FROM products");
    if (!products.length) return 0;

    // One INSERT with a row per product: one round trip to the database
    const per = COLUMNS.length + 1;
    const rows = products.map((_, i) => `(${placeholders(per, i * per + 1)})`).join(",\n");
    const params = products.flatMap((p, i) => [...valuesOf(p), i]);
    await tx.query(`INSERT INTO products (${COLS}, sort_order) VALUES ${rows}`, params);
    return products.length;
  });
}

/** Put the sample catalogue back */
function resetToSeed() {
  return replaceAll(seed);
}

/** Fill an empty database with the sample catalogue */
async function seedIfEmpty() {
  return (await count()) === 0 ? resetToSeed() : 0;
}

module.exports = { list, getByCode, exists, count, create, update, remove, replaceAll, resetToSeed, seedIfEmpty };
