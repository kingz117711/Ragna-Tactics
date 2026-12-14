CREATE TABLE IF NOT EXISTS tower_payout_exits (
  owner INTEGER NOT NULL,
  attempt_id TEXT NOT NULL,
  floor INTEGER NOT NULL CHECK (floor>0),
  nonce TEXT NOT NULL UNIQUE,
  receipt TEXT NOT NULL CHECK (json_valid(receipt)),
  PRIMARY KEY(owner,attempt_id),
  FOREIGN KEY(owner,attempt_id) REFERENCES tower_payout_attempts(owner,id) ON DELETE CASCADE
);
