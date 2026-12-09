import { db } from './db';
import { HomeSchema, SettingsSchema, type Home, type Settings } from './schemas';

export interface PageRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  published: boolean;
  showInHeader: boolean;
  showInFooter: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

export type NavPage = Pick<PageRow, 'slug' | 'title' | 'showInHeader' | 'showInFooter'>;

export const PAGE_COLUMNS = `id, slug, title, description, body, published,
  show_in_header AS "showInHeader", show_in_footer AS "showInFooter",
  sort_order AS "sortOrder", created_at AS "createdAt", updated_at AS "updatedAt",
  updated_by AS "updatedBy"`;

// Public pages read the same few rows on every request: cache them briefly.
// Admin writes call invalidateContent(), so edits show up immediately.
const TTL_MS = 30_000;
const cache = new Map<string, { at: number; value: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}

export function invalidateContent() {
  cache.clear();
}

async function loadBlock(key: string): Promise<unknown> {
  const { rows } = await db.query<{ data: unknown }>('SELECT data FROM site_blocks WHERE key = $1', [key]);
  return rows[0]?.data;
}

export function getSettings(): Promise<Settings> {
  return cached('block:settings', async () => SettingsSchema.parse(await loadBlock('settings')));
}

export function getHome(): Promise<Home> {
  return cached('block:home', async () => HomeSchema.parse(await loadBlock('home')));
}

export function getNavPages(): Promise<NavPage[]> {
  return cached('nav', async () => {
    const { rows } = await db.query<NavPage>(
      `SELECT slug, title, show_in_header AS "showInHeader", show_in_footer AS "showInFooter"
       FROM pages WHERE published ORDER BY sort_order, title`,
    );
    return rows;
  });
}

export function getPublishedPage(slug: string): Promise<PageRow | null> {
  return cached(`page:${slug}`, async () => {
    const { rows } = await db.query<PageRow>(
      `SELECT ${PAGE_COLUMNS} FROM pages WHERE slug = $1 AND published`,
      [slug],
    );
    return rows[0] ?? null;
  });
}

export function getSitemapPages(): Promise<Pick<PageRow, 'slug' | 'updatedAt'>[]> {
  return cached('sitemap', async () => {
    const { rows } = await db.query<Pick<PageRow, 'slug' | 'updatedAt'>>(
      `SELECT slug, updated_at AS "updatedAt" FROM pages WHERE published ORDER BY sort_order`,
    );
    return rows;
  });
}
