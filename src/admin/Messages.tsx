import { useState } from 'react';
import { api, errorMessage } from './api';
import { ErrorBox, Loading, formatDate, useLoad } from './ui';
import { CONTACT_TOPICS } from '../lib/schemas';

interface Message {
  id: string;
  name: string;
  email: string;
  topic: keyof typeof CONTACT_TOPICS;
  message: string;
  createdAt: string;
  readAt: string | null;
}

export function Messages() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const q = useLoad(() => api<Message[]>(`/messages?filter=${filter}`), [filter]);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  async function mark(m: Message, read: boolean) {
    try {
      await api(`/messages/${m.id}`, { method: 'PATCH', body: { read } });
      q.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function remove(m: Message) {
    if (!confirm(`Delete the message from ${m.name}?`)) return;
    try {
      await api(`/messages/${m.id}`, { method: 'DELETE' });
      q.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  function toggle(m: Message) {
    setOpen(open === m.id ? null : m.id);
    if (!m.readAt) void mark(m, true);
  }

  return (
    <div>
      <header className="page-head">
        <div>
          <h1>Messages</h1>
          <p className="muted">Sent through the contact form at spoolapp.net/contact. Reply by email.</p>
        </div>
        <div className="tabs">
          {(['all', 'unread'] as const).map((f) => (
            <button key={f} className={`tab${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : 'Unread'}
            </button>
          ))}
        </div>
      </header>
      {error && <ErrorBox message={error} />}
      {q.error ? (
        <ErrorBox message={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : q.data.length === 0 ? (
        <div className="panel empty">
          <p className="muted">{filter === 'unread' ? 'No unread messages.' : 'No messages yet.'}</p>
        </div>
      ) : (
        <div className="messages">
          {q.data.map((m) => (
            <article key={m.id} className={`message${m.readAt ? '' : ' unread'}${open === m.id ? ' open' : ''}`}>
              <button className="message-head" onClick={() => toggle(m)} aria-expanded={open === m.id}>
                <span className="dot" aria-label={m.readAt ? 'Read' : 'Unread'} />
                <span className="message-from">
                  <strong>{m.name}</strong>
                  <small>{m.email}</small>
                </span>
                <span className="pill">{CONTACT_TOPICS[m.topic] ?? m.topic}</span>
                <span className="message-snippet">{m.message}</span>
                <time className="muted small">{formatDate(m.createdAt)}</time>
              </button>
              {open === m.id && (
                <div className="message-body">
                  <p>{m.message}</p>
                  <div className="row">
                    <a
                      className="button primary small"
                      href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: your message to Spool (${CONTACT_TOPICS[m.topic] ?? m.topic})`)}`}
                    >
                      Reply by email
                    </a>
                    <button className="button small" onClick={() => mark(m, !m.readAt)}>
                      Mark as {m.readAt ? 'unread' : 'read'}
                    </button>
                    <button className="button small danger" onClick={() => remove(m)}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
