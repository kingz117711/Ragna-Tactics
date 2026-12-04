-- Apply to a staging D1 after schema.sql, then deploy the Worker to staging.
-- Additive only: all existing accounts, sessions and saves stay untouched.
CREATE TABLE IF NOT EXISTS account_guilds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS account_guild_members (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  guild_id INTEGER NOT NULL REFERENCES account_guilds(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_guild_members_guild ON account_guild_members(guild_id);

CREATE TABLE IF NOT EXISTS account_guild_invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id INTEGER NOT NULL REFERENCES account_guilds(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  UNIQUE (guild_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS idx_account_guild_invites_recipient ON account_guild_invites(recipient_id);
