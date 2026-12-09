import { useEffect, useState } from 'react';
import { HomeEditor } from './HomeEditor';
import { SettingsEditor } from './SettingsEditor';
import { PageEditor, PagesList } from './Pages';
import { Messages } from './Messages';
import { Account } from './Account';
import { Overview } from './Overview';
import { Link } from './ui';

export interface AdminInfo {
  id: string;
  email: string;
  name: string;
}

const NAV = [
  { to: '/admin', label: 'Overview', icon: '◎' },
  { to: '/admin/home', label: 'Home page', icon: '⌂' },
  { to: '/admin/pages', label: 'Pages', icon: '❏' },
  { to: '/admin/messages', label: 'Messages', icon: '✉' },
  { to: '/admin/settings', label: 'Site settings', icon: '⚙' },
  { to: '/admin/account', label: 'Admins & account', icon: '☺' },
];

function usePath() {
  const [path, setPath] = useState(() => location.pathname.replace(/\/+$/, '') || '/admin');
  useEffect(() => {
    const on = () => {
      setPath(location.pathname.replace(/\/+$/, '') || '/admin');
      window.scrollTo(0, 0);
    };
    addEventListener('popstate', on);
    return () => removeEventListener('popstate', on);
  }, []);
  return path;
}

function Route({ path, admin }: { path: string; admin: AdminInfo }) {
  if (path === '/admin') return <Overview />;
  if (path === '/admin/home') return <HomeEditor />;
  if (path === '/admin/settings') return <SettingsEditor />;
  if (path === '/admin/pages') return <PagesList />;
  if (path === '/admin/pages/new') return <PageEditor id={null} />;
  const m = /^\/admin\/pages\/([0-9a-f-]{36})$/i.exec(path);
  if (m) return <PageEditor id={m[1]} />;
  if (path === '/admin/messages') return <Messages />;
  if (path === '/admin/account') return <Account admin={admin} />;
  return (
    <div className="panel">
      <h2>Not found</h2>
      <p className="muted">
        There's no admin screen at this address. <Link to="/admin">Go to the overview</Link>.
      </p>
    </div>
  );
}

export default function AdminApp({ admin }: { admin: AdminInfo }) {
  const path = usePath();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [path]);
  const active = (to: string) => (to === '/admin' ? path === '/admin' : path.startsWith(to));

  return (
    <div className="shell">
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="sidebar-top">
          <a href="/admin" className="brand" aria-label="Spool CMS">
            <span className="logo" />
            <span className="badge">CMS</span>
          </a>
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu">
            ☰
          </button>
        </div>
        <nav>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={`nav-link${active(n.to) ? ' active' : ''}`}>
              <span className="nav-icon" aria-hidden="true">
                {n.icon}
              </span>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a className="nav-link" href="/" target="_blank" rel="noopener">
            <span className="nav-icon">↗</span>View website
          </a>
          <div className="me">
            <span className="avatar">{(admin.name || admin.email)[0]?.toUpperCase()}</span>
            <span className="me-text">
              <strong>{admin.name || 'Admin'}</strong>
              <small>{admin.email}</small>
            </span>
          </div>
          <form method="post" action="/admin/logout">
            <button className="button small block" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="content">
        <Route path={path} admin={admin} />
      </main>
    </div>
  );
}
