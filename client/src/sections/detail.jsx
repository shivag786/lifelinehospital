import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Section, Icon, LikeButton, ShareBar, DoctorCard, ServiceCompactCard, BlogCard, Breadcrumbs, toast, store } from '../components/common.jsx';
import { useSite, waUrl, telHref, formatDate } from '../site.jsx';
import { api } from '../api.js';
import { t } from '../i18n.js';
import { PageHeader } from './marketing.jsx';

// ---------------- Service detail ----------------
export function ServiceDetail({ s, ctx }) {
  const site = useSite();
  const sv = ctx.service;
  if (!sv) return null;
  const c = site.settings.contact || {};
  const acc = `sfaq-${sv.id}`;
  return (
    <>
      <PageHeader s={{ title: sv.name, subtitle: sv.short_desc, image: sv.header_image || sv.image || '/assets/images/hospital-building.jpg' }}
        crumbs={[{ label: t('Home'), to: '/' }, { label: t('Services'), to: '/services' }, { label: sv.name }]} />
      <section className="section"><div className="container"><div className="row g-5">
        <div className={s.show_sidebar === false ? 'col-lg-10 mx-auto' : 'col-lg-8'}>
          <div className="service-intro">
            <div className="icon-wrap"><Icon icon={sv.icon} alt={sv.name} /></div>
            <div className="post-actions flex-grow-1"><LikeButton type="service" slug={sv.slug} base={sv.likes} /><ShareBar title={sv.name} /></div>
          </div>
          {sv.image && <img src={sv.image} className="post-cover mb-4" alt={`${sv.name} at Lifeline Hospital`} />}
          {sv.about && <><h2 className="h3">{sv.about_title || t('About {name}', { name: sv.name })}</h2><p className="text-muted-ll lead-sm">{sv.about}</p></>}
          {(sv.indications?.length > 0 || sv.steps?.length > 0) && (
            <div className="row g-4 my-2">
              {sv.indications?.length > 0 && <div className="col-md-6"><div className="info-card"><h3 className="h5"><i className="bi bi-clipboard2-pulse" />{sv.indications_title || t('When is it recommended?')}</h3>
                <ul className="check-list">{sv.indications.map((x, i) => <li key={i}>{x}</li>)}</ul></div></div>}
              {sv.steps?.length > 0 && <div className="col-md-6"><div className="info-card"><h3 className="h5"><i className="bi bi-signpost-split" />{sv.steps_title || t('What to expect')}</h3>
                <ol className="steps">{sv.steps.map((x, i) => <li key={i}><span className="num">{i + 1}</span><div>{x}</div></li>)}</ol></div></div>}
            </div>
          )}
          {s.show_why !== false && sv.why?.length > 0 && <>
            <h2 className="h4 mt-5 mb-3">{t('Why choose Lifeline for {name}?', { name: sv.name })}</h2>
            <div className="row g-3">{sv.why.map((w, i) => (
              <div key={i} className="col-sm-6"><div className="why-mini"><i className={`bi ${w.icon}`} /><div><strong>{w.title}</strong><span>{w.text}</span></div></div></div>
            ))}</div>
          </>}
          {s.show_faqs !== false && sv.faqs?.length > 0 && <>
            <h2 className="h4 mt-5 mb-3">{t('Frequently asked questions')}</h2>
            <div className="accordion" id={acc}>{sv.faqs.map((f, i) => (
              <div key={i} className="accordion-item">
                <h3 className="accordion-header"><button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target={`#${acc}-${i}`} aria-expanded="false">{f.q}</button></h3>
                <div id={`${acc}-${i}`} className="accordion-collapse collapse" data-bs-parent={`#${acc}`}><div className="accordion-body text-muted-ll">{f.a}</div></div>
              </div>
            ))}</div>
          </>}
          {s.show_doctors !== false && sv.doctors?.length > 0 && <>
            <h2 className="h4 mt-5 mb-3">{t('Our specialists')}</h2>
            <div className="row g-3">{sv.doctors.map((d) => <div key={d.id} className="col-sm-6 col-md-4"><DoctorCard d={d} /></div>)}</div>
          </>}
          <div className="post-actions post-actions-end mt-5">
            <div><strong>{t('Know someone who needs this?')}</strong><div className="small text-muted-ll">{t('Share this page with family and friends.')}</div></div>
            <div className="d-flex flex-wrap align-items-center gap-3"><LikeButton type="service" slug={sv.slug} base={sv.likes} /><ShareBar title={sv.name} label={false} /></div>
          </div>
        </div>
        {s.show_sidebar !== false && (
          <aside className="col-lg-4"><div className="sidebar-sticky">
            <div className="side-card side-wa">
              <h3>{t('Enquire about {name}', { name: sv.name })}</h3>
              <p>{t('Get details, cost estimate and available slots on WhatsApp.')}</p>
              <a className="btn btn-light w-100 mb-2" target="_blank" rel="noopener" href={waUrl(site, t('Hello Lifeline Hospital, I would like to enquire about *{name}*. Please share the details.', { name: sv.name }))}><i className="bi bi-whatsapp" />{t('Enquire on WhatsApp')}</a>
              <a className="btn btn-outline-light w-100" target="_blank" rel="noopener" href={waUrl(site, t('Hello Lifeline Hospital, I would like to book an appointment for *{name}*.', { name: sv.name }))}><i className="bi bi-calendar-check" />{t('Book appointment')}</a>
            </div>
            <div className="side-card">
              <h3>{t('Prefer to call?')}</h3>
              <a className="side-phone" href={telHref(c.phone)}><i className="bi bi-telephone" />{c.phone}</a>
              <a className="side-phone text-accent" href={telHref(c.emergency)}><i className="bi bi-heart-pulse" />{t('Emergency')}: {c.emergency}</a>
            </div>
            <div className="side-card"><h3>{t('All services')}</h3><ul className="service-list">
              {(sv.all_services || []).map((x) => <li key={x.slug}><Link to={`/services/${x.slug}`} className={x.slug === sv.slug ? 'active' : ''}>{x.name}<i className="bi bi-chevron-right" /></Link></li>)}
            </ul></div>
          </div></aside>
        )}
      </div></div></section>
    </>
  );
}

