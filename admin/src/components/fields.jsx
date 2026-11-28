import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { admin } from '../api.js';
import SortableList from './Sortable.jsx';
import MediaPicker from './MediaPicker.jsx';
import { Spinner } from './ui.jsx';

const RichEditor = lazy(() => import('./RichEditor.jsx'));

export const ICONS = ['bi-heart-pulse', 'bi-heart', 'bi-heart-fill', 'bi-hospital', 'bi-capsule', 'bi-droplet', 'bi-droplet-half', 'bi-bandaid', 'bi-balloon-heart',
  'bi-lungs', 'bi-activity', 'bi-clipboard2-pulse', 'bi-clipboard-heart', 'bi-file-earmark-medical', 'bi-prescription2', 'bi-thermometer-half', 'bi-virus',
  'bi-truck-front', 'bi-telephone', 'bi-telephone-fill', 'bi-whatsapp', 'bi-envelope', 'bi-geo-alt', 'bi-clock', 'bi-clock-history', 'bi-calendar-check',
  'bi-shield-check', 'bi-shield-plus', 'bi-credit-card-2-front', 'bi-cash-coin', 'bi-people', 'bi-person-badge', 'bi-person-heart', 'bi-person-wheelchair',
  'bi-headset', 'bi-house-heart', 'bi-box-seam', 'bi-tools', 'bi-award', 'bi-patch-check', 'bi-star', 'bi-hand-thumbs-up', 'bi-emoji-smile', 'bi-soundwave',
  'bi-eye', 'bi-egg-fried', 'bi-moon-stars', 'bi-signpost-split', 'bi-lightning-charge', 'bi-info-circle', 'bi-question-circle', 'bi-chat-dots', 'bi-camera-video'];

const isBlank = (v) => v == null || v === '';

/** Renders a list of field definitions against a values object. */
export function FormFields({ fields, values, onChange }) {
  return (
    <div className="row g-3">
      {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => {
        if (f.type === 'heading') {
          return <div key={f.label} className="col-12"><div className="fg-title text-uppercase small fw-bold text-muted mt-2" style={{ letterSpacing: '.06em' }}>{f.label}</div>{f.help && <div className="form-text mt-0">{f.help}</div>}</div>;
        }
        return (
          <div key={f.key} className={f.col || 'col-12'}>
            <Field f={f} value={values?.[f.key]} onChange={(v) => onChange(f.key, v)} values={values} />
          </div>
        );
      })}
    </div>
  );
}

function Label({ f, htmlFor }) {
  if (!f.label || f.type === 'toggle') return null;
  return <label className="form-label" htmlFor={htmlFor}>{f.label}{f.required && <span className="text-danger"> *</span>}</label>;
}

