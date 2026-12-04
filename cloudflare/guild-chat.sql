-- Deploy guild.sql first. Additive; no World Chat or account changes.
CREATE TABLE IF NOT EXISTS account_guild_chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id INTEGER NOT NULL REFERENCES account_guilds(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 200),
  created_at INTEGER NOT NULL CHECK (created_at >= 0)
);
CREATE INDEX IF NOT EXISTS idx_account_guild_chat_recent
  ON account_guild_chat_messages(guild_id,id DESC);
CREATE INDEX IF NOT EXISTS idx_account_guild_chat_cooldown
  ON account_guild_chat_messages(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_guild_chat_expiry
  ON account_guild_chat_messages(created_at);
