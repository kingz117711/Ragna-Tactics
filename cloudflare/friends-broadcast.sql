-- Additive; apply after schema.sql and account-social.sql before enabling Friends broadcasts.
CREATE TABLE IF NOT EXISTS account_friends_broadcasts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 200),
  created_at INTEGER NOT NULL CHECK(created_at >= 0),
  audience TEXT NOT NULL CHECK(json_valid(audience) AND json_type(audience) = 'array'
    AND json_array_length(audience) BETWEEN 1 AND 100)
);
CREATE INDEX IF NOT EXISTS idx_account_friends_broadcast_sender
  ON account_friends_broadcasts(sender_id,id DESC);
CREATE INDEX IF NOT EXISTS idx_account_friends_broadcast_expiry
  ON account_friends_broadcasts(created_at);
CREATE TRIGGER IF NOT EXISTS account_friends_broadcast_cap
AFTER INSERT ON account_friends_broadcasts BEGIN
  DELETE FROM account_friends_broadcasts
   WHERE sender_id = NEW.sender_id AND id <= (
     SELECT id FROM account_friends_broadcasts WHERE sender_id = NEW.sender_id
     ORDER BY id DESC LIMIT 1 OFFSET 100
   );
END;
