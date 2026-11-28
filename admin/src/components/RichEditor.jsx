import { useState } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

const modules = {
  toolbar: [
    [{ header: [2, 3, 4, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['blockquote', 'link', 'image'],
    [{ align: [] }],
    ['clean']
  ]
};

/**
 * Visual editor with an HTML source mode. The visual editor simplifies markup it doesn't know
 * (custom classes, boxes), so articles with special formatting are best edited in HTML mode.
 */
export default function RichEditor({ value, onChange, tall }) {
  const [source, setSource] = useState(() => /class="|<table|<div/.test(value || ''));
  return (
    <div className={tall ? 'rich-tall' : ''}>
      <div className="d-flex justify-content-end mb-1">
        <div className="seg">
          <button type="button" className={!source ? 'on' : ''} onClick={() => setSource(false)}><i className="bi bi-type" /> Visual</button>
          <button type="button" className={source ? 'on' : ''} onClick={() => setSource(true)}><i className="bi bi-code-slash" /> HTML</button>
        </div>
      </div>
      {source
        ? <textarea className="form-control font-monospace small" rows={tall ? 22 : 10} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
        : <ReactQuill theme="snow" value={value} onChange={(v) => onChange(v === '<p><br></p>' ? '' : v)} modules={modules} />}
      {source && <div className="form-text">Scripts and unsafe attributes are removed automatically when you save.</div>}
    </div>
  );
}
