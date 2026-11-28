import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { FormFields } from '../components/fields.jsx';
import { PageHead, Card, Drawer, Spinner, Empty, StatusBadge, Avatar, SearchInput, confirm, timeAgo, fmtDate, Forbidden } from '../components/ui.jsx';

const STATUSES = ['new', 'confirmed', 'completed', 'cancelled'];
const waLink = (phone, name) => `https://wa.me/${String(phone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}?text=${encodeURIComponent(`Hello ${name}, this is Lifeline Hospital regarding your appointment request.`)}`;

function Editor({ record, onClose, onSaved, canEdit }) {
  const isNew = !record.id;
  const [v, setV] = useState({ status: isNew ? 'confirmed' : record.status, source: 'phone', ...record });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!v.patient_name || !v.phone) return toast.error('Patient name and phone are required');
    setBusy(true);
    try {
      const r = isNew ? await admin.post('/appointments', v) : await admin.put(`/appointments/${record.id}`, v);
      toast.success(isNew ? 'Appointment added' : 'Appointment updated');
      onSaved(r);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Drawer title={isNew ? 'New appointment' : record.patient_name} onClose={onClose}
      icon={<Avatar name={v.patient_name || '+'} />}
      footer={canEdit && <><button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy}><i className="bi bi-check2" />{isNew ? 'Add appointment' : 'Save'}</button></>}>
      {!isNew && (
        <div className="d-flex flex-wrap gap-2 mb-3">
          <a className="btn btn-soft btn-sm" href={`tel:${record.phone}`}><i className="bi bi-telephone" />Call {record.phone}</a>
          <a className="btn btn-sm btn-success" href={waLink(record.phone, record.patient_name)} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp" />WhatsApp</a>
          <span className="ms-auto small text-muted align-self-center">Received {fmtDate(record.created_at, true)} via {record.source}</span>
        </div>
      )}
      {!isNew && canEdit && (
        <div className="field-group">
          <div className="fg-title">Status</div>
          <div className="d-flex flex-wrap gap-2">{STATUSES.map((s) => (
            <button key={s} type="button" className={`btn btn-sm ${v.status === s ? 'btn-primary' : 'btn-light border'}`} onClick={() => setV({ ...v, status: s })}><StatusBadge status={s} /></button>
          ))}</div>
        </div>
      )}
      <fieldset disabled={!canEdit}>
        <FormFields values={v} onChange={(k, val) => setV((s) => ({ ...s, [k]: val }))} fields={[
          { key: 'patient_name', label: 'Patient name', required: true, col: 'col-md-6' },
          { key: 'phone', label: 'Phone', required: true, col: 'col-md-6' },
          { key: 'department', label: 'Department', type: 'remote-select', endpoint: '/departments', valueKey: 'name', col: 'col-md-6', placeholder: 'General enquiry' },
          { key: 'doctor_id', label: 'Doctor', type: 'remote-select', endpoint: '/doctors', numeric: true, col: 'col-md-6', placeholder: 'Not assigned' },
          { key: 'preferred_date', label: 'Date', type: 'date', col: 'col-md-6' },
          { key: 'preferred_time', label: 'Time', type: 'select', col: 'col-md-6', options: ['Morning', 'Afternoon', 'Evening'], placeholder: 'Any time' },
          ...(isNew ? [{ key: 'source', label: 'Received via', type: 'select', col: 'col-md-6', noEmpty: true, options: [{ value: 'phone', label: 'Phone call' }, { value: 'walk-in', label: 'Walk-in' }, { value: 'website', label: 'Website' }] },
            { key: 'status', label: 'Status', type: 'select', col: 'col-md-6', noEmpty: true, options: STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })) }] : []),
          { key: 'email', label: 'Email', col: 'col-12' },
          { key: 'message', label: 'Patient message', type: 'textarea', rows: 3 },
          { key: 'notes', label: 'Internal notes', type: 'textarea', rows: 3, help: 'Only visible to staff' }
        ]} />
      </fieldset>
      {record.handled_by_name && <p className="small text-muted mt-3 mb-0"><i className="bi bi-person-check me-1" />Last handled by {record.handled_by_name} · {timeAgo(record.updated_at)}</p>}
    </Drawer>
  );
}

