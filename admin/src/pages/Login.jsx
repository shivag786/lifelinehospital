import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="login-wrap">
      <div className="login-art">
        {[[420, -120, -80], [300, 'auto', 60], [620, 200, -260]].map(([s, t, r], i) => <span key={i} className="ring" style={{ width: s, height: s, top: t, right: r, bottom: t === 'auto' ? -80 : undefined }} />)}
        <div className="d-flex align-items-center gap-2 position-relative">
          <span className="bg-white rounded-3 p-2 d-inline-grid"><img src="/assets/images/favicon.png" alt="" width="28" /></span>
          <strong className="font-display fs-5">Lifeline Hospital</strong>
        </div>
        <div className="position-relative" style={{ maxWidth: 460 }}>
          <h1 className="display-6 fw-semibold mb-3">Manage your hospital website in one place.</h1>
          <p className="opacity-75 mb-4">Arrange page sections with drag &amp; drop, update doctors and services, publish health articles and follow up on appointment requests.</p>
          <div className="d-flex flex-wrap gap-3 small">
            {[['bi-grid-1x2', 'Page builder'], ['bi-calendar2-heart', 'Appointments'], ['bi-shield-lock', 'Roles & permissions'], ['bi-graph-up', 'Live analytics']].map(([i, l]) => (
              <span key={l} className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill" style={{ background: 'rgba(255,255,255,.1)' }}><i className={`bi ${i}`} />{l}</span>
            ))}
          </div>
        </div>
        <div className="small opacity-50 position-relative">© {new Date().getFullYear()} Lifeline Superspeciality Hospital &amp; Heart Centre, Jhansi</div>
      </div>
      <div className="login-form">
        <form onSubmit={submit} className="w-100" style={{ maxWidth: 380 }}>
          <img src="/assets/images/logo.png" alt="Lifeline Hospital" height="46" className="mb-4" />
          <h2 className="h4 mb-1">Welcome back</h2>
          <p className="text-muted mb-4">Sign in to the admin panel.</p>
          {error && <div className="alert alert-danger py-2 small"><i className="bi bi-exclamation-circle me-1" />{error}</div>}
          <div className="mb-3">
            <label className="form-label" htmlFor="email">Email</label>
            <input id="email" type="email" className="form-control form-control-lg" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="mb-4">
            <label className="form-label" htmlFor="pw">Password</label>
            <div className="input-group">
              <input id="pw" type={show ? 'text' : 'password'} className="form-control form-control-lg" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="btn btn-light border" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><i className={`bi ${show ? 'bi-eye-slash' : 'bi-eye'}`} /></button>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-lg w-100" disabled={busy}>{busy ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-box-arrow-in-right" />}Sign in</button>
          <p className="small text-muted mt-4 mb-0"><i className="bi bi-shield-check me-1" />Access is limited to hospital staff. Ask a Super Admin if you need an account.</p>
        </form>
      </div>
    </div>
  );
}
