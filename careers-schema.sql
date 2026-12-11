CREATE TABLE IF NOT EXISTS career_applications (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  resume_extension TEXT NOT NULL CHECK (resume_extension IN ('pdf', 'doc', 'docx')),
  resume_data TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS career_applications_recent ON career_applications (created_at DESC, id DESC);
