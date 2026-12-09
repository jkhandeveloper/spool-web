// Seeds the initial website content (db/seed). Existing rows are left alone,
// so content edited in /admin is never overwritten.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SEED = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'seed');

/** Parses a `---` front-matter block of `key: value` lines. */
function parsePage(source) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(source);
  if (!m) throw new Error('page is missing front matter');
  const meta = Object.fromEntries(
    m[1].split('\n').filter(Boolean).map((line) => {
      const i = line.indexOf(':');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
  );
  return { meta, body: m[2].trim() + '\n' };
}

/** @param {import('pg').PoolClient} client */
export async function up(client) {
  for (const key of ['settings', 'home']) {
    const data = JSON.parse(await readFile(path.join(SEED, `${key}.json`), 'utf8'));
    await client.query(
      `INSERT INTO site_blocks (key, data, updated_by) VALUES ($1, $2, 'seed')
       ON CONFLICT (key) DO NOTHING`,
      [key, data],
    );
  }
  const files = (await readdir(path.join(SEED, 'pages'))).filter((f) => f.endsWith('.md')).sort();
  for (const file of files) {
    const { meta, body } = parsePage(await readFile(path.join(SEED, 'pages', file), 'utf8'));
    await client.query(
      `INSERT INTO pages (slug, title, description, body, show_in_header, show_in_footer, sort_order, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'seed')
       ON CONFLICT (slug) DO NOTHING`,
      [
        meta.slug,
        meta.title,
        meta.description ?? '',
        body,
        meta.showInHeader === 'true',
        meta.showInFooter !== 'false',
        Number(meta.sortOrder ?? 0),
      ],
    );
  }
}
