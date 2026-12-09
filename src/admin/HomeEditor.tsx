import { useEffect, useState } from 'react';
import { api, errorMessage } from './api';
import { ErrorBox, ListEditor, Loading, SaveBar, Section, Select, TextArea, TextField, Toggle, formatDate, useDraft, useLoad } from './ui';
import { FEATURE_ICONS, HomeSchema, firstIssue, type Home } from '../lib/schemas';

interface Block<T> {
  key: string;
  data: T;
  updatedAt: string;
  updatedBy: string | null;
}

/** Shared loader/saver for a site block (home, settings). */
export function useBlock<T>(key: string, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: import('zod').ZodError } }) {
  const q = useLoad(() => api<Block<T>>(`/blocks/${key}`), [key]);
  const d = useDraft<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [meta, setMeta] = useState<{ updatedAt: string; updatedBy: string | null }>();

  useEffect(() => {
    if (q.data) {
      d.reset(q.data.data);
      setMeta({ updatedAt: q.data.updatedAt, updatedBy: q.data.updatedBy });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  async function save() {
    setError(undefined);
    const parsed = schema.safeParse(d.draft);
    if (!parsed.success) return setError(firstIssue(parsed.error));
    setSaving(true);
    try {
      const saved = await api<Block<T>>(`/blocks/${key}`, { method: 'PUT', body: { data: parsed.data } });
      d.reset(saved.data);
      setMeta({ updatedAt: saved.updatedAt, updatedBy: saved.updatedBy });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return { q, d, saving, error, meta, save, discard: () => (setError(undefined), d.discard()) };
}

export function HomeEditor() {
  const { q, d, saving, error, meta, save, discard } = useBlock<Home>('home', HomeSchema);
  if (q.error) return <ErrorBox message={q.error} retry={q.reload} />;
  const h = d.draft;
  if (!h) return <Loading />;
  const set = (path: (string | number)[]) => (v: unknown) => d.set(path, v);

  return (
    <div className="editor">
      <header className="page-head">
        <div>
          <h1>Home page</h1>
          <p className="muted">
            Every section of <a href="/" target="_blank" rel="noopener">spoolapp.net</a>. Leave a list empty to hide that section.
          </p>
        </div>
        <a className="button" href="/" target="_blank" rel="noopener">
          View live ↗
        </a>
      </header>

      <Section title="Hero" description="The first thing visitors see.">
        <TextField label="Eyebrow" value={h.hero.eyebrow} max={80} onChange={set(['hero', 'eyebrow'])} />
        <TextArea label="Headline" value={h.hero.title} max={140} rows={2} onChange={set(['hero', 'title'])} />
        <TextArea label="Subtitle" value={h.hero.subtitle} max={400} onChange={set(['hero', 'subtitle'])} />
        <div className="grid-2">
          <TextField label="Primary button text" value={h.hero.primaryCta.label} max={40} onChange={set(['hero', 'primaryCta', 'label'])} />
          <TextField label="Primary button link" value={h.hero.primaryCta.href} hint="e.g. #download or /contact" onChange={set(['hero', 'primaryCta', 'href'])} />
          <TextField label="Secondary button text" value={h.hero.secondaryCta.label} max={40} onChange={set(['hero', 'secondaryCta', 'label'])} />
          <TextField label="Secondary button link" value={h.hero.secondaryCta.href} onChange={set(['hero', 'secondaryCta', 'href'])} />
        </div>
        <TextField label="Small note under the buttons" value={h.hero.note} max={160} onChange={set(['hero', 'note'])} />
      </Section>

      <Section title="Introduction" description="A short paragraph after the hero. Blank lines start a new paragraph.">
        <TextField label="Title" value={h.intro.title} max={140} onChange={set(['intro', 'title'])} />
        <TextArea label="Text" value={h.intro.body} max={1200} rows={5} onChange={set(['intro', 'body'])} />
      </Section>

      <Section title="Features">
        <TextField label="Title" value={h.features.title} max={140} onChange={set(['features', 'title'])} />
        <TextArea label="Subtitle" value={h.features.subtitle} max={400} onChange={set(['features', 'subtitle'])} />
        <ListEditor
          label="Feature cards"
          max={12}
          items={h.features.items}
          onChange={set(['features', 'items'])}
          make={() => ({ icon: 'journal' as const, title: '', body: '' })}
          itemLabel={(f) => f.title}
          render={(f, i) => (
            <>
              <div className="grid-2">
                <TextField label="Title" value={f.title} max={80} onChange={set(['features', 'items', i, 'title'])} />
                <Select label="Icon" value={f.icon} options={FEATURE_ICONS} onChange={set(['features', 'items', i, 'icon'])} />
              </div>
              <TextArea label="Description" value={f.body} max={400} onChange={set(['features', 'items', i, 'body'])} />
            </>
          )}
        />
      </Section>

      <Section title="How it works">
        <TextField label="Title" value={h.howItWorks.title} max={140} onChange={set(['howItWorks', 'title'])} />
        <TextArea label="Subtitle" value={h.howItWorks.subtitle} max={400} onChange={set(['howItWorks', 'subtitle'])} />
        <ListEditor
          label="Steps"
          max={8}
          items={h.howItWorks.steps}
          onChange={set(['howItWorks', 'steps'])}
          make={() => ({ title: '', body: '' })}
          itemLabel={(s) => s.title}
          render={(s, i) => (
            <>
              <TextField label="Title" value={s.title} max={80} onChange={set(['howItWorks', 'steps', i, 'title'])} />
              <TextArea label="Description" value={s.body} max={400} onChange={set(['howItWorks', 'steps', i, 'body'])} />
            </>
          )}
        />
      </Section>

      <Section title="Privacy">
        <TextField label="Title" value={h.privacy.title} max={140} onChange={set(['privacy', 'title'])} />
        <TextArea label="Text" value={h.privacy.body} max={800} rows={4} onChange={set(['privacy', 'body'])} />
        <ListEditor
          label="Promises"
          max={10}
          items={h.privacy.points}
          onChange={set(['privacy', 'points'])}
          make={() => ''}
          itemLabel={(p) => p}
          render={(p, i) => <TextField label="Text" value={p} max={200} onChange={set(['privacy', 'points', i])} />}
        />
        <div className="grid-2">
          <TextField label="Link text" value={h.privacy.link.label} max={40} onChange={set(['privacy', 'link', 'label'])} />
          <TextField label="Link" value={h.privacy.link.href} onChange={set(['privacy', 'link', 'href'])} />
        </div>
      </Section>

      <Section title="Quote">
        <Toggle label="Show the quote" checked={h.quote.enabled} onChange={set(['quote', 'enabled'])} />
        <TextArea label="Quote" value={h.quote.text} max={300} onChange={set(['quote', 'text'])} />
        <TextField label="Attribution" value={h.quote.attribution} max={100} onChange={set(['quote', 'attribution'])} />
      </Section>

      <Section title="FAQ">
        <TextField label="Title" value={h.faq.title} max={140} onChange={set(['faq', 'title'])} />
        <ListEditor
          label="Questions"
          max={24}
          items={h.faq.items}
          onChange={set(['faq', 'items'])}
          make={() => ({ question: '', answer: '' })}
          itemLabel={(f) => f.question}
          render={(f, i) => (
            <>
              <TextField label="Question" value={f.question} max={200} onChange={set(['faq', 'items', i, 'question'])} />
              <TextArea label="Answer" value={f.answer} max={1500} rows={4} onChange={set(['faq', 'items', i, 'answer'])} />
            </>
          )}
        />
      </Section>

      <Section title="Download banner" description="The dark banner at the bottom with the App Store and Google Play buttons (links are in Site settings).">
        <TextField label="Title" value={h.cta.title} max={140} onChange={set(['cta', 'title'])} />
        <TextArea label="Text" value={h.cta.body} max={400} onChange={set(['cta', 'body'])} />
      </Section>

      <SaveBar
        dirty={d.dirty}
        saving={saving}
        onSave={save}
        onDiscard={discard}
        error={error}
        savedAt={meta ? `${formatDate(meta.updatedAt)}${meta.updatedBy ? ` by ${meta.updatedBy}` : ''}` : undefined}
      />
    </div>
  );
}
