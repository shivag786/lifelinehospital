import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { admin, api } from '../api.js';
import { useAuth } from '../auth.jsx';
import SortableList from '../components/Sortable.jsx';
import { FormFields } from '../components/fields.jsx';
import { useMedia, Dropzone, isImage, fmtSize } from '../components/MediaPicker.jsx';
import { PageHead, Card, Spinner, Empty, Switch, confirm, timeAgo, fmtDate, Avatar, Forbidden } from '../components/ui.jsx';

// ---------------- Menus ----------------
const LOCATIONS = [
  { key: 'header', label: 'Header menu', icon: 'bi-window-dock', help: 'Main navigation at the top of every page.' },
  { key: 'footer_links', label: 'Footer · Quick links', icon: 'bi-link-45deg', help: 'First link column in the footer.' },
  { key: 'footer_services', label: 'Footer · Services', icon: 'bi-clipboard2-pulse', help: 'Second link column in the footer.' }
];

export function Menus() {
  const { can } = useAuth();
  const [loc, setLoc] = useState('header');
  const [items, setItems] = useState(null);
  const [targets, setTargets] = useState([]);
  const [draft, setDraft] = useState(null);
  const load = useCallback(() => admin.get(`/menu-items?location=${loc}`).then((r) => setItems(r.data)).catch((e) => toast.error(e.message)), [loc]);
  useEffect(() => { setItems(null); load(); }, [load]);
  useEffect(() => {
    Promise.all([can('pages.view') ? admin.get('/pages') : { data: [] }, can('services.view') ? admin.get('/services') : { data: [] }]).then(([p, s]) => setTargets([
      ...p.data.filter((x) => x.kind === 'page').map((x) => ({ url: x.slug === 'home' ? '/' : `/${x.slug}`, label: x.title, group: 'Pages' })),
      ...s.data.map((x) => ({ url: `/services/${x.slug}`, label: x.name, group: 'Services' }))
    ])).catch(() => {});
  }, [can]);
  if (!can('menus.view')) return <Forbidden />;
  const edit = can('menus.edit');

  async function reorder(next) {
    const prev = items; setItems(next);
    try { await admin.put('/menu-items/reorder', { ids: next.map((x) => x.id) }); toast.success('Menu order saved', { id: 'order' }); } catch (e) { setItems(prev); toast.error(e.message); }
  }
  async function patch(it, data) {
    setItems((l) => l.map((x) => (x.id === it.id ? { ...x, ...data } : x)));
    try { await admin.put(`/menu-items/${it.id}`, data); } catch (e) { toast.error(e.message); load(); }
  }
  async function add() {
    if (!draft.label || !draft.url) return toast.error('Label and link are required');
    try { await admin.post('/menu-items', { ...draft, location: loc }); toast.success('Menu item added'); setDraft(null); load(); } catch (e) { toast.error(e.message); }
  }
  async function remove(it) {
    if (!(await confirm({ title: 'Remove menu item?', message: `"${it.label}" will be removed from the menu.` }))) return;
    try { await admin.del(`/menu-items/${it.id}`); setItems((l) => l.filter((x) => x.id !== it.id)); } catch (e) { toast.error(e.message); }
  }
  const L = LOCATIONS.find((x) => x.key === loc);
  const TargetPicker = ({ onPick }) => (
    <select className="form-select form-select-sm" style={{ maxWidth: 150 }} value="" onChange={(e) => { const t = targets.find((x) => x.url === e.target.value); if (t) onPick(t); }} aria-label="Pick a page">
      <option value="">Pick page…</option>
      {['Pages', 'Services'].map((g) => <optgroup key={g} label={g}>{targets.filter((t) => t.group === g).map((t) => <option key={t.url} value={t.url}>{t.label}</option>)}</optgroup>)}
    </select>
  );

  return (
    <>
      <PageHead title="Menus" subtitle="Drag items to set their position. Changes go live immediately." />
      <div className="tabs-x">{LOCATIONS.map((l) => <button key={l.key} type="button" className={loc === l.key ? 'on' : ''} onClick={() => setLoc(l.key)}><i className={`bi ${l.icon} me-1`} />{l.label}</button>)}</div>
      <Card title={L.label} subtitle={L.help} action={can('menus.create') && !draft && <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft({ label: '', url: '' })}><i className="bi bi-plus-lg" />Add item</button>}>
        {draft && (
          <div className="sort-item mb-3" style={{ borderStyle: 'dashed' }}>
            <i className="bi bi-plus-circle text-primary" />
            <input className="form-control form-control-sm" placeholder="Label" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus />
            <input className="form-control form-control-sm" placeholder="/page or https://…" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
            <TargetPicker onPick={(t) => setDraft({ label: draft.label || t.label, url: t.url })} />
            <button type="button" className="btn btn-primary btn-sm" onClick={add}>Add</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        )}
        {!items ? <Spinner /> : !items.length ? <Empty icon="bi-menu-button" title="This menu is empty" /> : (
          <SortableList items={items} onReorder={reorder} disabled={!edit}>
            {(it, { handle, index }) => (
              <div className={`sort-item ${it.is_active ? '' : 'muted'}`}>
                {edit && handle}<span className="pos-num">{index + 1}</span>
                <div className="si-main d-flex gap-2 flex-wrap">
                  <input className="form-control form-control-sm" style={{ maxWidth: 220 }} defaultValue={it.label} disabled={!edit} aria-label="Label" onBlur={(e) => e.target.value !== it.label && patch(it, { label: e.target.value })} />
                  <input className="form-control form-control-sm" style={{ maxWidth: 300 }} defaultValue={it.url} key={it.url} disabled={!edit} aria-label="Link" onBlur={(e) => e.target.value !== it.url && patch(it, { url: e.target.value })} />
                  {edit && <TargetPicker onPick={(t) => patch(it, { url: t.url })} />}
                </div>
                <div className="si-actions">
                  <span className="d-none d-md-inline"><Switch checked={it.open_new_tab} disabled={!edit} onChange={(v) => patch(it, { open_new_tab: v })} label="New tab" /></span>
                  <Switch checked={it.is_active} disabled={!edit} onChange={(v) => patch(it, { is_active: v })} label="Visible" />
                  {can('menus.delete') && <button type="button" className="btn btn-ghost btn-icon danger" onClick={() => remove(it)} title="Remove"><i className="bi bi-trash" /></button>}
                </div>
              </div>
            )}
          </SortableList>
        )}
      </Card>
    </>
  );
}