export function Field({ f, value, onChange }) {
  const id = `f-${f.key}`;
  const help = f.help && <div className="form-text">{f.help}</div>;
  switch (f.type) {
    case 'textarea':
      return <><Label f={f} htmlFor={id} /><textarea id={id} className="form-control" rows={f.rows || 3} value={value ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />{help}</>;
    case 'number':
      return <><Label f={f} htmlFor={id} /><input id={id} type="number" className="form-control" value={value ?? ''} min={f.min} max={f.max} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />{help}</>;
    case 'select':
      return <><Label f={f} htmlFor={id} /><select id={id} className="form-select" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {f.placeholder !== false && !f.noEmpty && <option value="">{f.placeholder || '— Select —'}</option>}
        {f.options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>{help}</>;
    case 'remote-select':
      return <RemoteSelect f={f} id={id} value={value} onChange={onChange} help={help} />;
    case 'toggle':
      return <div className="d-flex align-items-start gap-2 p-2 rounded-3 border bg-white">
        <div className="form-check form-switch m-0 pt-1"><input className="form-check-input" type="checkbox" role="switch" id={id} checked={value === undefined ? !!f.default : !!value} onChange={(e) => onChange(e.target.checked)} /></div>
        <label htmlFor={id} className="small"><span className="fw-semibold d-block">{f.label}</span>{f.help && <span className="text-muted">{f.help}</span>}</label>
      </div>;
    case 'html':
      return <><Label f={f} /><Suspense fallback={<Spinner small />}><RichEditor value={value || ''} onChange={onChange} tall={f.tall} /></Suspense>{help}</>;
    case 'image':
      return <><Label f={f} /><ImageField value={value} onChange={onChange} />{help}</>;
    case 'icon':
      return <><Label f={f} /><IconField value={value} onChange={onChange} allowImage={f.allowImage} />{help}</>;
    case 'link':
      return <><Label f={f} htmlFor={id} /><LinkField id={id} value={value} onChange={onChange} />{help}</>;
    case 'list':
      return <><Label f={f} /><ListField value={value || []} onChange={onChange} placeholder={f.placeholder} />{help}</>;
    case 'repeater':
      return <><Label f={f} /><Repeater f={f} value={value || []} onChange={onChange} />{help}</>;
    case 'refs':
      return <><Label f={f} /><RefsField f={f} value={value || []} onChange={onChange} />{help}</>;
    case 'tags':
      return <><Label f={f} htmlFor={id} /><input id={id} className="form-control" value={(value || []).join(', ')} placeholder={f.placeholder}
        onChange={(e) => onChange(e.target.value.split(',').map((t) => t.trimStart()).filter((t, i, a) => t || i === a.length - 1))}
        onBlur={(e) => onChange(e.target.value.split(',').map((t) => t.trim()).filter(Boolean))} />{help || <div className="form-text">Separate with commas</div>}</>;
    case 'color':
      return <><Label f={f} htmlFor={id} /><div className="d-flex gap-2"><input id={id} type="color" className="form-control form-control-color" value={value || '#12907a'} onChange={(e) => onChange(e.target.value)} /><input className="form-control" value={value || ''} onChange={(e) => onChange(e.target.value)} /></div>{help}</>;
    case 'datetime':
      return <><Label f={f} htmlFor={id} /><input id={id} type="datetime-local" className="form-control" value={value ? String(value).replace(' ', 'T').slice(0, 16) : ''} onChange={(e) => onChange(e.target.value)} />{help}</>;
    case 'date':
      return <><Label f={f} htmlFor={id} /><input id={id} type="date" className="form-control" value={value ? String(value).slice(0, 10) : ''} onChange={(e) => onChange(e.target.value)} />{help}</>;
    default:
      return <><Label f={f} htmlFor={id} /><input id={id} className="form-control" value={value ?? ''} placeholder={f.placeholder} maxLength={f.maxLength} onChange={(e) => onChange(e.target.value)} />{help}</>;
  }
}

function RemoteSelect({ f, id, value, onChange, help }) {
  const [opts, setOpts] = useState([]);
  useEffect(() => { admin.get(f.endpoint).then((r) => setOpts(r.data || [])).catch(() => {}); }, [f.endpoint]);
  return <><Label f={f} htmlFor={id} /><select id={id} className="form-select" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : (f.numeric ? Number(e.target.value) : e.target.value))}>
    <option value="">{f.placeholder || '— None —'}</option>
    {opts.map((o) => <option key={o[f.valueKey || 'id']} value={o[f.valueKey || 'id']}>{o[f.labelKey || 'name']}</option>)}
  </select>{help}</>;
}

export function ImageField({ value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="img-field">
      <div className="preview">{value ? <img src={value} alt="" /> : <i className="bi bi-image fs-4" />}</div>
      <div className="flex-grow-1">
        <input className="form-control form-control-sm mb-2" value={value || ''} placeholder="/uploads/… or https://…" onChange={(e) => onChange(e.target.value)} />
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setOpen(true)}><i className="bi bi-images" />Choose / upload</button>
          {value && <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => onChange('')}><i className="bi bi-x-lg" />Remove</button>}
        </div>
      </div>
      {open && <MediaPicker onClose={() => setOpen(false)} onSelect={(url) => { onChange(url); setOpen(false); }} />}
    </div>
  );
}

