import type { APIRoute } from 'astro';
import { db } from '../../../../lib/db';
import { invalidateContent, PAGE_COLUMNS } from '../../../../lib/content';
import { fail, isUniqueViolation, json, parseBody } from '../../../../lib/http';
import { PageInputSchema } from '../../../../lib/schemas';

export const GET: APIRoute = async () => {
  const { rows } = await db.query(
    `SELECT id, slug, title, published, show_in_header AS "showInHeader", show_in_footer AS "showInFooter",
            sort_order AS "sortOrder", updated_at AS "updatedAt", updated_by AS "updatedBy"
     FROM pages ORDER BY sort_order, title`,
  );
  return json(rows);
};

export const POST: APIRoute = async ({ request, locals }) => {
  const parsed = await parseBody(request, PageInputSchema);
  if ('response' in parsed) return parsed.response;
  const p = parsed.data;
  try {
    const { rows } = await db.query(
      `INSERT INTO pages (slug, title, description, body, published, show_in_header, show_in_footer, sort_order, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${PAGE_COLUMNS}`,
      [p.slug, p.title, p.description, p.body, p.published, p.showInHeader, p.showInFooter, p.sortOrder, locals.admin!.email],
    );
    invalidateContent();
    return json(rows[0], 201);
  } catch (err) {
    if (isUniqueViolation(err)) return fail(409, 'Another page already uses that address');
    throw err;
  }
};
