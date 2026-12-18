-- ==========================================================
-- Nova store — database tables
-- Run automatically by server/db.js on every start (safe to repeat).
-- ==========================================================

-- Products shown on the store and managed in admin
CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  category    TEXT    NOT NULL CHECK (category IN ('laptop', 'desktop')),
  brand       TEXT    NOT NULL,
  name        TEXT    NOT NULL,
  form        TEXT    CHECK (form IN ('Tower', 'Mini PC', 'All-in-One')),  -- desktops only
  cpu         TEXT    NOT NULL,
  ram         TEXT    NOT NULL,
  storage     TEXT    NOT NULL,
  screen      TEXT    NOT NULL,
  gpu         TEXT,
  os          TEXT    NOT NULL,
  weight      TEXT,                                                       -- laptops only
  warranty    TEXT,
  price       INTEGER NOT NULL CHECK (price > 0),
  was         INTEGER CHECK (was IS NULL OR was > price),                 -- old price when on sale
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products (category, sort_order);

-- Admin accounts
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  username       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Login sessions (the browser keeps only a random token in a cookie)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT    PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL  -- milliseconds since 1970
);
