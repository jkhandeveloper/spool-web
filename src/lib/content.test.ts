import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HomeSchema, PageInputSchema, SettingsSchema, slugSchema } from './schemas';
import { fillPlaceholders, placeholders, renderMarkdown, tableOfContents } from './markdown';

const seed = (f: string) => JSON.parse(readFileSync(new URL(`../../db/seed/${f}`, import.meta.url), 'utf8'));

describe('seed content', () => {
  it('matches the CMS schemas', () => {
    expect(SettingsSchema.safeParse(seed('settings.json')).success).toBe(true);
    expect(HomeSchema.safeParse(seed('home.json')).success).toBe(true);
  });

  it('has the pages the app stores ask for, with valid slugs', () => {
    const dir = new URL('../../db/seed/pages/', import.meta.url);
    const slugs = readdirSync(dir).map((f) => /^slug: (.+)$/m.exec(readFileSync(new URL(f, dir), 'utf8'))?.[1]);
    expect(slugs).toEqual(expect.arrayContaining(['privacy', 'terms', 'support', 'delete-account']));
    for (const s of slugs) expect(slugSchema.safeParse(s).success).toBe(true);
  });

  it('only uses known placeholders', () => {
    const known = Object.keys(placeholders(SettingsSchema.parse(seed('settings.json'))));
    const dir = new URL('../../db/seed/pages/', import.meta.url);
    for (const f of readdirSync(dir)) {
      for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/\{\{\s*(\w+)\s*\}\}/g)) {
        expect(known, `${f} uses {{${m[1]}}}`).toContain(m[1]);
      }
    }
  });
});

describe('markdown', () => {
  it('escapes raw HTML', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(html).not.toMatch(/<script|<img/);
    expect(html).toContain('&lt;script&gt;');
  });

  it('drops unsafe link schemes but keeps safe ones', () => {
    expect(renderMarkdown('[a](javascript:alert(1))')).not.toContain('href="javascript');
    expect(renderMarkdown('[a](/privacy)')).toContain('href="/privacy"');
    expect(renderMarkdown('[a](https://x.test)')).toContain('rel="noopener"');
  });

  it('fills placeholders and leaves unknown ones', () => {
    expect(fillPlaceholders('{{a}} {{ b }} {{c}}', { a: '1', b: '2' })).toBe('1 2 {{c}}');
  });

  it('gives headings ids that match the table of contents', () => {
    const src = '## Who we share information with\n\n## Data & you';
    const html = renderMarkdown(src);
    for (const t of tableOfContents(src)) expect(html).toContain(`id="${t.id}"`);
  });
});

describe('page input', () => {
  const base = { title: 'T', description: '', body: '', published: true, showInHeader: false, showInFooter: true, sortOrder: 0 };
  it('rejects reserved and malformed slugs', () => {
    for (const slug of ['admin', 'api', 'contact', 'Has Space', 'a--b', '-x']) {
      expect(PageInputSchema.safeParse({ ...base, slug }).success, slug).toBe(false);
    }
    expect(PageInputSchema.safeParse({ ...base, slug: 'cookie-policy' }).success).toBe(true);
  });
});
