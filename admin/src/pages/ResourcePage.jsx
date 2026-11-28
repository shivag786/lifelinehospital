import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { RESOURCES } from '../resources.js';
import SortableList from '../components/Sortable.jsx';
import { FormFields, validate } from '../components/fields.jsx';
import { PageHead, Card, Drawer, Spinner, Empty, Thumb, SearchInput, confirm, Forbidden } from '../components/ui.jsx';

export function ResourceForm({ cfg, record, onClose, onSaved }) {
  const [values, setValues] = useState(() => ({ ...cfg.defaults, ...record }));
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const isNew = !record?.id;
  const fields = cfg.tabs ? cfg.fields.filter((f) => (f.tab || 0) === tab) : cfg.fields;

  async function save() {
    const err = validate(cfg.fields, values);
    if (err) { toast.error(err); return; }
    setBusy(true);
    try {
      const saved = isNew ? await admin.post(cfg.endpoint, values) : await admin.put(`${cfg.endpoint}/${record.id}`, values);
      toast.success(`${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)} ${isNew ? 'created' : 'saved'}`);
      onSaved(saved);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <Drawer title={isNew ? `New ${cfg.singular}` : `Edit ${cfg.singular}`} wide={cfg.wide} onClose={onClose}
      icon={<span className="thumb tone-teal" style={{ width: 36, height: 36 }}><i className={`bi ${cfg.icon}`} /></span>}
      footer={<>
        <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-check2" />}{isNew ? 'Create' : 'Save changes'}</button>
      </>}>
      {cfg.tabs && <div className="tabs-x">{cfg.tabs.map((t, i) => <button key={t} type="button" className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{t}</button>)}</div>}
      <FormFields fields={fields} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
    </Drawer>
  );
}

function FilterSelect({ f, value, onChange }) {
  const [opts, setOpts] = useState([]);
  useEffect(() => { if (f.endpoint) admin.get(f.endpoint).then((r) => setOpts(r.data)).catch(() => {}); }, [f.endpoint]);
  if (f.bool) {
    return <select className="form-select w-auto" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{f.label}: any</option><option value="1">{f.label}: yes</option><option value="0">{f.label}: no</option></select>;
  }
  return <select className="form-select w-auto" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{f.label}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>;
}

export default function ResourcePage({ resource }) {
  const cfg = RESOURCES[resource];
  const { can } = useAuth();
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({});
  const [editing, setEditing] = useState(null);
  const P = (a) => can(`${cfg.permission}.${a}`);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    Object.entries(filters).forEach(([k, v]) => v !== '' && p.set(k, v));
    return p.toString();
  }, [q, filters]);
  const filtered = !!query;

  const load = useCallback(() => admin.get(`${cfg.endpoint}${query ? `?${query}` : ''}`).then((r) => setItems(r.data)).catch((e) => toast.error(e.message)), [cfg.endpoint, query]);
  useEffect(() => { setItems(null); }, [resource]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  if (!P('view')) return <Forbidden />;

  async function reorder(next) {
    const prev = items;
    setItems(next);
    try { await admin.put(`${cfg.endpoint}/reorder`, { ids: next.map((x) => x.id) }); toast.success('Order saved', { id: 'order' }); }
    catch (e) { setItems(prev); toast.error(e.message); }
  }
  async function toggle(row, key) {
    const value = !row[key];
    setItems((list) => list.map((x) => (x.id === row.id ? { ...x, [key]: value } : x)));
    try { await admin.patch(`${cfg.endpoint}/${row.id}/toggle`, { field: key, value }); }
    catch (e) { toast.error(e.message); load(); }
  }
  async function remove(row) {
    if (!(await confirm({ title: `Delete ${cfg.singular}?`, message: `"${cfg.primary(row)}" will be permanently removed from the website.` }))) return;
    try { await admin.del(`${cfg.endpoint}/${row.id}`); toast.success('Deleted'); setItems((l) => l.filter((x) => x.id !== row.id)); }
    catch (e) { toast.error(e.message); }
  }
  const visibleCount = items?.filter((x) => x.is_active).length ?? 0;

  return (
    <>
      <PageHead title={cfg.title} subtitle={cfg.subtitle}>
        {P('create') && <button type="button" className="btn btn-primary" onClick={() => setEditing({})}><i className="bi bi-plus-lg" />Add {cfg.singular}</button>}
      </PageHead>
      <Card bodyClass="card-body pt-3"
        title={items ? `${items.length} ${items.length === 1 ? cfg.singular : cfg.title.toLowerCase()}` : 'Loading…'}
        subtitle={items ? `${visibleCount} visible on website${filtered ? ' · filtered' : ''}` : ''}
        action={<div className="filter-bar justify-content-end">
          <SearchInput value={q} onChange={setQ} placeholder={`Search ${cfg.title.toLowerCase()}…`} />
          {(cfg.filters || []).map((f) => <FilterSelect key={f.key} f={f} value={filters[f.key] ?? ''} onChange={(v) => setFilters((s) => ({ ...s, [f.key]: v }))} />)}
        </div>}>
        {filtered && items?.length > 0 && <div className="alert alert-light border small py-2"><i className="bi bi-info-circle me-1" />Clear search and filters to reorder by drag &amp; drop.</div>}
        {!items ? <Spinner /> : !items.length ? (
          <Empty icon={cfg.icon} title={filtered ? 'No matches' : `No ${cfg.title.toLowerCase()} yet`}>
            {!filtered && P('create') && <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="bi bi-plus-lg" />Add the first one</button>}
          </Empty>
        ) : (
          <SortableList items={items} onReorder={reorder} disabled={filtered || !P('edit')}>
            {(row, { handle, index }) => (
              <div className={`sort-item ${row.is_active ? '' : 'muted'}`}>
                {!filtered && P('edit') ? handle : <span style={{ width: 22 }} />}
                <span className="pos-num">{index + 1}</span>
                <Thumb src={cfg.thumb?.(row)} icon={cfg.thumbIcon || cfg.icon} contain={cfg.contain} />
                <div className="si-main" role="button" tabIndex={0} onClick={() => P('edit') && setEditing(row)} onKeyDown={(e) => e.key === 'Enter' && P('edit') && setEditing(row)}>
                  <div className="t">{cfg.primary(row)}{!row.is_active && <span className="badge-x st-draft ms-2">Hidden</span>}</div>
                  <div className="s">{cfg.secondary?.(row)}</div>
                </div>
                <div className="si-actions">
                  {(cfg.toggles || []).map((t) => (
                    <button key={t.key} type="button" disabled={!P('edit')} onClick={() => toggle(row, t.key)} title={`${t.label}: ${row[t.key] ? 'on' : 'off'}`}
                      className={`btn btn-sm d-none d-md-inline-flex ${row[t.key] ? 'btn-soft' : 'btn-ghost'}`} aria-pressed={!!row[t.key]}>
                      <i className={`bi ${t.icon}${row[t.key] && t.icon !== 'bi-eye' ? '-fill' : row[t.key] ? '' : t.icon === 'bi-eye' ? '-slash' : ''}`} /><span className="d-none d-xl-inline">{t.label}</span>
                    </button>
                  ))}
                  {cfg.preview && <a className="btn btn-ghost btn-icon" href={cfg.preview(row)} target="_blank" rel="noreferrer" title="View on website"><i className="bi bi-box-arrow-up-right" /></a>}
                  {P('edit') && <button type="button" className="btn btn-ghost btn-icon" title="Edit" onClick={() => setEditing(row)}><i className="bi bi-pencil" /></button>}
                  {P('delete') && <button type="button" className="btn btn-ghost btn-icon danger" title="Delete" onClick={() => remove(row)}><i className="bi bi-trash" /></button>}
                </div>
              </div>
            )}
          </SortableList>
        )}
      </Card>
      {editing && <ResourceForm cfg={cfg} record={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
