import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { Modal, Spinner, Empty } from './ui.jsx';

export const isImage = (m) => /\.(png|jpe?g|webp|gif|svg)$/i.test(m.url);
export const fmtSize = (b) => (!b ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

export function useMedia() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => admin.get(`/media${q ? `?q=${encodeURIComponent(q)}` : ''}`).then((r) => setItems(r.data)).catch((e) => toast.error(e.message)), [q]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  return { items, q, setQ, reload: load };
}

export function Dropzone({ onUploaded }) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  async function send(files) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const r = await admin.upload(files);
      toast.success(`${r.data.length} file(s) uploaded`);
      onUploaded?.(r.data);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <div className={`dropzone ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files); }}>
      {busy ? <Spinner small /> : <>
        <i className="bi bi-cloud-arrow-up fs-3 d-block mb-1" />
        <div><strong>Drag & drop images here</strong> or <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => input.current.click()}>browse</button></div>
        <div className="small">JPG, PNG, WEBP, GIF, SVG or PDF · up to 8 MB each</div>
      </>}
      <input ref={input} type="file" hidden multiple accept="image/*,application/pdf" onChange={(e) => { send(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

export default function MediaPicker({ onClose, onSelect }) {
  const { items, q, setQ, reload } = useMedia();
  const [sel, setSel] = useState(null);
  return (
    <Modal title="Media library" onClose={onClose} width={920}
      footer={<><button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={!sel} onClick={() => onSelect(sel)}><i className="bi bi-check2" />Use selected</button></>}>
      <Dropzone onUploaded={(files) => { reload(); if (files[0]) setSel(files[0].url); }} />
      <div className="filter-bar my-3"><div className="search"><i className="bi bi-search" /><input className="form-control" placeholder="Search files…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {!items ? <Spinner /> : !items.length ? <Empty icon="bi-images" title="No files found" /> : (
        <div className="media-grid">
          {items.filter(isImage).map((m) => (
            <button type="button" key={m.id} className={`media-tile ${sel === m.url ? 'selected' : ''}`} onClick={() => setSel(m.url)} onDoubleClick={() => onSelect(m.url)}>
              <div className={`img ${/icons|\.png$|\.svg$/.test(m.url) ? 'contain' : ''}`} style={{ backgroundImage: `url("${m.url}")` }} />
              <div className="meta"><div className="n">{m.original_name}</div><div className="text-muted">{fmtSize(m.size)}</div></div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
