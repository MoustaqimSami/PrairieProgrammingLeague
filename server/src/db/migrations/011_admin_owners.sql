-- Two kinds of admin:
--   owners  can also add and remove admins (and make other owners)
--   admins  manage contests, students and attendance only
ALTER TABLE admins ADD COLUMN is_owner BOOLEAN NOT NULL DEFAULT false;

-- The first admin (Sami, from 010_first_admin.sql) is the owner.
UPDATE admins SET is_owner = true WHERE id = (SELECT min(id) FROM admins);
