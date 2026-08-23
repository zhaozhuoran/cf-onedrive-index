-- Initial schema for OAuth tokens and minimal persistent settings

CREATE TABLE IF NOT EXISTS tokens (
  id TEXT PRIMARY KEY DEFAULT 'onedrive_auth',
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  scope TEXT,
  updated_at INTEGER NOT NULL
);
