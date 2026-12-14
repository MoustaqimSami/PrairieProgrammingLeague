-- The admin area: coaches sign in on the site to add contests, students and attendance.
-- From here on the database is the source of truth, not the Google Sheet.

-- People who can sign in to /admin. Passwords are never stored, only a salted
-- scrypt hash of them (see src/auth.js).
CREATE TABLE admins (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,           -- always saved in lower case
  name           TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per signed-in browser. The browser keeps a random token in a cookie; we keep
-- only its SHA-256 hash, so a leaked copy of this table can't be used to sign in.
CREATE TABLE admin_sessions (
  token_hash  TEXT PRIMARY KEY,
  admin_id    INT  NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- Students added on the site have no sheet row.
ALTER TABLE roster ALTER COLUMN sheet_row DROP NOT NULL;
ALTER TABLE roster ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Attendance marked on the site records which admin checked the student in, instead of
-- the initials coaches typed in the sheet.
ALTER TABLE attendance ALTER COLUMN initials DROP NOT NULL;
ALTER TABLE attendance ADD COLUMN recorded_by INT REFERENCES admins(id) ON DELETE SET NULL;
ALTER TABLE attendance ADD COLUMN recorded_at TIMESTAMPTZ NOT NULL DEFAULT now();
