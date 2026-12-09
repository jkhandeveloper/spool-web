import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';
import { json } from '../../../lib/http';

export const GET: APIRoute = async () => {
  const { rows } = await db.query(`SELECT
      (SELECT count(*)::int FROM pages) AS pages,
      (SELECT count(*)::int FROM pages WHERE NOT published) AS drafts,
      (SELECT count(*)::int FROM contact_messages WHERE read_at IS NULL) AS unread,
      (SELECT count(*)::int FROM contact_messages) AS messages,
      (SELECT max(updated_at) FROM (SELECT updated_at FROM pages UNION ALL SELECT updated_at FROM site_blocks) t) AS "lastEdit"`);
  return json(rows[0]);
};
