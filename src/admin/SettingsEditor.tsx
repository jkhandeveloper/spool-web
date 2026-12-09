import { useBlock } from './HomeEditor';
import { ErrorBox, Loading, SaveBar, Section, TextArea, TextField, Toggle, formatDate } from './ui';
import { SettingsSchema, type Settings } from '../lib/schemas';

export function SettingsEditor() {
  const { q, d, saving, error, meta, save, discard } = useBlock<Settings>('settings', SettingsSchema);
  if (q.error) return <ErrorBox message={q.error} retry={q.reload} />;
  const s = d.draft;
  if (!s) return <Loading />;
  const set = (path: (string | number)[]) => (v: unknown) => d.set(path, v);

  return (
    <div className="editor">
      <header className="page-head">
        <div>
          <h1>Site settings</h1>
          <p className="muted">Used across every page: header, footer, legal pages and search results.</p>
        </div>
      </header>

      <Section title="Brand">
        <div className="grid-2">
          <TextField label="Site name" value={s.siteName} max={60} onChange={set(['siteName'])} />
          <TextField label="Tagline" value={s.tagline} max={160} onChange={set(['tagline'])} />
        </div>
      </Section>

      <Section
        title="Company & contact"
        description="Shown in the footer and filled into the legal pages wherever they say {{legalName}}, {{legalAddress}}, {{contactEmail}} or {{supportEmail}}."
      >
        <div className="grid-2">
          <TextField label="Legal name (person or company operating Spool)" value={s.legalName} max={120} onChange={set(['legalName'])} />
          <TextField label="Postal address" value={s.legalAddress} max={300} onChange={set(['legalAddress'])} />
          <TextField label="Contact email" type="email" value={s.contactEmail} onChange={set(['contactEmail'])} />
          <TextField label="Support email" type="email" value={s.supportEmail} onChange={set(['supportEmail'])} />
        </div>
      </Section>

      <Section title="App links" description="Leave a store link empty to show a “Coming soon” badge.">
        <TextField label="App Store URL" value={s.appStoreUrl} placeholder="https://apps.apple.com/app/…" onChange={set(['appStoreUrl'])} />
        <TextField label="Google Play URL" value={s.playStoreUrl} placeholder="https://play.google.com/store/apps/details?id=net.spoolapp.spool" onChange={set(['playStoreUrl'])} />
        <TextField label="Web dashboard URL" value={s.dashboardUrl} onChange={set(['dashboardUrl'])} />
      </Section>

      <Section title="Search & sharing" description="The home page title and description in Google results and link previews.">
        <TextField label="Title" value={s.seo.title} max={70} onChange={set(['seo', 'title'])} />
        <TextArea label="Description" value={s.seo.description} max={170} onChange={set(['seo', 'description'])} />
        <div className="serp">
          <span className="serp-url">spoolapp.net</span>
          <span className="serp-title">{s.seo.title || 'Title'}</span>
          <span className="serp-desc">{s.seo.description || 'Description'}</span>
        </div>
      </Section>

      <Section title="Announcement bar" description="A thin bar above the header on every page.">
        <Toggle label="Show the announcement" checked={s.announcement.enabled} onChange={set(['announcement', 'enabled'])} />
        <TextField label="Text" value={s.announcement.text} max={200} onChange={set(['announcement', 'text'])} />
        <TextField label="Link (optional)" value={s.announcement.link} onChange={set(['announcement', 'link'])} />
      </Section>

      <Section title="Social profiles" description="Empty ones are hidden.">
        <div className="grid-2">
          <TextField label="Instagram" value={s.social.instagram} onChange={set(['social', 'instagram'])} />
          <TextField label="X" value={s.social.x} onChange={set(['social', 'x'])} />
          <TextField label="LinkedIn" value={s.social.linkedin} onChange={set(['social', 'linkedin'])} />
        </div>
      </Section>

      <Section title="Crisis notice" description="Shown in the footer of every page and on the contact page.">
        <TextArea label="Text" value={s.crisisNote} max={400} rows={3} onChange={set(['crisisNote'])} />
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