function IconField({ value, onChange, allowImage }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [media, setMedia] = useState(false);
  const isImg = value && !value.startsWith('bi-');
  return (
    <div>
      <div className="d-flex gap-2 align-items-center">
        <span className="thumb contain">{isImg ? <img src={value} alt="" /> : <i className={`bi ${value || 'bi-question-lg'} fs-5`} />}</span>
        <input className="form-control" value={value || ''} placeholder="bi-heart-pulse" onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="btn btn-soft text-nowrap" onClick={() => setOpen(!open)}><i className="bi bi-grid-3x3-gap" />Icons</button>
        {allowImage && <button type="button" className="btn btn-soft text-nowrap" onClick={() => setMedia(true)}><i className="bi bi-image" />Image</button>}
      </div>
      {open && (
        <div className="border rounded-3 p-2 mt-2 bg-white">
          <input className="form-control form-control-sm mb-2" placeholder="Filter icons…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="icon-grid">
            {ICONS.filter((i) => i.includes(q.toLowerCase())).map((i) => (
              <button type="button" key={i} title={i} className={value === i ? 'on' : ''} onClick={() => { onChange(i); setOpen(false); }}><i className={`bi ${i}`} /></button>
            ))}
          </div>
          <div className="form-text">Any <a href="https://icons.getbootstrap.com/" target="_blank" rel="noreferrer">Bootstrap icon</a> name works, e.g. bi-hospital.</div>
        </div>
      )}
      {media && <MediaPicker onClose={() => setMedia(false)} onSelect={(url) => { onChange(url); setMedia(false); }} />}
    </div>
  );
}

const PAGES = [['/', 'Home'], ['/about', 'About'], ['/departments', 'Departments'], ['/services', 'Services'], ['/doctors', 'Doctors'], ['/blog', 'Blog'], ['/contact', 'Contact'], ['/contact#appointment', 'Appointment form']];

