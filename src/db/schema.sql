-- Peľový Denník - databázová schéma

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT (hex(randomblob(16))),
  pin_hash TEXT NOT NULL,
  salt TEXT NOT NULL DEFAULT '',  -- empty = legacy SHA-256, non-empty = PBKDF2
  location_name TEXT NOT NULL DEFAULT 'Bratislava',
  latitude REAL NOT NULL DEFAULT 48.1486,
  longitude REAL NOT NULL DEFAULT 17.1077,
  push_subscription TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sessions table for proper token/credential separation
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Rate limiting for auth endpoints (shared across all isolates via D1)
CREATE TABLE IF NOT EXISTS auth_attempts (
  ip TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pollen_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),
  week_number INTEGER NOT NULL,
  year INTEGER NOT NULL,
  source TEXT NOT NULL,
  allergens TEXT NOT NULL,  -- JSON array
  raw_response TEXT,
  fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, week_number, year, source)
);

CREATE TABLE IF NOT EXISTS symptom_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),
  week_number INTEGER NOT NULL,
  year INTEGER NOT NULL,
  sneezing INTEGER NOT NULL DEFAULT 0,
  nasal_congestion INTEGER NOT NULL DEFAULT 0,
  runny_nose INTEGER NOT NULL DEFAULT 0,
  itchy_eyes INTEGER NOT NULL DEFAULT 0,
  watery_eyes INTEGER NOT NULL DEFAULT 0,
  cough INTEGER NOT NULL DEFAULT 0,
  fatigue INTEGER NOT NULL DEFAULT 0,
  skin_reaction INTEGER NOT NULL DEFAULT 0,
  overall_severity INTEGER NOT NULL DEFAULT 0,
  medication_taken TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, week_number, year)
);

CREATE TABLE IF NOT EXISTS suspected_allergens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),
  allergen_name TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'suspected',
  notes TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, allergen_name)
);

-- Migration for existing installs (run once if upgrading):
-- ALTER TABLE users ADD COLUMN salt TEXT NOT NULL DEFAULT '';
