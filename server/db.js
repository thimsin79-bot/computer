/* ==========================================================
   Database — one Postgres connection for the whole server

   DATABASE_URL set  → Neon (or any Postgres) through the "pg" driver
   DATABASE_URL empty → PGlite: real Postgres running inside Node,
                        saved in data/pglite. Nothing to install.

   Everything else uses:
     await query(sql, params)   → array of rows   ($1, $2 … placeholders)
     await exec(sql)            → runs several statements (schema)
     await transaction(async (tx) => { await tx.query(...) })
   ========================================================== */

const fs = require("node:fs");
const config = require("./config");

let clientPromise = null;

async function createPostgres() {
  const { Pool } = require("pg");
  const pool = new Pool({
    // Neon gives sslmode=require; pg already treats it as verify-full (full
    // certificate check) and warns about it, so ask for verify-full outright.
    connectionString: config.DATABASE_URL.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full"),
    max: 5,                  // serverless: keep few connections per instance
    idleTimeoutMillis: 10000,
  });
  // Neon closes idle connections; without this listener that would crash the server
  pool.on("error", (err) => console.error("Postgres connection closed:", err.message));

  return {
    kind: "postgres",
    query: async (sql, params) => (await pool.query(sql, params)).rows,
    exec: (sql) => pool.query(sql),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({ query: async (s, p) => (await client.query(s, p)).rows });
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function createPglite() {
  if (config.ON_VERCEL) {
    throw new Error("DATABASE_URL is not set. On Vercel, add a Neon database (Storage tab) or set DATABASE_URL.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = config.PGLITE_DIR;
  if (!dir.startsWith("memory://")) fs.mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir);

  return {
    kind: "pglite",
    query: async (sql, params) => (await pg.query(sql, params)).rows,
    exec: (sql) => pg.exec(sql),
    transaction: (fn) => pg.transaction((tx) => fn({ query: async (s, p) => (await tx.query(s, p)).rows })),
    close: () => pg.close(),
  };
}

function getClient() {
  if (!clientPromise) {
    clientPromise = (config.DATABASE_URL ? createPostgres() : createPglite())
      .catch((err) => {
        clientPromise = null; // try again on the next request
        throw err;
      });
  }
  return clientPromise;
}

async function query(sql, params = []) {
  return (await getClient()).query(sql, params);
}

async function exec(sql) {
  return (await getClient()).exec(sql);
}

async function transaction(fn) {
  return (await getClient()).transaction(fn);
}

/** Which database is in use: "postgres" or "pglite" */
async function kind() {
  return (await getClient()).kind;
}

async function close() {
  if (!clientPromise) return;
  const client = await clientPromise;
  clientPromise = null;
  await client.close();
}

module.exports = { query, exec, transaction, kind, close };
