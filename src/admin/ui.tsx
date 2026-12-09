import { useEffect, useRef, useState, type ReactNode } from 'react';

/* ---------- path-based draft state ---------- */

type Path = (string | number)[];

export function getIn(obj: unknown, path: Path): unknown {
  return path.reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string | number, unknown>)[k]), obj);
}

export function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  const copy = (Array.isArray(obj) ? [...obj] : { ...(obj as object) }) as Record<string | number, unknown>;
  copy[head] = setIn(copy[head], rest, value);
  return copy as T;
}

/** Number of mounted editors with unsaved changes (checked before in-app navigation). */
let unsaved = 0;

/** Editable copy of `initial` with dirty tracking and an unsaved-changes guard. */
export function useDraft<T>(initial: T) {
  const [draft, setDraft] = useState<T>(initial);
  const [base, setBase] = useState<T>(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(base);
  useEffect(() => {
    if (!dirty) return;
    unsaved++;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => {
      unsaved--;
      removeEventListener('beforeunload', warn);
    };
  }, [dirty]);
  return {
    draft,
    dirty,
    set: (path: Path, value: unknown) => setDraft((d) => setIn(d, path, value)),
    reset: (next: T) => {
      setDraft(next);
      setBase(next);
    },
    discard: () => setDraft(base),
  };
}

/* ---------- form controls ---------- */

interface FieldProps {
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  max?: number;
  placeholder?: string;
  type?: string;
}

function Counter({ value, max }: { value: string; max?: number }) {
  if (!max) return null;
  const over = value.length > max;
  return <span className={`counter${over ? ' over' : ''}`}>{value.length}/{max}</span>;
}

export function TextField({ label, hint, value, onChange, max, placeholder, type = 'text' }: FieldProps) {
  return (
    <label className="field">
      <span className="field-label">
        {label} <Counter value={value} max={max} />
      </span>
      <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

export function TextArea({ label, hint, value, onChange, max, placeholder, rows = 3 }: FieldProps & { rows?: number }) {
  return (
    <label className="field">
      <span className="field-label">
        {label} <Counter value={value} max={max} />
      </span>
      <textarea rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
      <span>
        {label}
        {hint && <small className="hint">{hint}</small>}
      </span>
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

/** An ordered list of items with add / remove / move up / move down. */
export function ListEditor<T>({
  label,
  items,
  onChange,
  make,
  render,
  itemLabel,
  max,
}: {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  make: () => T;
  render: (item: T, index: number) => ReactNode;
  itemLabel: (item: T, index: number) => string;
  max?: number;
}) {
  const move = (i: number, d: number) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="list-editor">
      <div className="list-head">
        <span className="field-label">
          {label} <span className="counter">{items.length}{max ? `/${max}` : ''}</span>
        </span>
        <button type="button" className="button small" disabled={max !== undefined && items.length >= max} onClick={() => onChange([...items, make()])}>
          + Add
        </button>
      </div>
      {items.length === 0 && <p className="muted small">Nothing here yet.</p>}
      {items.map((item, i) => (
        <details className="list-item" key={i} open={items.length <= 3}>
          <summary>
            <span className="item-index">{i + 1}</span>
            <span className="item-label">{itemLabel(item, i) || 'Untitled'}</span>
            <span className="item-actions" onClick={(e) => e.preventDefault()}>
              <button type="button" className="icon-btn" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="icon-btn" title="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button
                type="button"
                className="icon-btn danger"
                title="Remove"
                onClick={() => confirm('Remove this item?') && onChange(items.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </span>
          </summary>
          <div className="item-body">{render(item, i)}</div>
        </details>
      ))}
    </div>
  );
}

export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h2>{title}</h2>
        {description && <p className="muted">{description}</p>}
      </header>
      <div className="stack">{children}</div>
    </section>
  );
}

/** Sticky bar with Save / Discard, shown on editors. */
export function SaveBar({ dirty, saving, onSave, onDiscard, error, savedAt }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void; error?: string; savedAt?: string }) {
  return (
    <div className={`savebar${dirty ? ' dirty' : ''}`}>
      <span className="savebar-status">
        {error ? <span className="err-text">{error}</span> : dirty ? 'You have unsaved changes' : savedAt ? `All changes saved · ${savedAt}` : 'No changes'}
      </span>
      <div className="row">
        <button type="button" className="button" disabled={!dirty || saving} onClick={onDiscard}>
          Discard
        </button>
        <button type="button" className="button primary" disabled={!dirty || saving} onClick={onSave}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}

export function Loading() {
  return <div className="loading">Loading…</div>;
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="alert err">
      {message} {retry && <button className="button small" onClick={retry}>Try again</button>}
    </div>
  );
}

/** Simple data loader for a GET endpoint. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const seq = useRef(0);
  const run = () => {
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    load().then(
      (data) => n === seq.current && setState({ data, loading: false }),
      (e: unknown) => n === seq.current && setState({ error: e instanceof Error ? e.message : String(e), loading: false }),
    );
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, deps);
  return { ...state, reload: run };
}

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function navigate(to: string) {
  if (unsaved > 0 && !confirm('You have unsaved changes. Leave without saving?')) return;
  history.pushState(null, '', to);
  dispatchEvent(new PopStateEvent('popstate'));
}

export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
