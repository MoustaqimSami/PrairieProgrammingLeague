// The admin API: everything under /api/admin. Apart from signing in, every route needs a
// signed-in admin (see ../auth.js). The pages that use it are in client/src/admin/.
import express, { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { pool } from '../db/pool.js';
import {
  endSession,
  hashPassword,
  passwordProblem,
  requireAdmin,
  requireOwner,
  startSession,
  verifyPassword,
} from '../auth.js';

export const adminRouter = Router();
adminRouter.use(express.json({ limit: '20kb' }));

// Changes must be sent as JSON. A form on another website can't send JSON to us without
// the browser asking our permission first, so this blocks cross-site form tricks.
adminRouter.use((req, res, next) => {
  if (req.method !== 'GET' && !req.is('application/json')) {
    return res.status(415).json({ error: 'Send JSON' });
  }
  next();
});

const leagueTimeZone = 'America/Edmonton';
const currentSeason = '(SELECT id FROM seasons ORDER BY starts_on DESC LIMIT 1)';

// A 400 error with a message the admin pages show as is.
class InputError extends Error {}
const fail = (message) => {
  throw new InputError(message);
};
const text = (value, label, { required = false, max = 200 } = {}) => {
  const v = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (required && !v) fail(`${label} is required.`);
  if (v.length > max) fail(`${label} is too long.`);
  return v || null;
};

// ---------- Signing in ----------

adminRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const { rows } = await pool.query('SELECT id, password_hash FROM admins WHERE email = $1', [email]);
  // Check a password even for an unknown email, so both take the same time.
  const ok = await verifyPassword(password, rows[0]?.password_hash ?? 'scrypt$x$x');
  if (!rows.length || !ok) {
    // A short pause makes guessing passwords slow.
    await new Promise((r) => setTimeout(r, 750));
    return res.status(401).json({ error: 'That email and password don’t match.' });
  }
  await startSession(res, rows[0].id);
  res.json({ ok: true });
});

adminRouter.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

// Everything below needs a signed-in admin.
adminRouter.use(requireAdmin);

adminRouter.get('/me', (req, res) => res.json(req.admin));

// Change your own name or sign-in email.
adminRouter.patch('/me', async (req, res) => {
  const name = text(req.body?.name, 'Name', { required: true });
  const email = text(req.body?.email, 'Email', { required: true })?.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That email doesn’t look right.');
  try {
    const { rows } = await pool.query(
      'UPDATE admins SET name = $2, email = $3 WHERE id = $1 RETURNING id, email, name, is_owner',
      [req.admin.id, name, email],
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') fail('Another admin already uses that email.');
    throw err;
  }
});

adminRouter.post('/password', async (req, res) => {
  const { current, next } = req.body ?? {};
  const { rows } = await pool.query('SELECT password_hash FROM admins WHERE id = $1', [req.admin.id]);
  if (!(await verifyPassword(String(current ?? ''), rows[0].password_hash))) fail('Your current password is wrong.');
  const problem = passwordProblem(next);
  if (problem) fail(problem);
  await pool.query('UPDATE admins SET password_hash = $2 WHERE id = $1', [req.admin.id, await hashPassword(next)]);
  // Sign out every other browser.
  await pool.query('DELETE FROM admin_sessions WHERE admin_id = $1', [req.admin.id]);
  await startSession(res, req.admin.id);
  res.json({ ok: true });
});

// ---------- Admins ----------

adminRouter.get('/admins', async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, name, is_owner, created_at FROM admins ORDER BY is_owner DESC, lower(name)');
  res.json(rows);
});

// Adds an admin with a random first password, shown once to whoever added them. Owners only.
adminRouter.post('/admins', requireOwner, async (req, res) => {
  const name = text(req.body?.name, 'Name', { required: true });
  const email = text(req.body?.email, 'Email', { required: true })?.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That email doesn’t look right.');
  const password = randomBytes(9).toString('base64url');
  try {
    const { rows } = await pool.query(
      'INSERT INTO admins (email, name, password_hash, is_owner) VALUES ($1, $2, $3, $4) RETURNING id, email, name, is_owner',
      [email, name, await hashPassword(password), req.body?.is_owner === true],
    );
    res.status(201).json({ ...rows[0], password });
  } catch (err) {
    if (err.code === '23505') fail('There is already an admin with that email.');
    throw err;
  }
});

