import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { invalidateContent, PAGE_COLUMNS } from '../../../../lib/content';
import { fail, isUniqueViolation, json, parseBody } from '../../../../lib/http';
import { PageInputSchema } from '../../../../lib/schemas';

const UUID = /^[0-9a-f-]{36}$/i;

export const GET: APIRoute = async ({ params }) => {
  if (!UUID.test(params.id ?? '')) return fail(404, 'Page not found');
  const { rows } = await db.query(`SELECT ${PAGE_COLUMNS} FROM pages WHERE id = $1`, [params.id]);
  return rows[0] ? json(rows[0]) : fail(404, 'Page not found');
};

export const PUT: APIRoute = async ({ params, request, locals }) => {
  if (!UUID.test(params.id ?? '')) return fail(404, 'Page not found');
  const parsed = await parseBody(request, PageInputSchema);
  if ('response' in parsed) return parsed.response;
  const p = parsed.data;
  try {
    const { rows } = await db.query(
      `UPDATE pages SET slug = $2, title = $3, description = $4, body = $5, published = $6,
         show_in_header = $7, show_in_footer = $8, sort_order = $9, updated_at = now(), updated_by = $10
       WHERE id = $1 RETURNING ${PAGE_COLUMNS}`,
      [params.id, p.slug, p.title, p.description, p.body, p.published, p.showInHeader, p.showInFooter, p.sortOrder, locals.admin!.email],
    );
    if (!rows[0]) return fail(404, 'Page not found');
    invalidateContent();
    return json(rows[0]);
  } catch (err) {
    if (isUniqueViolation(err)) return fail(409, 'Another page already uses that address');
    throw err;
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  if (!UUID.test(params.id ?? '')) return fail(404, 'Page not found');
  const { rowCount } = await db.query('DELETE FROM pages WHERE id = $1', [params.id]);
  if (!rowCount) return fail(404, 'Page not found');
  invalidateContent();
  return new Response(null, { status: 204 });
};
