-- Additive. A slot's last granted checkpoint lets one in-flight write drain
-- after an acquisition pause. An acknowledged newer checkpoint cannot reuse it.
CREATE TABLE IF NOT EXISTS armory_checkpoint_permits (
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
  checkpoint INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot),
  FOREIGN KEY (user_id, slot) REFERENCES saves(user_id, slot) ON DELETE CASCADE
);
