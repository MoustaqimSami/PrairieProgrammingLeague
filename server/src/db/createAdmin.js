// Makes an admin who can sign in at /admin. Use it once for the first admin; after that,
// admins can add each other on the site.
//   npm run admin:create -- --email you@example.com --name "Your Name"
// It prints a random first password. Sign in with it, then change it under Account.
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { pool } from './pool.js';
import { hashPassword } from '../auth.js';

const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } });
if (!values.email || !values.name) {
  console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name"');
  process.exit(1);
}

console.log(`database: ${new URL(process.env.DATABASE_URL).host}`);
const password = randomBytes(9).toString('base64url');
const { rows } = await pool.query(
  `INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)
   ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
   RETURNING (xmax = 0) AS created`,
  [values.email.trim().toLowerCase(), values.name.trim(), await hashPassword(password)],
);
// Running it again for the same email resets that admin's password.
console.log(`${rows[0].created ? 'Admin created' : 'Password reset'} for ${values.email}`);
console.log(`Password: ${password}`);
console.log('Sign in at /admin/login and change it under Account.');
await pool.end();
