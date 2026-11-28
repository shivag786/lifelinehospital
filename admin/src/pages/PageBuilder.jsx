import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { SECTION_TYPES, CATEGORIES, sectionSummary } from '../sectionSchemas.js';
import SortableList from '../components/Sortable.jsx';
import { FormFields, Field } from '../components/fields.jsx';
import { PageHead, Card, Drawer, Modal, Spinner, Empty, Switch, confirm, Forbidden, timeAgo } from '../components/ui.jsx';

/** Where the public website runs (Vite dev server in development, same origin in production).
 *  MODE (not DEV) is checked: DEV follows NODE_ENV, which a host may leave unset or "development" during the build. */
// On the admin subdomain the server sets window.__SITE_URL__; at /admin on the main domain, links stay relative.
export const SITE_ORIGIN = import.meta.env.VITE_SITE_URL || (import.meta.env.MODE === 'development' ? 'http://localhost:5173'
  : (!window.location.pathname.startsWith('/admin') && window.__SITE_URL__) || '');
export const pageUrl = (p) => (p.slug === 'home' ? '/' : `/${p.slug}`);

// ---------------- Pages list ----------------
export function PagesList() {
  const { can } = useAuth();
  const nav = useNavigate();
  const [pages, setPages] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', slug: '' });
  const load = useCallback(() => admin.get('/pages').then((r) => setPages(r.data)).catch((e) => toast.error(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!can('pages.view')) return <Forbidden />;

  async function create() {
    if (!form.title.trim()) return toast.error('Please enter a page title');
    try {
      const p = await admin.post('/pages', form);
      toast.success('Page created');
      nav(`/pages/${p.id}`);
    } catch (e) { toast.error(e.message); }
  }
  async function remove(p) {
    if (!(await confirm({ title: 'Delete page?', message: `"${p.title}" and all its sections will be deleted. Menu links to /${p.slug} will stop working.` }))) return;
    try { await admin.del(`/pages/${p.id}`); toast.success('Page deleted'); load(); } catch (e) { toast.error(e.message); }
  }

  const groups = [['page', 'Website pages', 'Each page is a stack of sections you can drag into any order.'], ['template', 'Templates', 'Layouts shared by every service page and every blog article.']];
  return (
    <>
      <PageHead title="Pages & sections" subtitle="Choose a page to arrange its sections, edit their content and control what shows where.">
        {can('pages.create') && <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><i className="bi bi-plus-lg" />New page</button>}
      </PageHead>
      {!pages ? <Spinner /> : groups.map(([kind, title, sub]) => (
        <div key={kind} className="mb-4">
          <h2 className="h6 mb-1">{title}</h2><p className="small text-muted mb-3">{sub}</p>
          <div className="row g-3">
            {pages.filter((p) => p.kind === kind).map((p) => (
              <div key={p.id} className="col-sm-6 col-xl-4">
                <div className="card-x h-100 p-3 d-flex flex-column">
                  <div className="d-flex align-items-start gap-3">
                    <span className={`thumb ${kind === 'template' ? 'tone-violet' : 'tone-teal'}`}><i className={`bi ${p.slug === 'home' ? 'bi-house-heart' : kind === 'template' ? 'bi-layout-text-window' : 'bi-file-earmark-richtext'}`} /></span>
                    <div className="flex-grow-1 min-w-0">
                      <div className="fw-semibold">{p.title}</div>
                      <div className="small text-muted text-truncate">{kind === 'template' ? (p.slug === 'blog-post' ? '/blog/<article>' : '/services/<service>') : pageUrl(p)}</div>
                    </div>
                    {!p.is_published && <span className="badge-x st-draft">Unpublished</span>}
                  </div>
                  <div className="d-flex gap-3 small text-muted my-3">
                    <span><i className="bi bi-layers me-1" />{p.section_count} sections</span>
                    <span><i className="bi bi-eye me-1" />{Number(p.visible_count || 0)} visible</span>
                    <span className="ms-auto">{timeAgo(p.updated_at)}</span>
                  </div>
                  <div className="d-flex gap-2 mt-auto">
                    <Link to={`/pages/${p.id}`} className="btn btn-primary btn-sm flex-grow-1"><i className="bi bi-grid-1x2" />Open builder</Link>
                    {kind === 'page' && <a href={`${SITE_ORIGIN}${pageUrl(p)}`} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm" title="View page"><i className="bi bi-box-arrow-up-right" /></a>}
                    {!p.is_system && can('pages.delete') && <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => remove(p)} title="Delete page"><i className="bi bi-trash" /></button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      {creating && (
        <Modal title="New page" onClose={() => setCreating(false)} footer={<><button type="button" className="btn btn-light" onClick={() => setCreating(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={create}><i className="bi bi-plus-lg" />Create page</button></>}>
          <FormFields values={form} onChange={(k, v) => setForm((f) => ({ ...f, [k]: v }))} fields={[
            { key: 'title', label: 'Page title', required: true, placeholder: 'e.g. Health Packages' },
            { key: 'slug', label: 'URL', placeholder: 'health-packages', help: 'Leave empty to generate from the title. The page will live at /<url>.' }
          ]} />
          <p className="small text-muted mt-3 mb-0"><i className="bi bi-lightbulb me-1" />The page starts with a header section. Add more sections in the builder, then link it from Menus.</p>
        </Modal>
      )}
    </>
  );
}

// ---------------- Section library ----------------
function SectionLibrary({ page, onPick, onClose }) {
  const [q, setQ] = useState('');
  const isTemplate = page.kind === 'template';
  const types = Object.entries(SECTION_TYPES).filter(([, t]) => (t.templateOnly ? t.templateOnly === page.slug : true))
    .filter(([, t]) => !q || `${t.name} ${t.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="Add a section" onClose={onClose} width={900}>
      <div className="filter-bar mb-3"><div className="search"><i className="bi bi-search" /><input autoFocus className="form-control" placeholder="Search sections…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {CATEGORIES.filter((c) => c.key !== 'template' || isTemplate).map((c) => {
        const list = types.filter(([, t]) => t.category === c.key);
        if (!list.length) return null;
        return (
          <div key={c.key} className="mb-3">
            <div className="small fw-bold text-muted text-uppercase mb-2" style={{ letterSpacing: '.06em' }}>{c.label}</div>
            <div className="lib-grid">
              {list.map(([type, t]) => (
                <button key={type} type="button" className="lib-item" onClick={() => onPick(type)}>
                  <span className={`sc-icon ${t.tone}`}><i className={`bi ${t.icon}`} /></span>
                  <strong>{t.name}</strong><small>{t.description}</small>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </Modal>
  );
}

// ---------------- Section editor ----------------
function SectionEditor({ section, onClose, onSaved, canEdit }) {
  const schema = SECTION_TYPES[section.type] || { name: section.type, fields: [], icon: 'bi-square' };
  const [label, setLabel] = useState(section.label || '');
  const [settings, setSettings] = useState(() => structuredClone(section.settings || {}));
  const [busy, setBusy] = useState(false);
  async function save(close) {
    setBusy(true);
    try {
      const updated = await admin.put(`/pages/${section.page_id}/sections/${section.id}`, { label, settings });
      toast.success('Section saved');
      onSaved(updated, close);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Drawer title={schema.name} onClose={onClose} wide={schema.fields.some((f) => f.type === 'html' || f.type === 'repeater')}
      icon={<span className={`thumb ${schema.tone}`} style={{ width: 36, height: 36 }}><i className={`bi ${schema.icon}`} /></span>}
      footer={canEdit && <>
        <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-soft" onClick={() => save(false)} disabled={busy}><i className="bi bi-arrow-repeat" />Save &amp; preview</button>
        <button type="button" className="btn btn-primary" onClick={() => save(true)} disabled={busy}>{busy ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-check2" />}Save</button>
      </>}>
      <fieldset disabled={!canEdit}>
        <div className="field-group">
          <Field f={{ key: 'label', label: 'Name in builder', help: 'Only you see this; helps tell similar sections apart.' }} value={label} onChange={setLabel} />
        </div>
        <FormFields fields={schema.fields} values={settings} onChange={(k, v) => setSettings((s) => ({ ...s, [k]: v }))} />
      </fieldset>
    </Drawer>
  );
}

/** Renders the site at a real device width and scales it down to fit the pane, so desktop layouts preview as desktop. */
function ScaledFrame({ src, width }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = box.w ? Math.min(1, box.w / width) : 1;
  return (
    <div ref={ref} className="frame-box">
      {box.w > 0 && <iframe title="Live preview" src={src} style={{ width, height: box.h / scale, transform: `scale(${scale})` }} />}
    </div>
  );
}

// ---------------- Builder ----------------
export default function PageBuilder() {
  const { id } = useParams();
  const { can } = useAuth();
  const nav = useNavigate();
  const [page, setPage] = useState(null);
  const [sections, setSections] = useState([]);
  const [editing, setEditing] = useState(null);
  const [library, setLibrary] = useState(null); // insert index or null
  const [device, setDevice] = useState('desktop');
  const [frameKey, setFrameKey] = useState(0);
  const [sample, setSample] = useState(null);
  const [showSeo, setShowSeo] = useState(false);
  const [meta, setMeta] = useState({});
  const canEdit = can('pages.edit');

  const load = useCallback(async () => {
    try {
      const p = await admin.get(`/pages/${id}`);
      setPage(p); setSections(p.sections);
      setMeta({ title: p.title, slug: p.slug, meta_title: p.meta_title || '', meta_description: p.meta_description || '', is_published: p.is_published });
    } catch (e) { toast.error(e.message); nav('/pages'); }
  }, [id, nav]);
  useEffect(() => { load(); }, [load]);

  // Templates are previewed with a real service / article.
  useEffect(() => {
    if (page?.slug === 'service-detail') admin.get('/services?limit=1').then((r) => setSample(r.data[0] && `/services/${r.data[0].slug}`));
    else if (page?.slug === 'blog-post') admin.get('/blog-posts?limit=1&status=published').then((r) => setSample(r.data[0] && `/blog/${r.data[0].slug}`));
  }, [page?.slug]);

  const previewPath = page ? (page.kind === 'template' ? sample : pageUrl(page)) : null;
  const refresh = () => setFrameKey((k) => k + 1);

  async function persistOrder(next) {
    const prev = sections;
    setSections(next);
    try { await admin.put(`/pages/${id}/sections/reorder`, { ids: next.map((s) => s.id) }); toast.success('New order saved', { id: 'order' }); refresh(); }
    catch (e) { setSections(prev); toast.error(e.message); }
  }
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    persistOrder(next);
  };
  async function toggleVisible(s) {
    setSections((l) => l.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
    try { await admin.put(`/pages/${id}/sections/${s.id}`, { is_active: !s.is_active }); refresh(); }
    catch (e) { toast.error(e.message); load(); }
  }
  async function addSection(type) {
    const t = SECTION_TYPES[type];
    const at = library;
    setLibrary(null);
    try {
      const sec = await admin.post(`/pages/${id}/sections`, { type, label: t.name, settings: structuredClone(t.defaults || {}), insertAt: at });
      const next = [...sections];
      next.splice(at ?? next.length, 0, sec);
      setSections(next);
      setEditing(sec);
      refresh();
    } catch (e) { toast.error(e.message); }
  }
  async function duplicate(s) {
    try { await admin.post(`/pages/${id}/sections/${s.id}/duplicate`); toast.success('Section duplicated'); await load(); refresh(); } catch (e) { toast.error(e.message); }
  }
  async function remove(s) {
    if (!(await confirm({ title: 'Remove section?', message: `"${s.label || SECTION_TYPES[s.type]?.name}" will be removed from this page. Tip: you can hide it instead with the eye switch.` }))) return;
    try { await admin.del(`/pages/${id}/sections/${s.id}`); setSections((l) => l.filter((x) => x.id !== s.id)); toast.success('Section removed'); refresh(); }
    catch (e) { toast.error(e.message); }
  }
  async function saveMeta() {
    try {
      const body = { title: meta.title, meta_title: meta.meta_title, meta_description: meta.meta_description };
      if (!page.is_system) body.slug = meta.slug;
      if (can('pages.publish') && meta.is_published !== page.is_published) body.is_published = meta.is_published;
      const p = await admin.put(`/pages/${id}`, body);
      setPage((x) => ({ ...x, ...p, is_published: !!p.is_published, is_system: !!p.is_system }));
      toast.success('Page settings saved'); refresh();
    } catch (e) { toast.error(e.message); }
  }

  const visible = useMemo(() => sections.filter((s) => s.is_active).length, [sections]);
  if (!can('pages.view')) return <Forbidden />;
  if (!page) return <Spinner />;

  return (
    <>
      <PageHead title={page.title} crumbs={[{ label: 'Pages', to: '/pages' }, { label: page.title }]}
        subtitle={`${sections.length} sections · ${visible} visible · drag the handle to rearrange, the order saves instantly`}>
        <button type="button" className="btn btn-light" onClick={() => setShowSeo((v) => !v)}><i className="bi bi-gear" />Page settings</button>
        {previewPath && <a className="btn btn-soft" href={`${SITE_ORIGIN}${previewPath}`} target="_blank" rel="noreferrer"><i className="bi bi-box-arrow-up-right" />Open page</a>}
        {canEdit && <button type="button" className="btn btn-primary" onClick={() => setLibrary(sections.length)}><i className="bi bi-plus-lg" />Add section</button>}
      </PageHead>

      {showSeo && (
        <Card title="Page settings" subtitle="Title, address and search engine details" className="mb-3">
          <FormFields values={meta} onChange={(k, v) => setMeta((m) => ({ ...m, [k]: v }))} fields={[
            { key: 'title', label: 'Page title', col: 'col-md-6' },
            ...(page.kind === 'page' && !page.is_system ? [{ key: 'slug', label: 'URL', col: 'col-md-6', help: 'Changing it breaks old links.' }] : []),
            { key: 'meta_title', label: 'Meta title (Google & browser tab)' },
            { key: 'meta_description', label: 'Meta description', type: 'textarea', rows: 2 },
            ...(page.kind === 'page' && page.slug !== 'home' && can('pages.publish') ? [{ key: 'is_published', label: 'Published', type: 'toggle', help: 'Unpublished pages return "not found" to visitors.' }] : [])
          ]} />
          <div className="d-flex justify-content-end mt-3"><button type="button" className="btn btn-primary" onClick={saveMeta} disabled={!canEdit}><i className="bi bi-check2" />Save settings</button></div>
        </Card>
      )}

      <div className="builder">
        <div>
          {!sections.length ? (
            <Card><Empty icon="bi-layers" title="This page has no sections" text="Add a section to start building the page.">
              {canEdit && <button type="button" className="btn btn-primary btn-sm" onClick={() => setLibrary(0)}><i className="bi bi-plus-lg" />Add section</button>}
            </Empty></Card>
          ) : (
            <SortableList items={sections} onReorder={persistOrder} disabled={!canEdit} className="d-flex flex-column">
              {(s, { handle, index, overlay }) => {
                const t = SECTION_TYPES[s.type] || { name: s.type, icon: 'bi-square', tone: 'tone-slate' };
                return (
                  <div>
                    {canEdit && !overlay && index === 0 && <div className="insert-line"><button type="button" onClick={() => setLibrary(0)}>+ Insert here</button></div>}
                    <div className={`section-card ${s.is_active ? '' : 'hidden-sec'} ${editing?.id === s.id ? 'active' : ''}`}>
                      {canEdit ? handle : <span style={{ width: 20 }} />}
                      <span className="pos-num">{index + 1}</span>
                      <span className={`sc-icon ${t.tone}`}><i className={`bi ${t.icon}`} /></span>
                      <div className="si-main" role="button" tabIndex={0} onClick={() => setEditing(s)} onKeyDown={(e) => e.key === 'Enter' && setEditing(s)}>
                        <div className="t">{s.label || t.name} {!s.is_active && <span className="badge-x st-draft ms-1"><i className="bi bi-eye-slash" />Hidden</span>}</div>
                        <div className="s">{[s.label && s.label !== t.name ? t.name : null, sectionSummary(s.type, s.settings)].filter(Boolean).join(' · ')}</div>
                      </div>
                      <div className="si-actions">
                        <span title={s.is_active ? 'Visible: click to hide' : 'Hidden: click to show'}><Switch checked={s.is_active} disabled={!canEdit} onChange={() => toggleVisible(s)} /></span>
                        <div className="d-none d-sm-flex flex-column">
                          <button type="button" className="btn btn-ghost p-0 lh-1" disabled={!canEdit || index === 0} onClick={() => move(index, -1)} title="Move up" aria-label="Move up"><i className="bi bi-chevron-up" /></button>
                          <button type="button" className="btn btn-ghost p-0 lh-1" disabled={!canEdit || index === sections.length - 1} onClick={() => move(index, 1)} title="Move down" aria-label="Move down"><i className="bi bi-chevron-down" /></button>
                        </div>
                        <button type="button" className="btn btn-ghost btn-icon" onClick={() => setEditing(s)} title="Edit content"><i className="bi bi-pencil" /></button>
                        {canEdit && <button type="button" className="btn btn-ghost btn-icon d-none d-md-inline-flex" onClick={() => duplicate(s)} title="Duplicate"><i className="bi bi-copy" /></button>}
                        {canEdit && <button type="button" className="btn btn-ghost btn-icon danger" onClick={() => remove(s)} title="Remove"><i className="bi bi-trash" /></button>}
                      </div>
                    </div>
                    {canEdit && !overlay && <div className="insert-line"><button type="button" onClick={() => setLibrary(index + 1)}>+ Insert here</button></div>}
                  </div>
                );
              }}
            </SortableList>
          )}
          <p className="small text-muted mt-3"><i className="bi bi-info-circle me-1" />
            Sections such as Doctors, Services and Departments pull live data; their order and which items appear are managed in their own sections of the admin.
          </p>
        </div>

        <div className="preview-pane">
          <div className={`preview-wrap ${device === 'mobile' ? 'mobile' : ''}`}>
            <div className="browser-bar">
              <span className="dots"><span /><span /><span /></span>
              <span className="url">{SITE_ORIGIN || window.location.origin}{previewPath || ''}</span>
              <div className="seg">
                <button type="button" className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')} aria-label="Desktop preview"><i className="bi bi-display" /></button>
                <button type="button" className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')} aria-label="Mobile preview"><i className="bi bi-phone" /></button>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={refresh} title="Reload preview"><i className="bi bi-arrow-clockwise" /></button>
            </div>
            {previewPath ? <ScaledFrame key={frameKey} src={`${SITE_ORIGIN}${previewPath}`} width={device === 'mobile' ? 390 : 1280} />
              : <Empty icon="bi-eye-slash" title="Nothing to preview yet" text="Publish a service or article first." />}
          </div>
        </div>
      </div>

      {library !== null && <SectionLibrary page={page} onPick={addSection} onClose={() => setLibrary(null)} />}
      {editing && (
        <SectionEditor key={editing.id} section={{ ...editing, page_id: page.id }} canEdit={canEdit} onClose={() => setEditing(null)}
          onSaved={(u, close) => { setSections((l) => l.map((x) => (x.id === u.id ? u : x))); refresh(); if (close) setEditing(null); }} />
      )}
    </>
  );
}
