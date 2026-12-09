import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getSettings } from '../../../lib/content';
import { json, parseBody } from '../../../lib/http';
import { placeholders, renderMarkdown } from '../../../lib/markdown';

/** Renders Markdown exactly as the public page will (same sanitizer and placeholders). */
export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseBody(request, z.object({ body: z.string().max(100_000) }));
  if ('response' in parsed) return parsed.response;
  const settings = await getSettings();
  return json({ html: renderMarkdown(parsed.data.body, placeholders(settings)) });
};
