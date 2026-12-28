-- Keep historical reporter foreign keys. Only new sessions can authorize a report.
CREATE TABLE IF NOT EXISTS minecraft_challenges (
  proof_hash TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  username TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS challenge_expiry ON minecraft_challenges(expires_at);
CREATE TABLE IF NOT EXISTS minecraft_sessions (
  reporter_id TEXT PRIMARY KEY REFERENCES reporters(id),
  session_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);
