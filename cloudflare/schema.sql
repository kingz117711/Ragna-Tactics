-- Ragna Tactics account + cloud-save schema (Cloudflare D1 / SQLite).
-- Apply once with:
--   wrangler d1 execute ragna-tactics-db --file=cloudflare/schema.sql
-- Safe to re-run: tables are created if missing.

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  is_gm         INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS saves (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot      INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
  envelope  TEXT NOT NULL,
  saved_at  INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot)
);

-- Also available as the standalone additive armory-checkpoint.sql migration.
CREATE TABLE IF NOT EXISTS armory_checkpoint_permits (
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
  checkpoint INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot),
  FOREIGN KEY (user_id, slot) REFERENCES saves(user_id, slot) ON DELETE CASCADE
);
