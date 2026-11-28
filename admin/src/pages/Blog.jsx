import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { FormFields, Field } from '../components/fields.jsx';
import { PageHead, Card, Spinner, Empty, StatusBadge, SearchInput, confirm, fmtDate, timeAgo, Thumb, Forbidden, Avatar } from '../components/ui.jsx';
import { SITE_ORIGIN } from './PageBuilder.jsx';

export function BlogList() {
  const { can } = useAuth();
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (status) p.set('status', status);
    return admin.get(`/blog-posts?${p}`).then((r) => setRows(r.data)).catch((e) => toast.error(e.message));
  }, [q, status]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  if (!can('blog.view')) return <Forbidden />;

  async function setPublished(r, publish) {
    try { await admin.put(`/blog-posts/${r.id}`, { status: publish ? 'published' : 'draft' }); toast.success(publish ? 'Published' : 'Moved to drafts'); load(); }
    catch (e) { toast.error(e.message); }
  }
  async function remove(r) {
    if (!(await confirm({ title: 'Delete article?', message: `"${r.title}" and its comments will be deleted permanently.` }))) return;
    try { await admin.del(`/blog-posts/${r.id}`); toast.success('Article deleted'); load(); } catch (e) { toast.error(e.message); }
  }
  async function feature(r) {
    try { await admin.patch(`/blog-posts/${r.id}/toggle`, { field: 'is_featured', value: !r.is_featured }); load(); } catch (e) { toast.error(e.message); }
  }

  return (
    <>
      <PageHead title="Blog articles" subtitle="Health articles in English and Hindi. The featured article is highlighted at the top of the blog.">
        {can('blog.create') && <Link className="btn btn-primary" to="/blog/new"><i className="bi bi-pencil-square" />Write article</Link>}
      </PageHead>
      <Card bodyClass="p-0" title={rows ? `${rows.length} article(s)` : 'Loading…'} action={<div className="filter-bar justify-content-end">
        <div className="seg">{[['', 'All'], ['published', 'Published'], ['draft', 'Drafts']].map(([k, l]) => <button key={k} type="button" className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>)}</div>
        <SearchInput value={q} onChange={setQ} placeholder="Search articles…" />
      </div>}>
        {!rows ? <Spinner /> : !rows.length ? <Empty icon="bi-journal" title="No articles found" /> : (
          <div className="table-responsive"><table className="table table-x">
            <thead><tr><th>Article</th><th>Category</th><th>Status</th><th>Stats</th><th>Published</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><div className="d-flex align-items-center gap-2"><Thumb src={r.cover_image} icon="bi-journal" />
                  <div className="min-w-0"><Link to={`/blog/${r.id}`} className="fw-semibold text-dark d-block text-truncate" style={{ maxWidth: 380 }}>{r.title}</Link>
                    <div className="small text-muted">{r.language} · {r.read_time} min read{r.is_featured && <span className="text-warning ms-2"><i className="bi bi-star-fill" /> Featured</span>}</div></div></div></td>
                <td className="small">{r.category_name || '—'}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="small text-muted text-nowrap"><i className="bi bi-eye me-1" />{r.views}<i className="bi bi-heart ms-2 me-1" />{r.likes}<i className="bi bi-chat ms-2 me-1" />{r.comment_count}</td>
                <td className="small text-muted text-nowrap">{r.published_at ? fmtDate(r.published_at) : '—'}</td>
                <td className="text-end text-nowrap">
                  {can('blog.edit') && <button type="button" className="btn btn-ghost btn-icon" title={r.is_featured ? 'Unfeature' : 'Make featured'} onClick={() => feature(r)}><i className={`bi ${r.is_featured ? 'bi-star-fill text-warning' : 'bi-star'}`} /></button>}
                  {can('blog.publish') && (r.status === 'published'
                    ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPublished(r, false)}>Unpublish</button>
                    : <button type="button" className="btn btn-soft btn-sm" onClick={() => setPublished(r, true)}><i className="bi bi-globe2" />Publish</button>)}
                  {r.status === 'published' && <a className="btn btn-ghost btn-icon" href={`${SITE_ORIGIN}/blog/${r.slug}`} target="_blank" rel="noreferrer" title="View"><i className="bi bi-box-arrow-up-right" /></a>}
                  {can('blog.edit') && <Link className="btn btn-ghost btn-icon" to={`/blog/${r.id}`} title="Edit"><i className="bi bi-pencil" /></Link>}
                  {can('blog.delete') && <button type="button" className="btn btn-ghost btn-icon danger" onClick={() => remove(r)} title="Delete"><i className="bi bi-trash" /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}

export function BlogEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const { can, user } = useAuth();
  const [v, setV] = useState(isNew ? { title: '', content: '', status: 'draft', language: 'English', tags: [], author: 'Lifeline Hospital Editorial Team', is_active: true } : null);
  const [busy, setBusy] = useState(false);
  const set = (k, val) => setV((s) => ({ ...s, [k]: val }));
  useEffect(() => { if (!isNew) admin.get(`/blog-posts/${id}`).then(setV).catch((e) => { toast.error(e.message); nav('/blog'); }); }, [id, isNew, nav]);
  const words = useMemo(() => (v?.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, [v?.content]);
  if (!can(isNew ? 'blog.create' : 'blog.view')) return <Forbidden />;
  if (!v) return <Spinner />;

  async function save(status) {
    if (!v.title.trim()) return toast.error('Please add a title');
    setBusy(true);
    try {
      const body = { ...v, status: status || v.status, read_time: v.read_time || Math.max(1, Math.round(words / 200)) };
      const r = isNew ? await admin.post('/blog-posts', body) : await admin.put(`/blog-posts/${id}`, body);
      toast.success(body.status === 'published' ? 'Article published' : 'Draft saved');
      if (isNew) nav(`/blog/${r.id}`, { replace: true }); else setV(r);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHead title={isNew ? 'New article' : 'Edit article'} crumbs={[{ label: 'Blog', to: '/blog' }, { label: isNew ? 'New' : v.title }]}>
        {!isNew && v.status === 'published' && <a className="btn btn-light" href={`${SITE_ORIGIN}/blog/${v.slug}`} target="_blank" rel="noreferrer"><i className="bi bi-box-arrow-up-right" />View</a>}
        <button type="button" className="btn btn-soft" disabled={busy} onClick={() => save('draft')}><i className="bi bi-save" />Save draft</button>
        {can('blog.publish') && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => save('published')}><i className="bi bi-globe2" />{v.status === 'published' ? 'Update' : 'Publish'}</button>}
      </PageHead>
      <div className="row g-3">
        <div className="col-xl-8">
          <Card>
            <input className="form-control form-control-lg border-0 px-0 fs-3 font-display fw-semibold mb-2" placeholder="Article title" value={v.title} onChange={(e) => set('title', e.target.value)} aria-label="Title" />
            <Field f={{ key: 'excerpt', label: 'Summary', type: 'textarea', rows: 2, help: 'Shown on article cards and in Google results.' }} value={v.excerpt} onChange={(x) => set('excerpt', x)} />
            <div className="mt-3"><Field f={{ key: 'content', label: 'Article', type: 'html', tall: true }} value={v.content} onChange={(x) => set('content', x)} /></div>
            <div className="small text-muted mt-2">{words} words · about {Math.max(1, Math.round(words / 200))} min read · Use "Heading 2" for sections; they become the "In this article" contents.</div>
          </Card>
        </div>
        <div className="col-xl-4 d-flex flex-column gap-3">
          <Card title="Publishing">
            <div className="d-flex align-items-center justify-content-between mb-3"><span className="small text-muted">Status</span><StatusBadge status={v.status} /></div>
            <FormFields values={v} onChange={set} fields={[
              { key: 'published_at', label: 'Publish date', type: 'datetime' },
              { key: 'is_featured', label: 'Featured article', type: 'toggle', help: 'Highlighted at the top of the blog page' }
            ]} />
            {!isNew && <div className="small text-muted mt-3"><i className="bi bi-eye me-1" />{v.views} reads · <i className="bi bi-heart me-1" />{v.likes} likes · updated {timeAgo(v.updated_at)}</div>}
          </Card>
          <Card title="Details">
            <FormFields values={v} onChange={set} fields={[
              { key: 'cover_image', label: 'Cover image', type: 'image' },
              { key: 'category_id', label: 'Category', type: 'remote-select', endpoint: '/blog-categories', numeric: true, col: 'col-md-6 col-xl-12' },
              { key: 'language', label: 'Language', type: 'select', noEmpty: true, options: ['English', 'Hindi'], col: 'col-md-6 col-xl-12' },
              { key: 'tags', label: 'Tags', type: 'tags', placeholder: 'Heart Health, Health Tips' },
              { key: 'author', label: 'Author' },
              { key: 'slug', label: 'URL slug', help: '/blog/<slug> · generated from the title if empty' }
            ]} />
          </Card>
          <Card title="Search engines">
            <FormFields values={v} onChange={set} fields={[{ key: 'meta_title', label: 'Meta title' }, { key: 'meta_description', label: 'Meta description', type: 'textarea', rows: 3 }]} />
          </Card>
          {!can('blog.publish') && <div className="alert alert-light border small"><i className="bi bi-info-circle me-1" />{user.role_name}s can save drafts. An editor with publish rights will review and publish.</div>}
        </div>
      </div>
    </>
  );
}

export function Comments() {
  const { can } = useAuth();
  const [status, setStatus] = useState('pending');
  const [data, setData] = useState(null);
  const [reply, setReply] = useState({});
  const load = useCallback(() => admin.get(`/comments${status ? `?status=${status}` : ''}`).then(setData).catch((e) => toast.error(e.message)), [status]);
  useEffect(() => { load(); }, [load]);
  if (!can('comments.view')) return <Forbidden />;
  const act = async (c, s) => { try { await admin.patch(`/comments/${c.id}`, { status: s }); toast.success(`Marked as ${s}`); load(); } catch (e) { toast.error(e.message); } };
  const del = async (c) => { if (await confirm({ title: 'Delete comment?', message: 'The comment and its replies will be removed.' })) { await admin.del(`/comments/${c.id}`).catch((e) => toast.error(e.message)); load(); } };
  const sendReply = async (c) => {
    try { await admin.post(`/comments/${c.id}/reply`, { content: reply[c.id] }); toast.success('Reply posted and comment approved'); setReply((r) => ({ ...r, [c.id]: undefined })); load(); }
    catch (e) { toast.error(e.message); }
  };
  const counts = data?.counts || {};
  return (
    <>
      <PageHead title="Comments" subtitle="Comments appear on articles only after approval." />
      <div className="tabs-x">{[['pending', 'Pending'], ['approved', 'Approved'], ['spam', 'Spam'], ['', 'All']].map(([k, l]) => (
        <button key={k} type="button" className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}{k && counts[k] ? <span className="badge-x tone-slate ms-2">{counts[k]}</span> : null}</button>
      ))}</div>
      {!data ? <Spinner /> : !data.data.length ? <Card><Empty icon="bi-chat-square-heart" title={status === 'pending' ? 'All caught up!' : 'No comments'} text={status === 'pending' ? 'There are no comments waiting for review.' : ''} /></Card> : (
        <div className="d-flex flex-column gap-2">{data.data.map((c) => (
          <div key={c.id} className="card-x p-3">
            <div className="d-flex gap-3">
              <Avatar name={c.name} />
              <div className="flex-grow-1 min-w-0">
                <div className="d-flex flex-wrap align-items-center gap-2"><strong>{c.name}</strong>{c.email && <span className="small text-muted">{c.email}</span>}<StatusBadge status={c.status} /><span className="small text-muted ms-auto">{timeAgo(c.created_at)}</span></div>
                <div className="small text-muted mb-2">on <a href={`${SITE_ORIGIN}/blog/${c.post_slug}#comments`} target="_blank" rel="noreferrer">{c.post_title}</a>{c.parent_name && <> · reply to {c.parent_name}</>}</div>
                <p className="mb-2" style={{ whiteSpace: 'pre-line' }}>{c.content}</p>
                {can('comments.edit') && reply[c.id] !== undefined && (
                  <div className="d-flex gap-2 mb-2"><textarea className="form-control form-control-sm" rows={2} placeholder="Reply as Lifeline Hospital…" value={reply[c.id]} onChange={(e) => setReply((r) => ({ ...r, [c.id]: e.target.value }))} />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => sendReply(c)} disabled={!reply[c.id]?.trim()}><i className="bi bi-send" /></button></div>
                )}
                <div className="d-flex flex-wrap gap-1">
                  {can('comments.edit') && c.status !== 'approved' && <button type="button" className="btn btn-soft btn-sm" onClick={() => act(c, 'approved')}><i className="bi bi-check2" />Approve</button>}
                  {can('comments.edit') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReply((r) => ({ ...r, [c.id]: r[c.id] === undefined ? '' : undefined }))}><i className="bi bi-reply" />Reply</button>}
                  {can('comments.edit') && c.status !== 'spam' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(c, 'spam')}><i className="bi bi-slash-circle" />Spam</button>}
                  {can('comments.edit') && c.status === 'approved' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(c, 'pending')}><i className="bi bi-eye-slash" />Unapprove</button>}
                  {can('comments.delete') && <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => del(c)}><i className="bi bi-trash" />Delete</button>}
                </div>
              </div>
            </div>
          </div>
        ))}</div>
      )}
    </>
  );
}
