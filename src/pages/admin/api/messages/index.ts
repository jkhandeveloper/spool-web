import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { json } from '../../../../lib/http';

export const GET: APIRoute = async ({ url }) => {
  const unread = url.searchParams.get('filter') === 'unread';
  const { rows } = await db.query(
    `SELECT id, name, email, topic, message, created_at AS "createdAt", read_at AS "readAt"
     FROM contact_messages ${unread ? 'WHERE read_at IS NULL' : ''}
     ORDER BY created_at DESC LIMIT 200`,
  );
  return json(rows);
};
