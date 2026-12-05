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
