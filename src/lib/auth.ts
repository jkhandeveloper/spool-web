import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { db } from './db';
import { verifyPassword, DUMMY_HASH } from '../../db/password.mjs';

export const SESSION_COOKIE = 'spool_admin';
const SESSION_HOURS = 12;

export interface Admin {
  id: string;
  email: string;
  name: string;
  sessionVersion: number;
}

function secret(): string {
  const s = process.env.SESSION_SECRET ?? '';
  if (s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set');
  return 'dev-only-session-secret-change-me-please';
}

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');

/** Cookie value: base64url(JSON {uid, v, exp}).signature */
export function createSessionValue(admin: Pick<Admin, 'id' | 'sessionVersion'>): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: admin.id, v: admin.sessionVersion, exp: Date.now() + SESSION_HOURS * 3600_000 }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Verifies the signature and expiry, then that the admin still exists with the same session version. */
export async function readSession(value: string | undefined): Promise<Admin | null> {
  if (!value) return null;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let data: { uid?: string; v?: number; exp?: number };
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data.uid || typeof data.exp !== 'number' || data.exp < Date.now()) return null;
  const { rows } = await db.query<Admin>(
    `SELECT id, email, name, session_version AS "sessionVersion" FROM admin_users WHERE id = $1`,
    [data.uid],
  );
  const admin = rows[0];
  return admin && admin.sessionVersion === data.v ? admin : null;
}

export function setSessionCookie(cookies: AstroCookies, admin: Admin, secure: boolean) {
  cookies.set(SESSION_COOKIE, createSessionValue(admin), {
    path: '/admin',
    httpOnly: true,
    sameSite: 'strict',
    secure,
    maxAge: SESSION_HOURS * 3600,
  });
}

export function clearSessionCookie(cookies: AstroCookies) {
  cookies.delete(SESSION_COOKIE, { path: '/admin' });
}

export async function checkCredentials(email: string, password: string): Promise<Admin | null> {
  const { rows } = await db.query<Admin & { passwordHash: string }>(
    `SELECT id, email, name, session_version AS "sessionVersion", password_hash AS "passwordHash"
     FROM admin_users WHERE email = $1`,
    [email.trim().toLowerCase()],
  );
  const row = rows[0];
  const ok: boolean = await verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
  if (!row || !ok) return null;
  await db.query('UPDATE admin_users SET last_login_at = now() WHERE id = $1', [row.id]);
  const { passwordHash: _omit, ...admin } = row;
  return admin;
}
