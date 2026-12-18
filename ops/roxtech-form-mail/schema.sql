-- Production schema snapshot, 2026-12-18. Apply only to a fresh isolated database after the website tables exist.
-- Never execute against production merely to restore source control.
CREATE TABLE form_mail (id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,ref TEXT,created TEXT,due INTEGER DEFAULT (unixepoch()),tries INTEGER DEFAULT 0,status TEXT DEFAULT 'pending',receipt TEXT);

CREATE INDEX form_due ON form_mail(status,due);

CREATE TRIGGER booking_mail AFTER INSERT ON consultations BEGIN INSERT INTO form_mail(kind,ref,created) VALUES('Consultation',NEW.id,NEW.created_at); END;

CREATE TRIGGER career_mail AFTER INSERT ON career_applications BEGIN INSERT INTO form_mail(kind,ref,created) VALUES('Career application',NEW.id,NEW.created_at); END;

CREATE TRIGGER inquiry_mail AFTER INSERT ON project_inquiries BEGIN INSERT INTO form_mail(kind,ref,created) VALUES('Quotation',NEW.id,NEW.created_at); END;
