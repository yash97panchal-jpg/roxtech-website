CREATE TABLE IF NOT EXISTS consultations (
  id INTEGER PRIMARY KEY,
  booking_date TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  service TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

CREATE UNIQUE INDEX IF NOT EXISTS consultations_active_slot ON consultations (booking_date, booking_time) WHERE active = 1;
