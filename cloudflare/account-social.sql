-- Additive account Friends + Whisper migration for D1. Apply after schema.sql.
-- The first three tables reuse the existing staging account-friends schema.
CREATE TABLE IF NOT EXISTS account_friend_requests (
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL CHECK (created_at >= 0),
  PRIMARY KEY (requester_id, recipient_id),
  CHECK (requester_id <> recipient_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_friend_requests_pair
 ON account_friend_requests (min(requester_id, recipient_id), max(requester_id, recipient_id));
CREATE INDEX IF NOT EXISTS idx_account_friend_requests_recipient ON account_friend_requests (recipient_id, created_at DESC);
CREATE TABLE IF NOT EXISTS account_friendships (
  user_low_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL CHECK (created_at >= 0),
  PRIMARY KEY (user_low_id, user_high_id),
  CHECK (user_low_id < user_high_id)
);
CREATE INDEX IF NOT EXISTS idx_account_friendships_high ON account_friendships (user_high_id, user_low_id);
CREATE TABLE IF NOT EXISTS account_friend_blocks (
  blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL CHECK (created_at >= 0),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_account_friend_blocks_blocked ON account_friend_blocks (blocked_id, blocker_id);

CREATE TABLE IF NOT EXISTS account_whispers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_low_id INTEGER NOT NULL,
  user_high_id INTEGER NOT NULL,
  sender_id INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at INTEGER NOT NULL CHECK (created_at >= 0),
  FOREIGN KEY (user_low_id, user_high_id)
    REFERENCES account_friendships (user_low_id, user_high_id) ON DELETE CASCADE,
  CHECK (sender_id = user_low_id OR sender_id = user_high_id)
);
CREATE INDEX IF NOT EXISTS idx_account_whispers_pair ON account_whispers (user_low_id, user_high_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_account_whispers_age ON account_whispers (created_at);

-- Fixed-window counters contain no message/target data, O(1) rows per account.
CREATE TABLE IF NOT EXISTS account_social_rate (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('request','whisper')),
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (user_id, kind)
);
CREATE TRIGGER IF NOT EXISTS account_friend_block_disconnect
AFTER INSERT ON account_friend_blocks BEGIN
  DELETE FROM account_friend_requests
   WHERE (requester_id = NEW.blocker_id AND recipient_id = NEW.blocked_id)
      OR (requester_id = NEW.blocked_id AND recipient_id = NEW.blocker_id);
  DELETE FROM account_friendships
   WHERE user_low_id = min(NEW.blocker_id, NEW.blocked_id)
     AND user_high_id = max(NEW.blocker_id, NEW.blocked_id);
END;
CREATE TRIGGER IF NOT EXISTS account_friend_accept_clear_request
AFTER INSERT ON account_friendships BEGIN
  DELETE FROM account_friend_requests
   WHERE (requester_id = NEW.user_low_id AND recipient_id = NEW.user_high_id)
      OR (requester_id = NEW.user_high_id AND recipient_id = NEW.user_low_id);
END;
CREATE TRIGGER IF NOT EXISTS account_whisper_cap
AFTER INSERT ON account_whispers BEGIN
  DELETE FROM account_whispers
   WHERE user_low_id = NEW.user_low_id AND user_high_id = NEW.user_high_id
     AND id <= (SELECT id FROM account_whispers
      WHERE user_low_id = NEW.user_low_id AND user_high_id = NEW.user_high_id
      ORDER BY id DESC LIMIT 1 OFFSET 100);
END;
