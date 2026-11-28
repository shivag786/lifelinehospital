import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

export function PageHead({ title, subtitle, crumbs, children }) {
  return (
    <div className="page-head">
      <div>
        {crumbs && <div className="crumbs">{crumbs.map((c, i) => <span key={i}>{c.to ? <Link to={c.to}>{c.label}</Link> : c.label}{i < crumbs.length - 1 && ' / '}</span>)}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="d-flex flex-wrap gap-2 align-items-center">{children}</div>}
    </div>
  );
}

export function Card({ title, subtitle, action, children, className = '', bodyClass = 'card-body' }) {
  return (
    <div className={`card-x ${className}`}>
      {(title || action) && <div className="card-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>}
      <div className={bodyClass}>{children}</div>
    </div>
  );
}

function useEscape(onClose) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
}

export function Modal({ title, onClose, children, footer, width = 520 }) {
  useEscape(onClose);
  return createPortal(
    <div className="modal-x" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="box" style={{ '--w': `${width}px` }}>
        <div className="box-head"><h2>{title}</h2><button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><i className="bi bi-x-lg" /></button></div>
        <div className="box-body">{children}</div>
        {footer && <div className="box-foot">{footer}</div>}
      </div>
    </div>, document.body);
}

export function Drawer({ title, icon, onClose, children, footer, wide }) {
  useEscape(onClose);
  return createPortal(
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className={`drawer ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          {icon}
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><i className="bi bi-x-lg" /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </aside>
    </>, document.body);
}

// ---- Promise-based confirm dialog: `if (await confirm({...})) ...` ----
let pushConfirm;
export function ConfirmHost() {
  const [req, setReq] = useState(null);
  useEffect(() => { pushConfirm = setReq; }, []);
  if (!req) return null;
  const done = (v) => { req.resolve(v); setReq(null); };
  return (
    <Modal title={req.title || 'Are you sure?'} onClose={() => done(false)} width={440}
      footer={<>
        <button type="button" className="btn btn-light" onClick={() => done(false)}>Cancel</button>
        <button type="button" className={`btn ${req.danger === false ? 'btn-primary' : 'btn-danger'}`} onClick={() => done(true)} autoFocus>{req.confirmLabel || 'Delete'}</button>
      </>}>
      <p className="mb-0 text-muted">{req.message}</p>
    </Modal>
  );
}
export const confirm = (opts) => new Promise((resolve) => pushConfirm?.({ ...opts, resolve }));

export const Spinner = ({ small }) => <div className={small ? '' : 'spin-center'}><div className={`spinner-border text-primary ${small ? 'spinner-border-sm' : ''}`} role="status"><span className="visually-hidden">Loading…</span></div></div>;

export function Empty({ icon = 'bi-inbox', title = 'Nothing here yet', text, children }) {
  return <div className="empty"><i className={`bi ${icon}`} /><div className="fw-semibold text-dark mb-1">{title}</div>{text && <p className="small mb-3">{text}</p>}{children}</div>;
}

const STATUS_ICON = { new: 'bi-hourglass-split', confirmed: 'bi-calendar-check', completed: 'bi-check-circle', cancelled: 'bi-x-circle',
  pending: 'bi-hourglass-split', approved: 'bi-check-circle', spam: 'bi-slash-circle', published: 'bi-globe2', draft: 'bi-pencil' };
export function StatusBadge({ status }) {
  return <span className={`badge-x st-${status}`}><i className={`bi ${STATUS_ICON[status] || 'bi-dot'}`} />{status?.[0].toUpperCase() + status?.slice(1)}</span>;
}

export function Switch({ checked, onChange, label, disabled, id }) {
  const uid = id || `sw-${Math.random().toString(36).slice(2, 8)}`;
  return (
    <div className="form-check form-switch m-0 d-inline-flex align-items-center gap-2">
      <input className="form-check-input" type="checkbox" role="switch" id={uid} checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label && <label className="form-check-label small" htmlFor={uid}>{label}</label>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…' }) {
  return <div className="search"><i className="bi bi-search" /><input type="search" className="form-control" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} /></div>;
}

const COLORS = ['#12907a', '#2a78d6', '#6250d6', '#eb6834', '#d55181', '#0d7a5f', '#a46a00'];
export function Avatar({ name = '?', src, color, small }) {
  if (src) return <img src={src} alt="" className={`avatar ${small ? 'sm' : ''}`} />;
  const bg = color || COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const ini = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <span className={`avatar ${small ? 'sm' : ''}`} style={{ background: bg }}>{ini}</span>;
}

export function timeAgo(d) {
  if (!d) return '—';
  const t = new Date(String(d).replace(' ', 'T'));
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
export const fmtDate = (d, time) => (d ? new Date(String(d).replace(' ', 'T')).toLocaleString('en-IN', time
  ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
  : { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function Thumb({ src, icon = 'bi-image', contain }) {
  if (src && src.startsWith('bi-')) return <span className="thumb"><i className={`bi ${src}`} /></span>;
  return <span className={`thumb ${contain ? 'contain' : ''}`}>{src ? <img src={src} alt="" /> : <i className={`bi ${icon}`} />}</span>;
}

export function Forbidden() {
  return <Empty icon="bi-shield-lock" title="You don't have access to this page" text="Ask a Super Admin to grant your role the required permission." />;
}
