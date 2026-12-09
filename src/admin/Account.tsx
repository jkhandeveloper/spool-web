import { useState, type FormEvent } from 'react';
import { api, errorMessage } from './api';
import { ErrorBox, Loading, Section, TextField, formatDate, useLoad } from './ui';
import type { AdminInfo } from './AdminApp';

interface AdminRow {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export function Account({ admin }: { admin: AdminInfo }) {
  return (
    <div className="editor">
      <header className="page-head">
        <div>
          <h1>Admins &amp; account</h1>
          <p className="muted">Everyone listed here can edit the website.</p>
        </div>
      </header>
      <ChangePassword />
      <Admins me={admin} />
    </div>
  );
}

function ChangePassword() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirmPw, setConfirm] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPw) return setMsg({ ok: false, text: 'The new passwords don’t match.' });
    setBusy(true);
    setMsg(undefined);
    try {
      await api('/me/password', { method: 'POST', body: { currentPassword, newPassword } });
      setCurrent('');
      setNew('');
      setConfirm('');
      setMsg({ ok: true, text: 'Password changed. Other sessions were signed out.' });
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Change your password">
      <form onSubmit={submit} className="stack">
        <TextField label="Current password" type="password" value={currentPassword} onChange={setCurrent} />
        <div className="grid-2">
          <TextField label="New password" type="password" value={newPassword} hint="At least 10 characters." onChange={setNew} />
          <TextField label="Repeat new password" type="password" value={confirmPw} onChange={setConfirm} />
        </div>
        {msg && <div className={`alert ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div>}
        <div>
          <button className="button primary" disabled={busy || !currentPassword || !newPassword}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </Section>
  );
}

function Admins({ me }: { me: AdminInfo }) {
  const q = useLoad(() => api<AdminRow[]>('/users'));
  const [form, setForm] = useState({ email: '', name: '', password: '' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api('/users', { method: 'POST', body: form });
      setForm({ email: '', name: '', password: '' });
      q.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function remove(u: AdminRow) {
    if (!confirm(`Remove ${u.email}? They will no longer be able to sign in.`)) return;
    try {
      await api(`/users/${u.id}`, { method: 'DELETE' });
      q.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Section title="Admins">
      {q.error ? (
        <ErrorBox message={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Last sign-in</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name || '—'}</td>
                  <td>
                    {u.email} {u.id === me.id && <span className="pill">You</span>}
                  </td>
                  <td className="muted">{formatDate(u.lastLoginAt)}</td>
                  <td className="right">
                    {u.id !== me.id && (
                      <button className="button small danger" onClick={() => remove(u)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form onSubmit={add} className="stack add-admin">
        <h3>Add an admin</h3>
        <div className="grid-3">
          <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} />
          <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} />
          <TextField label="Temporary password" type="password" value={form.password} hint="10+ characters. Ask them to change it." onChange={(password) => setForm({ ...form, password })} />
        </div>
        {error && <div className="alert err">{error}</div>}
        <div>
          <button className="button primary" disabled={busy || !form.email || !form.password}>
            {busy ? 'Adding…' : 'Add admin'}
          </button>
        </div>
      </form>
    </Section>
  );
}
