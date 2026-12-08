-- Optional, additive profile features; existing guilds start with the default shield.
CREATE TABLE IF NOT EXISTS account_guild_profiles (
  guild_id INTEGER PRIMARY KEY REFERENCES account_guilds(id) ON DELETE CASCADE,
  crest TEXT NOT NULL CHECK(crest IN ('slot-1','slot-2','slot-3','slot-4','slot-5','slot-6','slot-7','slot-8','slot-9','slot-10','slot-11','slot-12'))
);
