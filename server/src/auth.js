// Sign-in for the admin area.
//
// How it works:
//   1. An admin posts their email and password to /api/admin/login.
//   2. We check the password against the scrypt hash saved in `admins`.
//   3. We make a long random token, save its hash in `admin_sessions`, and send the
//      token to the browser in a cookie the page's JavaScript can't read (HttpOnly).
//   4. Every admin request sends the cookie back; requireAdmin looks the token up.
// No secret keys are needed: everything lives in the database.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from './db/pool.js';

const scryptAsync = promisify(scrypt);
export const COOKIE = 'ppl_admin';
const SESSION_DAYS = 30;

// "scrypt$<salt>$<hash>". scrypt is deliberately slow, which makes guessing passwords
// from a stolen hash expensive.
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('base64url');
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, salt, expected] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !expected) return false;
  const hash = await scryptAsync(password, salt, 64);
  const want = Buffer.from(expected, 'base64url');
  // timingSafeEqual takes the same time whatever matches, so timing gives nothing away.
  return want.length === hash.length && timingSafeEqual(want, hash);
}

export const MIN_PASSWORD = 10;
export function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    return `Passwords need at least ${MIN_PASSWORD} characters.`;
  }
  return null;
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

export async function startSession(res, adminId) {
  const token = randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO admin_sessions (token_hash, admin_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), adminId, SESSION_DAYS],
  );
  // Tidy up: expired sessions are useless.
  await pool.query('DELETE FROM admin_sessions WHERE expires_at < now()');
  res.setHeader('Set-Cookie', cookie(token, SESSION_DAYS * 24 * 60 * 60));
}

export async function endSession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [sha256(token)]);
  res.setHeader('Set-Cookie', cookie('', 0));
}

// Express middleware: lets the request through only with a valid session, and puts
// the signed-in admin on req.admin.
export async function requireAdmin(req, res, next) {
  const token = readCookie(req, COOKIE);
  if (token) {
    const { rows } = await pool.query(
      `SELECT a.id, a.email, a.name, a.is_owner FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)],
    );
    if (rows.length) {
      req.admin = rows[0];
      return next();
    }
  }
  res.status(401).json({ error: 'Please sign in' });
}

// Secure: only sent over HTTPS (local development is plain http, so it's off there).
// SameSite=Lax: other websites can't make the browser send it with their requests.
// Path=/api: only API requests carry it.
function cookie(value, maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}

// Express middleware, after requireAdmin: only owners may continue.
export function requireOwner(req, res, next) {
  if (req.admin?.is_owner) return next();
  res.status(403).json({ error: 'Only an owner can do that.' });
}
