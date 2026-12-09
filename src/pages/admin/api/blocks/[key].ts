import type { APIRoute } from 'astro';
import { z } from 'zod';
import { db } from '../../../../lib/db';
import { invalidateContent } from '../../../../lib/content';
import { fail, json, parseBody } from '../../../../lib/http';
import { BLOCKS, isBlockKey } from '../../../../lib/schemas';

export const GET: APIRoute = async ({ params }) => {
  const key = params.key ?? '';
  if (!isBlockKey(key)) return fail(404, 'Unknown block');
  const { rows } = await db.query(
    `SELECT key, data, updated_at AS "updatedAt", updated_by AS "updatedBy" FROM site_blocks WHERE key = $1`,
    [key],
  );
  if (!rows[0]) return fail(404, 'Block not found');
  return json(rows[0]);
};

export const PUT: APIRoute = async ({ params, request, locals }) => {
  const key = params.key ?? '';
  if (!isBlockKey(key)) return fail(404, 'Unknown block');
  const parsed = await parseBody(request, z.object({ data: BLOCKS[key] }));
  if ('response' in parsed) return parsed.response;
  const { rows } = await db.query(
    `INSERT INTO site_blocks (key, data, updated_at, updated_by) VALUES ($1, $2, now(), $3)
     ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now(), updated_by = EXCLUDED.updated_by
     RETURNING key, data, updated_at AS "updatedAt", updated_by AS "updatedBy"`,
    [key, JSON.stringify(parsed.data.data), locals.admin!.email],
  );
  invalidateContent();
  return json(rows[0]);
};
