PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS reporters (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS members (
  name_key TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  consent INTEGER NOT NULL DEFAULT 0 CHECK(consent IN (0,1)),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS raids (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL UNIQUE,
  reporter_id TEXT NOT NULL REFERENCES reporters(id),
  raid_type TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  party_size INTEGER NOT NULL CHECK(party_size BETWEEN 1 AND 4),
  aspects INTEGER NOT NULL DEFAULT 0,
  emeralds INTEGER NOT NULL DEFAULT 0,
  guild_xp INTEGER NOT NULL DEFAULT 0,
  seasonal_rating INTEGER NOT NULL DEFAULT 0,
  webhook_state TEXT NOT NULL DEFAULT 'pending',
  webhook_attempts INTEGER NOT NULL DEFAULT 0,
  webhook_updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS raids_fingerprint_time ON raids(fingerprint, received_at);
CREATE INDEX IF NOT EXISTS raids_received ON raids(received_at DESC);
CREATE INDEX IF NOT EXISTS raids_webhook ON raids(webhook_state, webhook_updated_at);
CREATE TABLE IF NOT EXISTS raid_players (
  raid_id TEXT NOT NULL REFERENCES raids(id) ON DELETE CASCADE,
  name_key TEXT NOT NULL REFERENCES members(name_key),
  PRIMARY KEY(raid_id, name_key)
);
CREATE INDEX IF NOT EXISTS raid_players_member ON raid_players(name_key);
CREATE TABLE IF NOT EXISTS rate_limits (
  reporter_id TEXT NOT NULL REFERENCES reporters(id),
  minute INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY(reporter_id, minute)
);