/** Link with helpers for the "whatsapp:" and "tel:" conventions used by the public site. */
export function LinkField({ id, value = '', onChange }) {
  const kind = value?.startsWith('whatsapp:') ? 'wa' : value?.startsWith('tel:') ? 'tel' : 'url';
  const body = kind === 'wa' ? value.slice(9) : kind === 'tel' ? value.slice(4) : value;
  const setKind = (k) => onChange(k === 'wa' ? `whatsapp:${kind === 'wa' ? body : 'Hello Lifeline Hospital, '}` : k === 'tel' ? `tel:${kind === 'tel' ? body : '+91'}` : (kind === 'url' ? body : '/'));
  return (
    <div>
      <div className="input-group">
        <select className="form-select" style={{ maxWidth: 140 }} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Link type">
          <option value="url">Page / URL</option><option value="wa">WhatsApp</option><option value="tel">Phone call</option>
        </select>
        <input id={id} className="form-control" value={body} placeholder={kind === 'wa' ? 'Message that opens in WhatsApp' : kind === 'tel' ? '+91 …' : '/contact or https://…'}
          onChange={(e) => onChange(kind === 'wa' ? `whatsapp:${e.target.value}` : kind === 'tel' ? `tel:${e.target.value}` : e.target.value)} />
        {kind === 'url' && (
          <select className="form-select" style={{ maxWidth: 120 }} value="" aria-label="Pick a page" onChange={(e) => e.target.value && onChange(e.target.value)}>
            <option value="">Pages…</option>
            {PAGES.map(([u, l]) => <option key={u} value={u}>{l}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function ListField({ value, onChange, placeholder }) {
  const items = useMemo(() => value.map((v, i) => ({ id: `i${i}`, v })), [value]);
  return (
    <div>
      <SortableList items={items} onReorder={(next) => onChange(next.map((x) => x.v))} className="d-flex flex-column gap-2">
        {(it, { handle, index }) => (
          <div className="d-flex gap-2 align-items-center">
            {handle}
            <input className="form-control form-control-sm" value={it.v} placeholder={placeholder} onChange={(e) => onChange(value.map((x, j) => (j === index ? e.target.value : x)))} />
            <button type="button" className="btn btn-ghost btn-icon danger" aria-label="Remove" onClick={() => onChange(value.filter((_, j) => j !== index))}><i className="bi bi-trash" /></button>
          </div>
        )}
      </SortableList>
      <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => onChange([...value, ''])}><i className="bi bi-plus-lg" />Add item</button>
    </div>
  );
}

/** Sortable list of objects; each item edits with nested fields. */
function Repeater({ f, value, onChange }) {
  const [open, setOpen] = useState(value.length === 1 ? 0 : null);
  const [keys] = useState(() => new WeakMap());
  let seq = 0;
  const items = value.map((v) => {
    if (!keys.has(v)) keys.set(v, `r${Date.now()}-${seq++}-${Math.random().toString(36).slice(2, 6)}`);
    return { id: keys.get(v), v };
  });
  const update = (i, k, val) => {
    const next = value.map((x, j) => (j === i ? { ...x, [k]: val } : x));
    keys.set(next[i], keys.get(value[i]));
    onChange(next);
  };
  const title = (v, i) => {
    const t = v[f.itemLabel || 'title'] || v.label || v.text || v.name;
    return t ? String(t).replace(/<[^>]+>/g, '').slice(0, 80) : `${f.itemName || 'Item'} ${i + 1}`;
  };
  const max = f.max || 50;
  return (
    <div>
      <SortableList items={items} onReorder={(next) => onChange(next.map((x) => x.v))} className="">
        {(it, { handle, index, overlay }) => (
          <div className="repeater-item">
            <div className="ri-head" onClick={() => !overlay && setOpen(open === index ? null : index)}>
              <span onClick={(e) => e.stopPropagation()}>{handle}</span>
              {f.thumbKey && it.v[f.thumbKey] && <span className="thumb" style={{ width: 30, height: 30 }}>{String(it.v[f.thumbKey]).startsWith('bi-') ? <i className={`bi ${it.v[f.thumbKey]}`} /> : <img src={it.v[f.thumbKey]} alt="" />}</span>}
              <span className="t">{title(it.v, index)}</span>
              <button type="button" className="btn btn-ghost btn-icon" title="Duplicate" aria-label="Duplicate" onClick={(e) => { e.stopPropagation(); if (value.length < max) onChange([...value.slice(0, index + 1), { ...it.v }, ...value.slice(index + 1)]); }}><i className="bi bi-copy" /></button>
              <button type="button" className="btn btn-ghost btn-icon danger" title="Remove" aria-label="Remove" onClick={(e) => { e.stopPropagation(); onChange(value.filter((_, j) => j !== index)); }}><i className="bi bi-trash" /></button>
              <i className={`bi bi-chevron-${open === index ? 'up' : 'down'} text-muted`} />
            </div>
            {open === index && !overlay && (
              <div className="ri-body"><FormFields fields={f.fields} values={it.v} onChange={(k, v) => update(index, k, v)} /></div>
            )}
          </div>
        )}
      </SortableList>
      {value.length < max && (
        <button type="button" className="btn btn-soft btn-sm mt-1" onClick={() => {
          const blank = Object.fromEntries(f.fields.filter((x) => x.key).map((x) => [x.key, x.default ?? (x.type === 'toggle' ? false : '')]));
          onChange([...value, blank]); setOpen(value.length);
        }}><i className="bi bi-plus-lg" />Add {f.itemName || 'item'}</button>
      )}
    </div>
  );
}

/** Pick records from another table and order them (e.g. doctors shown on a service page). */
function RefsField({ f, value, onChange }) {
  const [all, setAll] = useState([]);
  const [pick, setPick] = useState('');
  useEffect(() => { admin.get(f.endpoint).then((r) => setAll(r.data || [])).catch(() => {}); }, [f.endpoint]);
  const chosen = value.map((id) => all.find((x) => x.id === id) || { id, [f.labelKey || 'name']: `#${id}` });
  return (
    <div>
      <SortableList items={chosen} onReorder={(next) => onChange(next.map((x) => x.id))}>
        {(it, { handle }) => (
          <div className="sort-item py-1">
            {handle}
            <div className="si-main"><div className="t small">{it[f.labelKey || 'name']}</div>{f.subKey && <div className="s">{it[f.subKey]}</div>}</div>
            <button type="button" className="btn btn-ghost btn-icon danger" aria-label="Remove" onClick={() => onChange(value.filter((x) => x !== it.id))}><i className="bi bi-x-lg" /></button>
          </div>
        )}
      </SortableList>
      <div className="d-flex gap-2 mt-2">
        <select className="form-select form-select-sm" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Add {f.itemName || 'item'}…</option>
          {all.filter((x) => !value.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x[f.labelKey || 'name']}{f.subKey ? ` — ${x[f.subKey]}` : ''}</option>)}
        </select>
        <button type="button" className="btn btn-soft btn-sm" disabled={!pick} onClick={() => { onChange([...value, Number(pick)]); setPick(''); }}><i className="bi bi-plus-lg" />Add</button>
      </div>
    </div>
  );
}

export function validate(fields, values) {
  const missing = fields.filter((f) => f.required && (!f.showIf || f.showIf(values)) && isBlank(values[f.key])).map((f) => f.label);
  return missing.length ? `Please fill in: ${missing.join(', ')}` : null;
}
