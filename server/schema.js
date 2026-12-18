/* ==========================================================
   Schema — Postgres tables (Neon online, PGlite locally)
   Run by server/setup.js on start; safe to run again.
   ========================================================== */

module.exports = `
-- Products shown on the store and managed in admin
CREATE TABLE IF NOT EXISTS products (
  id          SERIAL      PRIMARY KEY,
  code        TEXT        NOT NULL,
  category    TEXT        NOT NULL CHECK (category IN ('laptop', 'desktop')),
  brand       TEXT        NOT NULL,
  name        TEXT        NOT NULL,
  form        TEXT        CHECK (form IN ('Tower', 'Mini PC', 'All-in-One')),  -- desktops only
  cpu         TEXT        NOT NULL,
  ram         TEXT        NOT NULL,
  storage     TEXT        NOT NULL,
  screen      TEXT        NOT NULL,
  gpu         TEXT,
  os          TEXT        NOT NULL,
  weight      TEXT,                                                           -- laptops only
  warranty    TEXT,
  price       INTEGER     NOT NULL CHECK (price > 0),
  was         INTEGER     CHECK (was IS NULL OR was > price),                 -- old price when on sale
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Codes are unique whatever the letter case
CREATE UNIQUE INDEX IF NOT EXISTS products_code_key ON products (lower(code));
CREATE INDEX IF NOT EXISTS products_category_idx ON products (category, sort_order);

-- Admin accounts
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL      PRIMARY KEY,
  username       TEXT        NOT NULL,
  password_hash  TEXT        NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username));

-- Login sessions (the browser keeps only a random token in a cookie)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT    PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at  BIGINT  NOT NULL  -- milliseconds since 1970
);
-- Shop settings edited in admin (social media links …), one row per setting
CREATE TABLE IF NOT EXISTS settings (
  key         TEXT        PRIMARY KEY,
  value       TEXT        NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
