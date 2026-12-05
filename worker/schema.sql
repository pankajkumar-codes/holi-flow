-- Holi Flow backend (Cloudflare D1). Collects the minimum: an anonymous device id,
-- an optional nickname, and Daily Rang times. No email, no name, no location.
CREATE TABLE IF NOT EXISTS players (
  device_id TEXT PRIMARY KEY,
  nickname TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_results (
  day INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  ticks INTEGER NOT NULL,
  deploys INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (day, device_id)
);
CREATE INDEX IF NOT EXISTS daily_by_ticks ON daily_results (day, ticks);
-- Mohalla: friends-only groups joined by invite code.
CREATE TABLE IF NOT EXISTS groups (
  code TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS group_members (
  code TEXT NOT NULL,
  device_id TEXT NOT NULL,
  PRIMARY KEY (code, device_id)
);
CREATE TABLE IF NOT EXISTS rate (
  key TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL
);
-- Optional accounts (Google sign-in). Stores only what sync and deletion need:
-- Google's stable user id, the email Google returns, the linked device id and the
-- saved progress. "Delete my account" removes the account, its sessions and every row
-- for its device in the tables above.
CREATE TABLE IF NOT EXISTS accounts (
  account_id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT,
  device_id TEXT NOT NULL,
  progress TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
-- Session tokens are stored only as SHA-256 hashes.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_account ON sessions (account_id);
