-- Additive, no history or backfill. Deploy before enabling the default-off flag.
CREATE TABLE IF NOT EXISTS owner_login_metadata (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  last_password_login_ms INTEGER NOT NULL CHECK(last_password_login_ms >= 0)
);
