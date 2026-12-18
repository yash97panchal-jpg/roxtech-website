-- Existing databases only. Preserve all booking IDs and status data.
PRAGMA defer_foreign_keys = ON;
CREATE TABLE consultations_v2 (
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
INSERT INTO consultations_v2
SELECT c.id,c.booking_date,c.booking_time,c.name,c.email,c.phone,c.service,c.note,c.created_at,
       CASE WHEN s.status='cancelled' THEN 0 ELSE 1 END
FROM consultations c LEFT JOIN consultation_admin_status s ON s.consultation_id=c.id;
CREATE TABLE consultation_status_backup (consultation_id INTEGER PRIMARY KEY, status TEXT NOT NULL);
INSERT INTO consultation_status_backup SELECT consultation_id,status FROM consultation_admin_status;
DROP TABLE consultation_admin_status;
DROP TABLE consultations;
ALTER TABLE consultations_v2 RENAME TO consultations;
CREATE UNIQUE INDEX consultations_active_slot ON consultations (booking_date, booking_time) WHERE active=1;
CREATE TABLE consultation_admin_status (
 consultation_id INTEGER PRIMARY KEY REFERENCES consultations (id) ON DELETE CASCADE,
 status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled'))
);
INSERT INTO consultation_admin_status SELECT consultation_id,status FROM consultation_status_backup;
DROP TABLE consultation_status_backup;
CREATE TRIGGER consultation_status_cancel_insert
AFTER INSERT ON consultation_admin_status WHEN NEW.status='cancelled'
BEGIN UPDATE consultations SET active=0 WHERE id=NEW.consultation_id; END;
CREATE TRIGGER consultation_status_cancel_update
AFTER UPDATE OF status ON consultation_admin_status WHEN NEW.status='cancelled'
BEGIN UPDATE consultations SET active=0 WHERE id=NEW.consultation_id; END;
CREATE TRIGGER consultation_status_no_reopen
BEFORE UPDATE OF status ON consultation_admin_status WHEN OLD.status='cancelled' AND NEW.status='confirmed'
BEGIN SELECT RAISE(ABORT,'Cancelled booking cannot be reopened'); END;
