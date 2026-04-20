-- 001 — initial schema for zapicoff-site

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('user','artist','admin')),
  display_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  artist_name TEXT,
  owner_slug TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT,
  created_by_user_id TEXT REFERENCES users(id)
);

CREATE INDEX idx_users_role ON users(role);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  device_label TEXT
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE replacements (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_slug TEXT NOT NULL,
  track_id TEXT,
  title TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  album_title TEXT,
  description TEXT,
  audio_object_key TEXT NOT NULL,
  audio_codec TEXT,
  audio_size INTEGER,
  cover_object_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_replacements_owner_track ON replacements(owner_user_id, track_id)
  WHERE track_id IS NOT NULL;
CREATE INDEX idx_replacements_owner ON replacements(owner_user_id);
CREATE INDEX idx_replacements_track ON replacements(track_id);

CREATE TABLE artist_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artist_name TEXT NOT NULL,
  owner_slug_preview TEXT NOT NULL,
  bio TEXT,
  portfolio_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by_user_id TEXT REFERENCES users(id),
  decision_note TEXT,
  assigned_owner_slug TEXT
);

CREATE INDEX idx_applications_user ON artist_applications(user_id);
CREATE INDEX idx_applications_status ON artist_applications(status);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO settings (key, value) VALUES ('mod_enabled', 'true');
