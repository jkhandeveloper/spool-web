import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { fail } from '../../../../lib/http';

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (params.id === locals.admin!.id) return fail(400, 'You can’t remove your own account');
  if (!/^[0-9a-f-]{36}$/i.test(params.id ?? '')) return fail(404, 'Admin not found');
  const { rowCount } = await db.query('DELETE FROM admin_users WHERE id = $1', [params.id]);
  return rowCount ? new Response(null, { status: 204 }) : fail(404, 'Admin not found');
};
