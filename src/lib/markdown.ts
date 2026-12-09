import { Marked, type Tokens } from 'marked';
import type { Settings } from './schemas';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const SAFE_HREF = /^(https?:\/\/|\/|#|mailto:|tel:)/i;

/**
 * Markdown with raw HTML disabled (rendered as text) and only safe link schemes,
 * so page content from the CMS can't inject scripts. Headings get ids for anchors.
 */
const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    heading({ tokens, depth }: Tokens.Heading) {
      const inner = this.parser.parseInline(tokens);
      return `<h${depth} id="${slugify(inner)}">${inner}</h${depth}>\n`;
    },
    link({ href, title, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      if (!SAFE_HREF.test(href)) return inner;
      const external = /^https?:\/\//i.test(href);
      return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}${
        external ? ' rel="noopener" target="_blank"' : ''
      }>${inner}</a>`;
    },
    image({ href, title, text }: Tokens.Image) {
      if (!/^(https:\/\/|\/)/i.test(href)) return escapeHtml(text);
      return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${
        title ? ` title="${escapeHtml(title)}"` : ''
      } loading="lazy" />`;
    },
  },
});

/** Placeholders usable in page bodies, filled from the site settings. */
export function placeholders(settings: Settings): Record<string, string> {
  return {
    siteName: settings.siteName,
    legalName: settings.legalName,
    legalAddress: settings.legalAddress || '(address available on request)',
    contactEmail: settings.contactEmail,
    supportEmail: settings.supportEmail,
    dashboardUrl: settings.dashboardUrl,
  };
}

export function fillPlaceholders(source: string, values: Record<string, string>): string {
  return source.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}

export function renderMarkdown(source: string, values: Record<string, string> = {}): string {
  return marked.parse(fillPlaceholders(source, values), { async: false });
}

/** Plain-text table of contents from `## ` headings. */
export function tableOfContents(source: string): { id: string; title: string }[] {
  return [...source.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const title = m[1].replace(/[*_`]/g, '').trim();
    return { id: slugify(escapeHtml(title)), title };
  });
}
