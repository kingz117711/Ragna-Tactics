-- Additive draft only. Accounts and saves are created by cloudflare/schema.sql.
-- A browser save's Tower milestones are never used as reward progress.
CREATE TABLE IF NOT EXISTS tower_payout_progress (
  owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  generation INTEGER NOT NULL DEFAULT 0 CHECK (generation >= 0),
  regular_best INTEGER NOT NULL DEFAULT 0 CHECK (regular_best BETWEEN 0 AND 100),
  endless_best INTEGER NOT NULL DEFAULT 0 CHECK (endless_best BETWEEN 0 AND 9007199254740990),
  endless_segment_start INTEGER,
  endless_next_payable INTEGER,
  CHECK ((endless_segment_start IS NULL AND endless_next_payable IS NULL) OR
         (endless_segment_start IS NOT NULL AND endless_next_payable IS NOT NULL AND
          endless_segment_start > 0 AND (endless_segment_start - 1) % 10 = 0 AND
          endless_next_payable BETWEEN endless_segment_start + 1 AND endless_segment_start + 9))
);

CREATE TABLE IF NOT EXISTS tower_payout_attempts (
  owner INTEGER NOT NULL REFERENCES tower_payout_progress(owner) ON DELETE CASCADE,
  id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('regular', 'endless')),
  run_week INTEGER NOT NULL CHECK (run_week >= 0),
  start_floor INTEGER NOT NULL CHECK (start_floor > 0 AND (start_floor - 1) % 5 = 0),
  next_floor INTEGER NOT NULL CHECK (next_floor >= start_floor AND next_floor <= 9007199254740991),
  admitted_checkpoint INTEGER NOT NULL CHECK (admitted_checkpoint > 0),
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
  CHECK (mode <> 'regular' OR (start_floor <= 96 AND next_floor <= 101)),
  PRIMARY KEY (owner, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS tower_payout_one_active_attempt
  ON tower_payout_attempts (owner) WHERE closed = 0;

CREATE TABLE IF NOT EXISTS tower_payout_receipts (
  owner INTEGER NOT NULL,
  attempt_id TEXT NOT NULL,
  floor INTEGER NOT NULL CHECK (floor BETWEEN 1 AND 9007199254740990),
  clear_id TEXT NOT NULL,
  clear_time_ms INTEGER NOT NULL CHECK (clear_time_ms > 0),
  mode TEXT NOT NULL CHECK (mode IN ('regular', 'endless')),
  payout_week INTEGER,
  entitled INTEGER NOT NULL CHECK (entitled IN (0, 1)),
  nonce TEXT NOT NULL UNIQUE,
  receipt TEXT NOT NULL CHECK (json_valid(receipt)),
  CHECK ((mode = 'regular' AND payout_week IS NOT NULL AND payout_week >= 0 AND floor <= 100) OR
         (mode = 'endless' AND payout_week IS NULL)),
  PRIMARY KEY (owner, attempt_id, floor),
  FOREIGN KEY (owner, attempt_id) REFERENCES tower_payout_attempts(owner, id) ON DELETE CASCADE
);

-- A no-drop roll uses the paid position, even when its delivered list is empty.
CREATE UNIQUE INDEX IF NOT EXISTS tower_payout_regular_position
  ON tower_payout_receipts (owner, payout_week, floor) WHERE mode = 'regular' AND entitled = 1;
