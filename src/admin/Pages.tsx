import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import { ErrorBox, Link, Loading, SaveBar, TextArea, TextField, Toggle, formatDate, navigate, useDraft, useLoad } from './ui';
import { PageInputSchema, firstIssue, type PageInput } from '../lib/schemas';

interface PageSummary {
  id: string;
  slug: string;
  title: string;
  published: boolean;
  showInHeader: boolean;
  showInFooter: boolean;
  sortOrder: number;
  updatedAt: string;
  updatedBy: string | null;
}
type Page = PageSummary & PageInput & { createdAt: string };

export function PagesList() {
  const q = useLoad(() => api<PageSummary[]>('/pages'));
  return (
    <div>
      <header className="page-head">
        <div>
          <h1>Pages</h1>
          <p className="muted">Legal, support and any other pages, written in Markdown. Each one lives at spoolapp.net/&lt;address&gt;.</p>
        </div>
        <Link to="/admin/pages/new" className="button primary">
          + New page
        </Link>
      </header>
      {q.error ? (
        <ErrorBox message={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Address</th>
                <th>Status</th>
                <th>Shown in</th>
                <th>Last edited</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((p) => (
                <tr key={p.id} className="clickable" onClick={() => navigate(`/admin/pages/${p.id}`)}>
                  <td>
                    <Link to={`/admin/pages/${p.id}`} className="strong">
                      {p.title}
                    </Link>
                  </td>
                  <td>
                    <code>/{p.slug}</code>
                  </td>
                  <td>{p.published ? <span className="pill ok">Published</span> : <span className="pill">Draft</span>}</td>
                  <td className="muted">{[p.showInHeader && 'Header', p.showInFooter && 'Footer'].filter(Boolean).join(', ') || '—'}</td>
                  <td className="muted">
                    {formatDate(p.updatedAt)}
                    {p.updatedBy && p.updatedBy !== 'seed' ? ` · ${p.updatedBy}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const EMPTY: PageInput = {
  slug: '',
  title: '',
  description: '',
  body: '## Heading\n\nWrite your page here.\n',
  published: false,
  showInHeader: false,
  showInFooter: true,
  sortOrder: 50,
};

const toInput = (p: Page): PageInput => ({
  slug: p.slug,
  title: p.title,
  description: p.description,
  body: p.body,
  published: p.published,
  showInHeader: p.showInHeader,
  showInFooter: p.showInFooter,
  sortOrder: p.sortOrder,
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

function usePreview(body: string) {
  const [html, setHtml] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      api<{ html: string }>('/preview', { method: 'POST', body: { body } }).then(
        (r) => setHtml(r.html),
        () => undefined,
      );
    }, 350);
    return () => clearTimeout(timer.current);
  }, [body]);
  return html;
}

const MD_HELP = `## Heading · ### Smaller heading
**bold** · *italic* · [link text](https://…) · - bullet list · 1. numbered list
> quote · | table | header | · --- (divider)
Placeholders: {{siteName}} {{legalName}} {{legalAddress}} {{contactEmail}} {{supportEmail}} {{dashboardUrl}}`;

export function PageEditor({ id }: { id: string | null }) {
  const isNew = id === null;
  const q = useLoad(() => (id ? api<Page>(`/pages/${id}`) : Promise.resolve(null)), [id]);
  const d = useDraft<PageInput>(EMPTY);
  const [page, setPage] = useState<Page | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [tab, setTab] = useState<'write' | 'preview' | 'split'>('split');
  const preview = usePreview(d.draft.body);

  useEffect(() => {
    if (q.data) {
      setPage(q.data);
      d.reset(toInput(q.data));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  if (q.error) return <ErrorBox message={q.error} retry={q.reload} />;
  if (!isNew && !page) return <Loading />;

  const p = d.draft;
  const set = (key: keyof PageInput) => (v: unknown) => d.set([key], v);

  async function save() {
    setError(undefined);
    const parsed = PageInputSchema.safeParse(p);
    if (!parsed.success) return setError(firstIssue(parsed.error));
    setSaving(true);
    try {
      const saved = await api<Page>(isNew ? '/pages' : `/pages/${id}`, {
        method: isNew ? 'POST' : 'PUT',
        body: parsed.data,
      });
      d.reset(toInput(saved));
      setPage(saved);
      if (isNew) navigate(`/admin/pages/${saved.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id || !confirm(`Delete “${page?.title}”? This can't be undone.`)) return;
    try {
      await api(`/pages/${id}`, { method: 'DELETE' });
      d.reset(p); // clear the unsaved-changes guard
      navigate('/admin/pages');
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="editor">
      <header className="page-head">
        <div>
          <Link to="/admin/pages" className="muted small">
            ← All pages
          </Link>
          <h1>{isNew ? 'New page' : page?.title}</h1>
          {page && (
            <p className="muted">
              {page.published ? (
                <a href={`/${page.slug}`} target="_blank" rel="noopener">
                  spoolapp.net/{page.slug} ↗
                </a>
              ) : (
                'Draft: not visible on the website'
              )}
            </p>
          )}
        </div>
        {!isNew && (
          <button className="button danger" onClick={remove}>
            Delete page
          </button>
        )}
      </header>

      <section className="panel">
        <div className="grid-2">
          <TextField
            label="Title"
            value={p.title}
            max={160}
            onChange={(v) => {
              d.set(['title'], v);
              if (!slugTouched) d.set(['slug'], slugify(v));
            }}
          />
          <TextField
            label="Address"
            value={p.slug}
            max={80}
            hint={<>spoolapp.net/{p.slug || '…'}. Changing it breaks existing links (for example in the app stores).</>}
            onChange={(v) => {
              setSlugTouched(true);
              d.set(['slug'], v.toLowerCase());
            }}
          />
        </div>
        <TextArea label="Search description" value={p.description} max={300} rows={2} hint="Shown in Google results and link previews." onChange={set('description')} />
        <div className="toggles">
          <Toggle label="Published" hint="Visible on the website" checked={p.published} onChange={set('published')} />
          <Toggle label="Show in header" checked={p.showInHeader} onChange={set('showInHeader')} />
          <Toggle label="Show in footer" checked={p.showInFooter} onChange={set('showInFooter')} />
          <label className="field narrow-field">
            <span className="field-label">Order</span>
            <input type="number" value={p.sortOrder} onChange={(e) => d.set(['sortOrder'], Number(e.target.value) || 0)} />
          </label>
        </div>
      </section>

      <section className="panel md-panel">
        <div className="md-toolbar">
          <div className="tabs" role="tablist">
            {(['write', 'split', 'preview'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
                {t === 'write' ? 'Write' : t === 'split' ? 'Side by side' : 'Preview'}
              </button>
            ))}
          </div>
          <span className="muted small">{p.body.length.toLocaleString()} characters</span>
        </div>
        <div className={`md-area ${tab}`}>
          {tab !== 'preview' && (
            <textarea className="md-input" value={p.body} onChange={(e) => d.set(['body'], e.target.value)} spellCheck aria-label="Page content (Markdown)" />
          )}
          {tab !== 'write' && <div className="md-preview prose" dangerouslySetInnerHTML={{ __html: preview }} />}
        </div>
        <pre className="md-help">{MD_HELP}</pre>
      </section>

      <SaveBar
        dirty={d.dirty || isNew}
        saving={saving}
        onSave={save}
        onDiscard={() => (isNew ? navigate('/admin/pages') : d.discard())}
        error={error}
        savedAt={page ? `${formatDate(page.updatedAt)}${page.updatedBy ? ` by ${page.updatedBy}` : ''}` : undefined}
      />
    </div>
  );
}
