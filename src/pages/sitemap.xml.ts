import type { APIRoute } from 'astro';
import { getSitemapPages } from '../lib/content';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const GET: APIRoute = async ({ site, url }) => {
  const base = site ?? new URL(url.origin);
  const pages = await getSitemapPages();
  const urls = [
    { loc: new URL('/', base).href, lastmod: undefined as string | undefined },
    { loc: new URL('/contact', base).href, lastmod: undefined },
    ...pages.map((p) => ({ loc: new URL(`/${p.slug}`, base).href, lastmod: new Date(p.updatedAt).toISOString() })),
  ];
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
      .join('\n') +
    '\n</urlset>\n';
  return new Response(body, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
};