export function RelatedServices({ s, data }) {
  if (!data?.items?.length) return null;
  return (
    <Section s={s}>
      <h2 className="section-title mb-4">{s.title || t('Related services')}</h2>
      <div className="row g-4">{data.items.map((it) => <div key={it.id} className="col-sm-6 col-lg-4"><ServiceCompactCard s={it} /></div>)}</div>
    </Section>
  );
}

// ---------------- Blog post ----------------
function useToc(html) {
  const ref = useRef(null);
  const [toc, setToc] = useState([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = [...el.querySelectorAll('h2')].map((h, i) => {
      if (!h.id) h.id = `section-${i + 1}`;
      return { id: h.id, text: h.textContent };
    });
    setToc(items);
  }, [html]);
  return [ref, toc];
}

function Comments({ slug, comments }) {
  const saved = store.get('commenter', null);
  const [form, setForm] = useState({ name: saved?.name || '', email: saved?.email || '', content: '' });
  const [remember, setRemember] = useState(!!saved);
  const [replyTo, setReplyTo] = useState(null);
  const [validated, setValidated] = useState(false);
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const roots = comments.filter((c) => !c.parent_id);
  const replies = (id) => comments.filter((c) => c.parent_id === id);

  async function submit(e) {
    e.preventDefault();
    if (!formRef.current.checkValidity()) { setValidated(true); return; }
    setBusy(true);
    try {
      const r = await api(`/blog/${slug}/comments`, { method: 'POST', body: { ...form, parent_id: replyTo?.id } });
      store.set('commenter', remember ? { name: form.name, email: form.email } : null);
      toast(t(r.message));
      setForm((f) => ({ ...f, content: '' }));
      setReplyTo(null); setValidated(false);
    } catch (err) {
      toast(t(err.message));
    } finally { setBusy(false); }
  }

  const initials = (n) => n.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const Item = ({ c, reply }) => (
    <div className={`comment ${reply ? 'reply' : ''}`}>
      <div className="av">{initials(c.name)}</div>
      <div className="bubble">
        <div className="head"><strong>{c.name}</strong><small>{formatDate(c.created_at)}</small></div>
        <p>{c.content}</p>
        {!reply && <div className="c-actions">
          <button type="button" onClick={() => { setReplyTo(c); formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}><i className="bi bi-reply" /> {t('Reply')}</button>
        </div>}
      </div>
    </div>
  );

  return (
    <section className="comments" id="comments">
      <h2 className="h4 mb-4">{t('Comments')} ({comments.length})</h2>
      <div className="comment-list">{roots.map((c) => [<Item key={c.id} c={c} />, ...replies(c.id).map((r) => <Item key={r.id} c={r} reply />)])}</div>
      {!comments.length && <p className="comment-empty text-muted-ll"><i className="bi bi-chat-square-heart me-1" />{t('No comments yet. Be the first to share your thoughts.')}</p>}
      <div className="comment-form-card">
        <h3 className="h5 mb-1">{replyTo ? t('Reply to {name}', { name: replyTo.name }) : t('Leave a comment')}</h3>
        <p className="small text-muted-ll mb-3">{t('Your email address will not be published. Comments are reviewed before they appear publicly.')}</p>
        {replyTo && <div className="reply-to"><span>{t('Replying to')} <strong>{replyTo.name}</strong></span><button type="button" className="btn btn-link btn-sm p-0" onClick={() => setReplyTo(null)}>{t('Cancel')}</button></div>}
        <form ref={formRef} noValidate className={validated ? 'was-validated' : ''} onSubmit={submit}>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label" htmlFor="cName">{t('Name')} *</label>
              <input className="form-control" id="cName" required maxLength={60} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <div className="invalid-feedback">{t('Please enter your name.')}</div></div>
            <div className="col-md-6"><label className="form-label" htmlFor="cEmail">{t('Email')}</label>
              <input className="form-control" id="cEmail" type="email" maxLength={120} autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <div className="invalid-feedback">{t('Please enter a valid email')}</div></div>
            <div className="col-12"><label className="form-label" htmlFor="cText">{t('Comment')} *</label>
              <textarea className="form-control" id="cText" rows={4} required maxLength={1000} placeholder={t('Share your thoughts or question')} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
              <div className="invalid-feedback">{t('Please write a comment.')}</div></div>
            <div className="col-12 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div className="form-check"><input className="form-check-input" type="checkbox" id="cSave" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <label className="form-check-label small" htmlFor="cSave">{t('Save my name and email for next time')}</label></div>
              <button className="btn btn-primary" type="submit" disabled={busy}><i className="bi bi-send" />{t('Post comment')}</button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

export function PostDetail({ s, ctx }) {
  const site = useSite();
  const { post, comments = [], recent = [], categories = [] } = ctx;
  const [bodyRef, toc] = useToc(post?.content);
  const lang = post?.language === 'Hindi' ? 'hi' : undefined;
  const consult = useMemo(() => post && waUrl(site, t('Hello Lifeline Hospital, I read your article "{title}" and would like to consult a doctor.', { title: post.title })), [post, site]);
  if (!post) return null;
  return (
    <>
      <section className="post-hero"><div className="container">
        <Breadcrumbs items={[{ label: t('Home'), to: '/' }, { label: t('Blog'), to: '/blog' }, { label: post.category || post.title }]} />
        {post.category && <span className="cat-pill">{post.category}</span>}
        <h1 lang={lang}>{post.title}</h1>
        <div className="post-meta">
          <span className="author"><img src={site.settings.site?.favicon} alt="" />{post.author}</span>
          <span><i className="bi bi-calendar3" />{formatDate(post.published_at)}</span>
          <span><i className="bi bi-clock" />{t('{n} min read', { n: post.read_time })}</span>
          <span><i className="bi bi-translate" />{t(post.language)}</span>
          {s.show_comments !== false && <a href="#comments" className="comment-link"><i className="bi bi-chat-left-text" />{comments.length} {t('comments')}</a>}
        </div>
      </div></section>
      <section className="pb-5"><div className="container">
        {post.cover_image && <div className="post-cover img-fit" style={{ backgroundImage: `url(${post.cover_image})` }}><img src={post.cover_image} alt={post.title} /></div>}
        <div className="row g-5 mt-0">
          <div className={s.show_sidebar === false ? 'col-lg-9 mx-auto' : 'col-lg-8'}>
            <div className="post-actions mb-4"><LikeButton type="post" slug={post.slug} base={post.likes} /><ShareBar title={post.title} /></div>
            <article ref={bodyRef} className="post-body" lang={lang} dangerouslySetInnerHTML={{ __html: post.content || '' }} />
            {post.tags?.length > 0 && <div className="post-tags"><i className="bi bi-tags" />{post.tags.map((t) => <Link key={t} to="/blog">{t}</Link>)}</div>}
            <div className="post-actions post-actions-end">
              <div><strong>{t('Found this helpful?')}</strong><div className="small text-muted-ll">{t('Like it and share it with your family.')}</div></div>
              <div className="d-flex flex-wrap align-items-center gap-3"><LikeButton type="post" slug={post.slug} base={post.likes} /><ShareBar title={post.title} label={false} /></div>
            </div>
            {s.show_author !== false && (
              <div className="author-box">
                <img src={site.settings.site?.favicon} alt="" />
                <div><h3 className="h6 mb-1">{post.author}</h3>
                  <p className="mb-2 small text-muted-ll">{t("Health information from {name}, Jhansi. This article is for general awareness and does not replace a doctor's advice.", { name: site.settings.site?.name })}</p>
                  <a className="btn btn-wa btn-sm" href={consult} target="_blank" rel="noopener"><i className="bi bi-whatsapp" />{t('Consult a doctor')}</a></div>
              </div>
            )}
            {s.show_comments !== false && <Comments slug={post.slug} comments={comments} />}
          </div>
          {s.show_sidebar !== false && (
            <aside className="col-lg-4"><div className="sidebar-sticky">
              {s.show_toc !== false && toc.length > 1 && (
                <div className="side-card"><h3>{t('In this article')}</h3><ol className="toc">{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol></div>
              )}
              <div className="side-card side-wa">
                <h3>{t('Need medical advice?')}</h3><p>{t('Talk to our specialists. Book an appointment on WhatsApp in a minute.')}</p>
                <a className="btn btn-light w-100" target="_blank" rel="noopener" href={waUrl(site, site.settings.booking?.greeting || 'Hello Lifeline Hospital, I would like to book an appointment.')}><i className="bi bi-whatsapp" />{t('Book on WhatsApp')}</a>
              </div>
              {recent.length > 0 && <div className="side-card"><h3>{t('Recent articles')}</h3><ul className="recent-list">{recent.map((r) => (
                <li key={r.slug}><Link to={`/blog/${r.slug}`} className="recent-post">
                  <span className="img-fit" style={{ backgroundImage: `url(${r.cover_image})` }}><img src={r.cover_image} alt="" loading="lazy" /></span>
                  <span><strong>{r.title}</strong><small>{formatDate(r.published_at)}</small></span>
                </Link></li>))}</ul></div>}
              {categories.length > 0 && <div className="side-card"><h3>{t('Categories')}</h3><ul className="cat-list">{categories.map((c) => (
                <li key={c.name}><Link to={`/blog#${encodeURIComponent(c.name)}`}>{c.name}<span>{c.count}</span></Link></li>))}</ul></div>}
            </div></aside>
          )}
        </div>
      </div></section>
    </>
  );
}

export function RelatedPosts({ s, data }) {
  if (!data?.posts?.length) return null;
  return (
    <Section s={s}>
      <div className="d-flex justify-content-between align-items-end mb-4">
        <h2 className="section-title mb-0">{s.title || t('You may also like')}</h2>
        <Link to="/blog" className="fw-semibold text-decoration-none">{t('All articles')} <i className="bi bi-arrow-right" /></Link>
      </div>
      <div className="row g-4">{data.posts.map((p) => <div key={p.id} className="col-md-6 col-lg-4"><BlogCard p={p} /></div>)}</div>
    </Section>
  );
}
