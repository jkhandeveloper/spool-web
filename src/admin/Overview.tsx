import { api } from './api';
import { ErrorBox, Link, Loading, formatDate, useLoad } from './ui';

interface Stats {
  pages: number;
  drafts: number;
  unread: number;
  messages: number;
  lastEdit: string | null;
}

const SHORTCUTS = [
  { to: '/admin/home', title: 'Edit the home page', body: 'Headline, features, how it works, privacy promises, FAQ.' },
  { to: '/admin/pages', title: 'Legal & support pages', body: 'Privacy policy, terms, support and account deletion.' },
  { to: '/admin/settings', title: 'Store links & contact', body: 'App Store / Google Play links, emails, legal name, SEO.' },
  { to: '/admin/messages', title: 'Read messages', body: 'Questions and requests from the contact form.' },
];

export function Overview() {
  const q = useLoad(() => api<Stats>('/overview'));
  return (
    <div>
      <header className="page-head">
        <div>
          <h1>Welcome back</h1>
          <p className="muted">Changes you save go live on spoolapp.net right away.</p>
        </div>
      </header>
      {q.error ? (
        <ErrorBox message={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : (
        <div className="stats">
          <Link to="/admin/messages" className="stat">
            <span className="stat-value">{q.data.unread}</span>
            <span className="stat-label">Unread messages</span>
          </Link>
          <Link to="/admin/pages" className="stat">
            <span className="stat-value">{q.data.pages}</span>
            <span className="stat-label">Pages{q.data.drafts ? ` · ${q.data.drafts} draft` : ''}</span>
          </Link>
          <div className="stat">
            <span className="stat-value">{q.data.messages}</span>
            <span className="stat-label">Messages in total</span>
          </div>
          <div className="stat">
            <span className="stat-value small-value">{formatDate(q.data.lastEdit)}</span>
            <span className="stat-label">Last content change</span>
          </div>
        </div>
      )}
      <div className="shortcuts">
        {SHORTCUTS.map((s) => (
          <Link key={s.to} to={s.to} className="shortcut">
            <strong>{s.title} →</strong>
            <span className="muted">{s.body}</span>
          </Link>
        ))}
      </div>
      <div className="panel tip">
        <h2>App store checklist</h2>
        <ul className="checklist">
          <li>
            Privacy policy URL: <code>https://spoolapp.net/privacy</code>
          </li>
          <li>
            Terms of service URL: <code>https://spoolapp.net/terms</code>
          </li>
          <li>
            Support URL (App Store): <code>https://spoolapp.net/support</code>
          </li>
          <li>
            Account deletion URL (Google Play): <code>https://spoolapp.net/delete-account</code>
          </li>
          <li>Set the legal name, address and contact emails in Site settings before submitting.</li>
        </ul>
      </div>
    </div>
  );
}