export default function Appointments() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const status = params.get('status') || '';
  const page = Number(params.get('page') || 1);
  const from = params.get('from') || '', to = params.get('to') || '';
  const setParam = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };

  const qs = useMemo(() => {
    const p = new URLSearchParams({ page, limit: 20 });
    if (status) p.set('status', status);
    if (q) p.set('q', q);
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    return p.toString();
  }, [status, q, page, from, to]);
  const load = useCallback(() => admin.get(`/appointments?${qs}`).then(setData).catch((e) => toast.error(e.message)), [qs]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  if (!can('appointments.view')) return <Forbidden />;
  const counts = data?.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  async function quick(r, s) {
    try { await admin.put(`/appointments/${r.id}`, { status: s }); toast.success(`Marked as ${s}`); load(); } catch (e) { toast.error(e.message); }
  }
  async function remove(r) {
    if (!(await confirm({ title: 'Delete appointment?', message: `The request from ${r.patient_name} will be permanently deleted.` }))) return;
    try { await admin.del(`/appointments/${r.id}`); toast.success('Deleted'); load(); } catch (e) { toast.error(e.message); }
  }
  const exportUrl = `/api/admin/appointments/export?${new URLSearchParams(Object.fromEntries([...new URLSearchParams(qs)].filter(([k]) => !['page', 'limit'].includes(k))))}`;

  return (
    <>
      <PageHead title="Appointments" subtitle="Requests from the website form and chat assistant, plus bookings added by staff.">
        {can('appointments.export') && <a className="btn btn-light" href={exportUrl}><i className="bi bi-download" />Export CSV</a>}
        {can('appointments.create') && <button type="button" className="btn btn-primary" onClick={() => setEditing({})}><i className="bi bi-plus-lg" />Add appointment</button>}
      </PageHead>
      <div className="row g-3 mb-3">
        {[['', 'All requests', 'bi-inbox', 'tone-slate', total], ...STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1),
          { new: 'bi-hourglass-split', confirmed: 'bi-calendar-check', completed: 'bi-check-circle', cancelled: 'bi-x-circle' }[s],
          { new: 'tone-amber', confirmed: 'tone-blue', completed: 'tone-teal', cancelled: 'tone-rose' }[s], counts[s] || 0])].map(([k, l, ic, tone, n]) => (
          <div key={l} className="col-6 col-md">
            <button type="button" onClick={() => setParam('status', k)} className={`card-x w-100 text-start p-3 d-flex align-items-center gap-3 ${status === k ? 'border-primary' : ''}`} style={status === k ? { boxShadow: '0 0 0 3px rgba(18,144,122,.12)' } : undefined}>
              <span className={`thumb ${tone}`} style={{ width: 40, height: 40 }}><i className={`bi ${ic}`} /></span>
              <span><span className="d-block fw-semibold fs-5 lh-1">{n}</span><span className="small text-muted">{l}</span></span>
            </button>
          </div>
        ))}
      </div>
      <Card bodyClass="p-0" title={status ? `${status[0].toUpperCase() + status.slice(1)} requests` : 'All requests'}
        action={<div className="filter-bar justify-content-end">
          <SearchInput value={q} onChange={(v) => { setQ(v); setParam('page', ''); }} placeholder="Name, phone or message…" />
          <input type="date" className="form-control w-auto" value={from} onChange={(e) => setParam('from', e.target.value)} aria-label="From date" />
          <input type="date" className="form-control w-auto" value={to} onChange={(e) => setParam('to', e.target.value)} aria-label="To date" />
        </div>}>
        {!data ? <Spinner /> : !data.data.length ? <Empty icon="bi-calendar2" title="No appointments found" text="Try a different filter." /> : (
          <div className="table-responsive"><table className="table table-x">
            <thead><tr><th>Patient</th><th>Department / doctor</th><th>Preferred</th><th>Message</th><th>Status</th><th>Received</th><th /></tr></thead>
            <tbody>{data.data.map((r) => (
              <tr key={r.id} role="button" onClick={() => setEditing(r)}>
                <td><div className="d-flex align-items-center gap-2"><Avatar name={r.patient_name} small /><div><div className="fw-semibold">{r.patient_name}</div><div className="small text-muted">{r.phone}</div></div></div></td>
                <td className="small"><div>{r.department || 'General enquiry'}</div>{r.doctor_name && <div className="text-muted">{r.doctor_name}</div>}</td>
                <td className="small text-nowrap">{r.preferred_date ? fmtDate(r.preferred_date) : 'Any day'}<div className="text-muted">{r.preferred_time || 'Any time'}</div></td>
                <td className="small text-muted" style={{ maxWidth: 240 }}><div className="text-truncate">{r.message || '—'}</div></td>
                <td><StatusBadge status={r.status} /></td>
                <td className="small text-muted text-nowrap">{timeAgo(r.created_at)}<div><i className={`bi ${r.source === 'chatbot' ? 'bi-robot' : r.source === 'website' ? 'bi-globe2' : 'bi-telephone'} me-1`} />{r.source}</div></td>
                <td className="text-end text-nowrap" onClick={(e) => e.stopPropagation()}>
                  {can('appointments.edit') && r.status === 'new' && <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => quick(r, 'confirmed')}><i className="bi bi-check2" />Confirm</button>}
                  {can('appointments.edit') && r.status === 'confirmed' && <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => quick(r, 'completed')}><i className="bi bi-check2-all" />Done</button>}
                  <a className="btn btn-ghost btn-icon" href={waLink(r.phone, r.patient_name)} target="_blank" rel="noreferrer" title="WhatsApp patient"><i className="bi bi-whatsapp" /></a>
                  {can('appointments.delete') && <button type="button" className="btn btn-ghost btn-icon danger" onClick={() => remove(r)} title="Delete"><i className="bi bi-trash" /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {data && data.total > data.limit && (
          <div className="d-flex justify-content-between align-items-center p-3 border-top small">
            <span className="text-muted">Showing {(page - 1) * data.limit + 1}–{Math.min(page * data.limit, data.total)} of {data.total}</span>
            <div className="d-flex gap-1">
              <button type="button" className="btn btn-light btn-sm" disabled={page <= 1} onClick={() => setParam('page', page - 1)}><i className="bi bi-chevron-left" /></button>
              <span className="px-2 align-self-center">Page {page} of {pages}</span>
              <button type="button" className="btn btn-light btn-sm" disabled={page >= pages} onClick={() => setParam('page', page + 1)}><i className="bi bi-chevron-right" /></button>
            </div>
          </div>
        )}
      </Card>
      {editing && <Editor record={editing} canEdit={editing.id ? can('appointments.edit') : can('appointments.create')} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
