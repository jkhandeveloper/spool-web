// Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when there is none yet.
import { hashPassword } from './password.mjs';

/** @param {import('pg').Pool} pool */
export async function ensureAdmin(pool, env = process.env, log = console.log) {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM admin_users');
  if (rows[0].n > 0) return false;
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD ?? '';
  if (!email || password.length < 10) {
    log('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) to create one.');
    return false;
  }
  await pool.query(
    `INSERT INTO admin_users (email, name, password_hash) VALUES ($1, 'Admin', $2)
     ON CONFLICT (email) DO NOTHING`,
    [email, await hashPassword(password)],
  );
  log(`Created admin account ${email}`);
  return true;
}
