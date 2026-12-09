import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { fail, isUniqueViolation, json, parseBody } from '../../../../lib/http';
import { AdminUserInputSchema } from '../../../../lib/schemas';
import { hashPassword } from '../../../../../db/password.mjs';

export const GET: APIRoute = async () => {
  const { rows } = await db.query(
    `SELECT id, email, name, created_at AS "createdAt", last_login_at AS "lastLoginAt"
     FROM admin_users ORDER BY created_at`,
  );
  return json(rows);
};

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseBody(request, AdminUserInputSchema);
  if ('response' in parsed) return parsed.response;
  const u = parsed.data;
  try {
    const { rows } = await db.query(
      `INSERT INTO admin_users (email, name, password_hash) VALUES ($1, $2, $3)
       RETURNING id, email, name, created_at AS "createdAt", last_login_at AS "lastLoginAt"`,
      [u.email, u.name, await hashPassword(u.password)],
    );
    return json(rows[0], 201);
  } catch (err) {
    if (isUniqueViolation(err)) return fail(409, 'An admin with that email already exists');
    throw err;
  }
};