adminRouter.delete('/admins/:id', requireOwner, async (req, res) => {
  if (Number(req.params.id) === req.admin.id) fail('You can’t remove yourself.');
  await pool.query('DELETE FROM admins WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ---------- Contests ----------

// Contest times are typed and shown in league time (Alberta), whatever the browser's zone.
const local = (expr) => `to_char((${expr}) AT TIME ZONE '${leagueTimeZone}', 'YYYY-MM-DD"T"HH24:MI')`;

adminRouter.get('/rounds', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT r.id, r.number, r.format, r.duration_min, r.kattis_url, r.upsolve_kattis_url,
           ${local('r.starts_at')} AS starts_local, ${local('r.upsolve_ends_at')} AS upsolve_ends_local,
           (SELECT count(*)::int FROM attendance a WHERE a.round_id = r.id) AS attendance_count
    FROM rounds r WHERE r.season_id = ${currentSeason} ORDER BY r.number`);
  res.json(rows);
});

// "https://open.kattis.com/contests/abc123/standings" -> "https://open.kattis.com/contests/abc123"
function kattisUrl(value, label) {
  const v = text(value, label, { max: 300 });
  if (!v) return null;
  const url = v.replace(/\/standings\/?$/, '').replace(/\/+$/, '');
  if (!/^https:\/\/[\w.-]+\.kattis\.com\/contests\/\w+$/.test(url)) {
    fail(`${label} should look like https://open.kattis.com/contests/abc123`);
  }
  return url;
}

function localDateTime(value, label, { required = false } = {}) {
  const v = text(value, label, { required });
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) fail(`${label} should be a date and time.`);
  return v;
}

function roundFields(body) {
  const duration = Number(body?.duration_min);
  if (!Number.isInteger(duration) || duration < 10 || duration > 24 * 60) fail('Length should be in minutes.');
  return [
    localDateTime(body?.starts_local, 'Start', { required: true }),
    duration,
    text(body?.format, 'Format') ?? 'In person',
    kattisUrl(body?.kattis_url, 'Kattis link'),
    kattisUrl(body?.upsolve_kattis_url, 'Upsolve link'),
    localDateTime(body?.upsolve_ends_local, 'Upsolve end'),
  ];
}

adminRouter.post('/rounds', async (req, res) => {
  const fields = roundFields(req.body);
  const { rows } = await pool.query(
    `INSERT INTO rounds (season_id, number, starts_at, duration_min, format, kattis_url, upsolve_kattis_url, upsolve_ends_at)
     SELECT ${currentSeason},
            COALESCE((SELECT max(number) FROM rounds WHERE season_id = ${currentSeason}), 0) + 1,
            $1::timestamp AT TIME ZONE '${leagueTimeZone}', $2, $3, $4, $5,
            $6::timestamp AT TIME ZONE '${leagueTimeZone}'
     RETURNING id, number`,
    fields,
  );
  res.status(201).json(rows[0]);
});

adminRouter.patch('/rounds/:id', async (req, res) => {
  const fields = roundFields(req.body);
  const { rowCount } = await pool.query(
    `UPDATE rounds SET starts_at = $2::timestamp AT TIME ZONE '${leagueTimeZone}', duration_min = $3, format = $4,
                       kattis_url = $5, upsolve_kattis_url = $6,
                       upsolve_ends_at = $7::timestamp AT TIME ZONE '${leagueTimeZone}'
     WHERE id = $1`,
    [req.params.id, ...fields],
  );
  if (!rowCount) return res.status(404).json({ error: 'No such contest' });
  res.json({ ok: true });
});

// ---------- Students ----------

adminRouter.get('/roster', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ro.id, ro.name, ro.university, ro.kattis_id,
           COALESCE(array_agg(a.round_id ORDER BY a.round_id) FILTER (WHERE a.round_id IS NOT NULL), '{}') AS attended
    FROM roster ro LEFT JOIN attendance a ON a.roster_id = ro.id
    GROUP BY ro.id ORDER BY lower(ro.name)`);
  res.json(rows);
});

function studentFields(body) {
  const kattis = text(body?.kattis_id, 'Kattis username', { max: 100 })
    ?.toLowerCase()
    .replace(/^.*\/users\//, '')
    .replace(/\/$/, '');
  if (kattis?.includes('@')) fail('Use the Kattis username, not an email address.');
  return [text(body?.name, 'Name', { required: true }), text(body?.university, 'School'), kattis ?? null];
}

adminRouter.post('/roster', async (req, res) => {
  const { rows } = await pool.query(
    'INSERT INTO roster (name, university, kattis_id) VALUES ($1, $2, $3) RETURNING id, name, university, kattis_id',
    studentFields(req.body),
  );
  res.status(201).json({ ...rows[0], attended: [] });
});

adminRouter.patch('/roster/:id', async (req, res) => {
  const { rows } = await pool.query(
    'UPDATE roster SET name = $2, university = $3, kattis_id = $4 WHERE id = $1 RETURNING id, name, university, kattis_id',
    [req.params.id, ...studentFields(req.body)],
  );
  if (!rows.length) return res.status(404).json({ error: 'No such student' });
  res.json(rows[0]);
});

adminRouter.delete('/roster/:id', async (req, res) => {
  await pool.query('DELETE FROM roster WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ---------- Attendance (10 tickets each, see ../tickets.js) ----------

adminRouter.get('/rounds/:id/attendance', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.roster_id, a.initials, ad.name AS recorded_by, a.recorded_at
     FROM attendance a LEFT JOIN admins ad ON ad.id = a.recorded_by WHERE a.round_id = $1`,
    [req.params.id],
  );
  res.json(rows);
});

adminRouter.put('/rounds/:id/attendance/:rosterId', async (req, res) => {
  await pool.query(
    `INSERT INTO attendance (roster_id, round_id, recorded_by) VALUES ($1, $2, $3)
     ON CONFLICT (roster_id, round_id) DO NOTHING`,
    [req.params.rosterId, req.params.id, req.admin.id],
  );
  res.json({ ok: true });
});

adminRouter.delete('/rounds/:id/attendance/:rosterId', async (req, res) => {
  await pool.query('DELETE FROM attendance WHERE roster_id = $1 AND round_id = $2', [
    req.params.rosterId,
    req.params.id,
  ]);
  res.json({ ok: true });
});

// Bad input -> 400 with its message. Bad ids (like /roster/abc) -> 404.
adminRouter.use((err, req, res, next) => {
  if (err instanceof InputError) return res.status(400).json({ error: err.message });
  if (err.code === '22P02') return res.status(404).json({ error: 'Not found' });
  if (err.code === '23503') return res.status(404).json({ error: 'That contest or student no longer exists.' });
  next(err);
});
