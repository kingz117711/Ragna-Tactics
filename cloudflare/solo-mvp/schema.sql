-- Additive: disabling admission leaves all finished receipts and cloud saves intact.
CREATE TABLE IF NOT EXISTS solo_mvp_attempts (
  owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  generation INTEGER NOT NULL CHECK (generation > 0),
  id TEXT NOT NULL UNIQUE,
  seed INTEGER NOT NULL CHECK (seed > 0),
  roster TEXT NOT NULL,
  result TEXT,
  nonce TEXT UNIQUE,
  respawn_seconds INTEGER CHECK (respawn_seconds BETWEEN 900 AND 2700),
  finished_at INTEGER,
  PRIMARY KEY (owner, kind, generation)
);
