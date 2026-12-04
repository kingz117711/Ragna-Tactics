-- Additive schema for shared World Chat. Apply before enabling the Worker flag.
CREATE TABLE IF NOT EXISTS world_chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 200),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_world_chat_sender_time ON world_chat_messages (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_chat_created ON world_chat_messages (created_at);
-- Keep no more than the most recent 50 IDs, and trim expired rows on writes.
CREATE TRIGGER IF NOT EXISTS trim_world_chat_after_insert
AFTER INSERT ON world_chat_messages BEGIN
  DELETE FROM world_chat_messages WHERE id <= NEW.id - 50;
  DELETE FROM world_chat_messages WHERE created_at <= NEW.created_at - 86400000;
END;
