import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { checkCredentials, setSessionCookie } from '../../../../lib/auth';
import { fail, json, parseBody } from '../../../../lib/http';
import { PasswordChangeSchema } from '../../../../lib/schemas';
import { hashPassword } from '../../../../../db/password.mjs';

/** Changes the signed-in admin's password and signs out their other sessions. */
export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
  const parsed = await parseBody(request, PasswordChangeSchema);
  if ('response' in parsed) return parsed.response;
  const me = locals.admin!;
  if (!(await checkCredentials(me.email, parsed.data.currentPassword)))
    return fail(400, 'Your current password is incorrect');
  const { rows } = await db.query(
    `UPDATE admin_users SET password_hash = $2, session_version = session_version + 1 WHERE id = $1
     RETURNING id, email, name, session_version AS "sessionVersion"`,
    [me.id, await hashPassword(parsed.data.newPassword)],
  );
  setSessionCookie(cookies, rows[0], url.protocol === 'https:');
  return json({ ok: true });
};
