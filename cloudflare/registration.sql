-- Additive registration policy, for new installs and databases already in use.
-- Provision after schema.sql, before publishing the stricter Worker.
-- No existing user, session, or save is rewritten. Existing accounts need not
-- supply an address to sign in. A row marks accounts created under the new
-- registration rules (one guild save). Apply only with authorized DB access.
CREATE TABLE IF NOT EXISTS user_registration (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email   TEXT NOT NULL CHECK (length(email) BETWEEN 3 AND 254)
);
