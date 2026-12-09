import type { APIRoute } from 'astro';
import { z } from 'zod';
import { db } from '../../../../lib/db';
import { fail, json, parseBody } from '../../../../lib/http';

const UUID = /^[0-9a-f-]{36}$/i;

export const PATCH: APIRoute = async ({ params, request }) => {
  if (!UUID.test(params.id ?? '')) return fail(404, 'Message not found');
  const parsed = await parseBody(request, z.object({ read: z.boolean() }));
  if ('response' in parsed) return parsed.response;
  const { rows } = await db.query(
    `UPDATE contact_messages SET read_at = CASE WHEN $2 THEN coalesce(read_at, now()) ELSE NULL END
     WHERE id = $1 RETURNING id, read_at AS "readAt"`,
    [params.id, parsed.data.read],
  );
  return rows[0] ? json(rows[0]) : fail(404, 'Message not found');
};

export const DELETE: APIRoute = async ({ params }) => {
  if (!UUID.test(params.id ?? '')) return fail(404, 'Message not found');
  const { rowCount } = await db.query('DELETE FROM contact_messages WHERE id = $1', [params.id]);
  return rowCount ? new Response(null, { status: 204 }) : fail(404, 'Message not found');
};