// ---------------- Media ----------------
export function Media() {
  const { can } = useAuth();
  const { items, q, setQ, reload } = useMedia();
  const [type, setType] = useState('');
  if (!can('media.view')) return <Forbidden />;
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('Copy failed'); } };
  async function remove(m) {
    if (!(await confirm({ title: 'Delete file?', message: `${m.original_name} will be removed from the library. Pages already using it may show a broken image.` }))) return;
    try { await admin.del(`/media/${m.id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(e.message); }
  }
  const shown = (items || []).filter((m) => !type || (type === 'uploads' ? m.url.startsWith('/uploads/') : m.url.startsWith('/assets/')));
  return (
    <>
      <PageHead title="Media library" subtitle="Images and documents used across the website." />
      {can('media.create') && <div className="mb-3"><Dropzone onUploaded={reload} /></div>}
      <Card title={items ? `${shown.length} file(s)` : 'Loading…'} action={<div className="filter-bar justify-content-end">
        <div className="seg">{[['', 'All'], ['uploads', 'Uploaded'], ['assets', 'Original site']].map(([k, l]) => <button key={k} type="button" className={type === k ? 'on' : ''} onClick={() => setType(k)}>{l}</button>)}</div>
        <div className="search"><i className="bi bi-search" /><input className="form-control" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>}>
        {!items ? <Spinner /> : !shown.length ? <Empty icon="bi-images" title="No files" /> : (
          <div className="media-grid">{shown.map((m) => (
            <div key={m.id} className="media-tile">
              {isImage(m) ? <div className={`img ${/icons\/|\.png$|\.svg$/.test(m.url) ? 'contain' : ''}`} style={{ backgroundImage: `url("${m.url}")` }} /> : <div className="img"><i className="bi bi-file-earmark-pdf" /></div>}
              <div className="meta"><div className="n" title={m.original_name}>{m.original_name}</div><div className="text-muted">{fmtSize(m.size)} · {m.uploaded_by_name || 'original site'}</div></div>
              <div className="tile-actions">
                <button type="button" className="btn btn-light btn-icon btn-sm shadow-sm" onClick={() => copy(m.url)} title="Copy link"><i className="bi bi-link-45deg" /></button>
                <a className="btn btn-light btn-icon btn-sm shadow-sm" href={m.url} target="_blank" rel="noreferrer" title="Open"><i className="bi bi-box-arrow-up-right" /></a>
                {can('media.delete') && <button type="button" className="btn btn-light btn-icon btn-sm shadow-sm text-danger" onClick={() => remove(m)} title="Delete"><i className="bi bi-trash" /></button>}
              </div>
            </div>
          ))}</div>
        )}
      </Card>
    </>
  );
}

// ---------------- Settings ----------------
const SETTING_TABS = [
  { key: 'site', label: 'General', icon: 'bi-hospital', fields: [
    { key: 'name', label: 'Hospital name', col: 'col-md-8' }, { key: 'short_name', label: 'Short name', col: 'col-md-4' },
    { key: 'logo', label: 'Logo', type: 'image', col: 'col-md-6' }, { key: 'favicon', label: 'Icon (favicon)', type: 'image', col: 'col-md-6' },
    { key: 'nav_button_label', label: 'Header button label', col: 'col-md-6', placeholder: 'Book Appointment' },
    { key: 'footer_about', label: 'Footer text', type: 'textarea', rows: 2 },
    { key: 'copyright', label: 'Copyright line', col: 'col-md-6' }, { key: 'credit', label: 'Credit line', col: 'col-md-6' }
  ] },
  { key: 'contact', label: 'Contact details', icon: 'bi-telephone', fields: [
    { key: 'phone', label: 'Reception phone', col: 'col-md-6' }, { key: 'whatsapp', label: 'WhatsApp number', col: 'col-md-6', help: 'With country code, digits only, e.g. 917309055947' },
    { key: 'emergency', label: 'Emergency phone', col: 'col-md-4' }, { key: 'ambulance', label: 'Ambulance', col: 'col-md-4' }, { key: 'cardiac_emergency', label: 'Cardiac emergency', col: 'col-md-4' },
    { key: 'tpa', label: 'TPA / insurance desk', col: 'col-md-6' }, { key: 'email', label: 'Email', col: 'col-md-6' },
    { key: 'address', label: 'Full address', type: 'textarea', rows: 2 }, { key: 'short_address', label: 'Short address (top bar)', col: 'col-md-6' },
    { key: 'hours', label: 'Opening hours', col: 'col-md-6' }, { key: 'map_query', label: 'Google Maps search text' }
  ] },
  { key: 'social', label: 'Social media', icon: 'bi-share', fields: ['facebook', 'instagram', 'youtube', 'twitter', 'linkedin'].map((k) => ({ key: k, label: k === 'twitter' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1), placeholder: 'https://…', col: 'col-md-6' })) },
  { key: 'instagram', label: 'Instagram feed', icon: 'bi-instagram', fields: [
    { key: 'access_token', label: 'Instagram access token', type: 'textarea', rows: 3, placeholder: 'Paste a long-lived access token (starts with IG…)',
      help: 'Kept on the server only, never shown on the website. Leave empty to keep the token already saved. It renews itself automatically every week.' }
  ] },
  { key: 'booking', label: 'Booking & chat', icon: 'bi-calendar2-heart', fields: [
    { key: 'greeting', label: 'Default WhatsApp booking message', type: 'textarea', rows: 2 },
    { key: 'save_to_db', label: 'Save website & chatbot requests to Appointments', type: 'toggle', default: true },
    { key: 'chatbot_enabled', label: 'Show the chat window on the website', type: 'toggle', default: true },
    { key: 'live_chat', label: 'Live chat with reception', type: 'toggle', default: true, help: 'Visitor messages arrive in Admin -> Live chat with a sound. When off, the chat sends visitors to WhatsApp instead.' },
    { key: 'chat_welcome', label: 'Chat welcome message', type: 'textarea', rows: 2, placeholder: 'Namaste! Welcome to Lifeline Superspeciality Hospital & Heart Centre, Jhansi. How can we help you today?' },
    { key: 'chat_connecting', label: 'Message when reception is available', type: 'textarea', rows: 2, placeholder: 'Thank you! You are now connected to our reception team…' },
    { key: 'chat_offline', label: 'Message when nobody is available', type: 'textarea', rows: 2, placeholder: 'Our reception team is busy right now. Your message has been saved and we will reply here or call you back…' },
    { key: 'floating_buttons', label: 'Show floating call & WhatsApp buttons', type: 'toggle', default: true }
  ] },
  { key: 'topbar', label: 'Top bar', icon: 'bi-window-dock', fields: [{ key: 'show', label: 'Show the top information bar', type: 'toggle', default: true }, { key: 'hours_text', label: 'Hours text', col: 'col-md-6' }] },
  { key: 'seo', label: 'SEO', icon: 'bi-search', fields: [
    { key: 'default_title', label: 'Default page title' }, { key: 'title_suffix', label: 'Title suffix', help: 'Added after page titles, e.g. " | Lifeline Hospital Jhansi"' },
    { key: 'default_description', label: 'Default description', type: 'textarea', rows: 2 }, { key: 'og_image', label: 'Social sharing image', type: 'image' },
    { key: 'google_verification', label: 'Google Search Console verification codes', type: 'textarea', rows: 3, help: 'One code per line (only the content="..." value). Keeps Search Console ownership after the move from WordPress.' },
    { key: 'gtm_id', label: 'Google Tag Manager ID', help: 'e.g. GTM-KMMBTJV4. Leave empty to turn off.' },
    { key: 'ga_id', label: 'Google tag / Analytics ID', help: 'e.g. GT-K8FZ6RZ9 or G-XXXXXXX. Leave empty to turn off.' },
    { key: 'adsense_client', label: 'Google AdSense publisher ID', placeholder: 'ca-pub-1234567890123456',
      help: 'Turns on AdSense Auto ads and the /ads.txt file. Choose ad types and placements in your AdSense account. Leave empty to turn off.' }
  ] }
];

function InstagramHelp({ ig, canEdit, onRemove }) {
  const [testing, setTesting] = useState(false);
  async function test() {
    setTesting(true);
    try {
      const r = await admin.post('/settings/instagram-test', { access_token: ig.access_token || '' });
      toast.success(`Connected to @${r.username}${r.posts != null ? ` · ${r.posts} posts` : ''}`);
    } catch (e) { toast.error(e.message, { duration: 8000 }); } finally { setTesting(false); }
  }
  return (
    <div className="mt-3">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        {ig.token_saved
          ? <span className="badge text-bg-success"><i className="bi bi-check-circle me-1" />Token saved{ig.token_refreshed_at ? ` · renewed ${fmtDate(ig.token_refreshed_at)}` : ''}</span>
          : ig.remove_token ? <span className="badge text-bg-warning">Token will be removed when you save</span>
          : <span className="badge text-bg-secondary">No token yet: the website shows a "Follow us on Instagram" card</span>}
        {ig.token_expires_at && <span className="small text-muted">Valid until {fmtDate(ig.token_expires_at)}</span>}
        <button type="button" className="btn btn-sm btn-soft ms-auto" disabled={testing || (!ig.token_saved && !ig.access_token)} onClick={test}>
          <i className="bi bi-plug" />{testing ? 'Testing…' : 'Test connection'}
        </button>
        {canEdit && ig.token_saved && <button type="button" className="btn btn-sm btn-ghost text-danger" onClick={onRemove}><i className="bi bi-trash" />Remove token</button>}
      </div>
      {ig.last_error && <div className="alert alert-warning small py-2"><i className="bi bi-exclamation-triangle me-1" />Last problem from Instagram: {ig.last_error}</div>}
      <details className="small text-muted">
        <summary className="fw-semibold text-body mb-2">How to get the token (one time, about 10 minutes)</summary>
        <ol className="ps-3 mb-0">
          <li>In the Instagram app, switch the hospital account to a <strong>Professional (Business or Creator)</strong> account.</li>
          <li>Go to <strong>developers.facebook.com → My Apps → Create app</strong>, choose <em>Other → Business</em>, then add the <strong>Instagram</strong> product.</li>
          <li>Under <em>API setup with Instagram login</em>, click <strong>Add account</strong> and log in with the hospital's Instagram account.</li>
          <li>Click <strong>Generate token</strong> next to the account and paste it above. It is long-lived (60 days) and this site renews it automatically every week.</li>
          <li>Click <strong>Save settings</strong>, then <strong>Test connection</strong>. Posts appear on the website within an hour (they are cached).</li>
        </ol>
        <p className="mt-2 mb-0">The Facebook timeline needs no token. It uses the page link from <em>Social media</em>, and the page must be public (no age or country restrictions).</p>
      </details>
    </div>
  );
}

export function Settings() {
  const { can } = useAuth();
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('site');
  const [busy, setBusy] = useState(false);
  useEffect(() => { admin.get('/settings').then(setS).catch((e) => toast.error(e.message)); }, []);
  if (!can('settings.view')) return <Forbidden />;
  if (!s) return <Spinner />;
  const T = SETTING_TABS.find((t) => t.key === tab);
  async function save() {
    setBusy(true);
    try {
      await admin.put('/settings', s);
      toast.success('Settings saved');
      if (s.instagram?.access_token || s.instagram?.remove_token) setS(await admin.get('/settings')); // re-mask the token
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead title="Site settings" subtitle="Hospital details used in the header, footer, contact page, chatbot and WhatsApp links.">
        {can('settings.edit') && <button type="button" className="btn btn-primary" disabled={busy} onClick={save}><i className="bi bi-check2" />Save settings</button>}
      </PageHead>
      <div className="row g-3">
        <div className="col-lg-3"><div className="card-x p-2">{SETTING_TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`btn w-100 justify-content-start mb-1 ${tab === t.key ? 'btn-soft' : 'btn-ghost'}`}><i className={`bi ${t.icon}`} />{t.label}</button>
        ))}</div></div>
        <div className="col-lg-9"><Card title={T.label}>
          <fieldset disabled={!can('settings.edit')}>
            <FormFields fields={T.fields} values={s[tab] || {}} onChange={(k, v) => setS((x) => ({ ...x, [tab]: { ...(x[tab] || {}), [k]: v } }))} />
          </fieldset>
          {tab === 'instagram' && <InstagramHelp ig={s.instagram || {}} canEdit={can('settings.edit')}
            onRemove={() => setS((x) => ({ ...x, instagram: { ...(x.instagram || {}), access_token: '', remove_token: true, token_saved: false } }))} />}
        </Card></div>
      </div>
    </>
  );
}

// ---------------- Activity log ----------------
const ENTITIES = ['pages', 'sections', 'doctors', 'departments', 'services', 'blog_posts', 'appointments', 'users', 'roles', 'settings', 'menu_items', 'media', 'comments'];
export function Activity() {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState('');
  useEffect(() => { admin.get(`/activity?page=${page}&limit=40${entity ? `&entity=${entity}` : ''}`).then(setData).catch((e) => toast.error(e.message)); }, [page, entity]);
  if (!can('activity.view')) return <Forbidden />;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  return (
    <>
      <PageHead title="Activity log" subtitle="Who changed what, and when." />
      <Card bodyClass="p-0" title={data ? `${data.total} event(s)` : 'Loading…'} action={
        <select className="form-select w-auto" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}><option value="">Everything</option>{ENTITIES.map((x) => <option key={x} value={x}>{x.replace('_', ' ')}</option>)}</select>}>
        {!data ? <Spinner /> : !data.data.length ? <Empty icon="bi-clock-history" title="No activity" /> : (
          <div className="table-responsive"><table className="table table-x">
            <thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
            <tbody>{data.data.map((l) => (
              <tr key={l.id}>
                <td className="small text-nowrap text-muted" title={fmtDate(l.created_at, true)}>{timeAgo(l.created_at)}</td>
                <td><div className="d-flex align-items-center gap-2"><Avatar name={l.user_name || 'System'} src={l.user_avatar} small /><span className="small fw-semibold">{l.user_name || 'System'}</span></div></td>
                <td><span className="badge-x tone-slate text-capitalize">{l.action}</span> <span className="small text-muted">{l.entity.replace('_', ' ')}</span></td>
                <td className="small">{l.description}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {data && pages > 1 && <div className="d-flex justify-content-end gap-1 p-3 border-top">
          <button type="button" className="btn btn-light btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><i className="bi bi-chevron-left" /></button>
          <span className="small px-2 align-self-center">Page {page} of {pages}</span>
          <button type="button" className="btn btn-light btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}><i className="bi bi-chevron-right" /></button>
        </div>}
      </Card>
    </>
  );
}

// ---------------- Profile ----------------
export function Profile() {
  const { user, setUser } = useAuth();
  const [v, setV] = useState({ name: user.name, phone: user.phone || '', avatar: user.avatar || '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  async function saveProfile() {
    try { const r = await api.put('/auth/profile', v); setUser(r.user); toast.success('Profile updated'); } catch (e) { toast.error(e.message); }
  }
  async function savePw() {
    if (pw.next !== pw.confirm) return toast.error('New passwords do not match');
    try { await api.put('/auth/password', pw); toast.success('Password changed'); setPw({ current: '', next: '', confirm: '' }); } catch (e) { toast.error(e.message); }
  }
  return (
    <>
      <PageHead title="My profile" subtitle={`${user.email} · ${user.role_name}`} />
      <div className="row g-3">
        <div className="col-lg-6"><Card title="Profile" action={<Avatar name={v.name} src={v.avatar} />}>
          <FormFields values={v} onChange={(k, x) => setV((s) => ({ ...s, [k]: x }))} fields={[{ key: 'name', label: 'Name', col: 'col-md-6' }, { key: 'phone', label: 'Phone', col: 'col-md-6' }, { key: 'avatar', label: 'Photo', type: 'image' }]} />
          <div className="text-end mt-3"><button type="button" className="btn btn-primary" onClick={saveProfile}><i className="bi bi-check2" />Save profile</button></div>
        </Card></div>
        <div className="col-lg-6"><Card title="Change password" subtitle="Use at least 8 characters.">
          {[['current', 'Current password', 'current-password'], ['next', 'New password', 'new-password'], ['confirm', 'Confirm new password', 'new-password']].map(([k, l, ac]) => (
            <div key={k} className="mb-3"><label className="form-label" htmlFor={`pw-${k}`}>{l}</label><input id={`pw-${k}`} type="password" autoComplete={ac} className="form-control" value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} /></div>
          ))}
          <div className="text-end"><button type="button" className="btn btn-primary" onClick={savePw} disabled={!pw.current || !pw.next}><i className="bi bi-key" />Change password</button></div>
          <div className="small text-muted mt-3">Last sign-in: {user.last_login_at ? fmtDate(user.last_login_at, true) : '—'}</div>
        </Card></div>
      </div>
    </>
  );
}
