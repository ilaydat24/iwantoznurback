-- Homeward: people who asked for the one arrival email.
CREATE TABLE IF NOT EXISTS subscribers (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT NOT NULL UNIQUE,          -- lower case
  lang         TEXT NOT NULL DEFAULT 'en',    -- en, tr or es: the language they subscribed in
  status       TEXT NOT NULL DEFAULT 'pending', -- pending (awaiting owner approval), approved; legacy confirmed is not approved
  token        TEXT NOT NULL UNIQUE,          -- secret in their unsubscribe links
  created_at   TEXT NOT NULL,
  last_sent_at TEXT,                          -- when the request acknowledgement was sent
  confirmed_at TEXT,                         -- when the owner approved
  notified_at  TEXT                           -- when the arrival email went out; set once, never again
);

-- Small key/value store: send time, mode, when the arrival email was sent.
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Sign-up attempts, by a one-way hash of the address they came from, for rate limiting.
CREATE TABLE IF NOT EXISTS attempts (
  ip_hash TEXT NOT NULL,
  at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_by_ip ON attempts (ip_hash, at);
