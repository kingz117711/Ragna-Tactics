-- Apply after tower/schema.sql. The original reward receipt stays immutable;
-- one separate acknowledgement records the exact pending gear item delivered.
CREATE TABLE IF NOT EXISTS tower_pending_gear_claims (
  owner INTEGER NOT NULL,
  attempt_id TEXT NOT NULL,
  floor INTEGER NOT NULL,
  item_index INTEGER NOT NULL CHECK (item_index BETWEEN 0 AND 19),
  nonce TEXT NOT NULL UNIQUE,
  receipt TEXT NOT NULL CHECK (json_valid(receipt)),
  PRIMARY KEY (owner, attempt_id, floor, item_index),
  FOREIGN KEY (owner, attempt_id, floor) REFERENCES tower_payout_receipts(owner, attempt_id, floor) ON DELETE CASCADE
);
