import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Section, SectionHead, SmartLink, fillCount, DoctorCard, DepartmentCard, ServiceFeatureCard, ServiceCompactCard,
  BlogCard, LikeButton, useBootstrapCarousel
} from '../components/common.jsx';
import { formatDate } from '../site.jsx';
import { t } from '../i18n.js';

function HeadButton({ s, count }) {
  if (!s.button_label) return null;
  return <SmartLink url={s.button_url} className="btn btn-outline-primary">{fillCount(s.button_label, count)} <i className="bi bi-arrow-right ms-1 me-0" /></SmartLink>;
}

export function DepartmentsGrid({ s, data }) {
  return (
    <Section s={s}>
      <SectionHead s={s} extra={<HeadButton s={s} />} />
      <div className="row g-4">
        {(data?.items || []).map((d) => <div key={d.id} className="col-sm-6 col-lg-4 col-xl-3"><DepartmentCard d={d} /></div>)}
      </div>
      {s.header_style === 'center' && s.button_label && <div className="text-center mt-5"><SmartLink url={s.button_url} className="btn btn-primary">{s.button_label}</SmartLink></div>}
    </Section>
  );
}

export function ServicesGrid({ s, data }) {
  const items = data?.items || [];
  const feature = s.style !== 'compact';
  const col = feature ? `col-md-6 col-lg-${12 / (Number(s.columns) || 3)}` : 'col-sm-6 col-lg-4';
  const split = s.header_style === 'split';
  return (
    <Section s={s}>
      <SectionHead s={s} extra={split ? <HeadButton s={s} count={data?.total} /> : null} />
      <div className={`row g-4 ${feature ? 'justify-content-center' : ''}`}>
        {items.map((it) => <div key={it.id} className={col}>{feature ? <ServiceFeatureCard s={it} /> : <ServiceCompactCard s={it} />}</div>)}
      </div>
      {!split && s.button_label && (
        <div className="text-center mt-5"><SmartLink url={s.button_url} className="btn btn-primary">{fillCount(s.button_label, data?.total)}</SmartLink></div>
      )}
    </Section>
  );
}

export function DoctorsGrid({ s, data }) {
  const items = data?.items || [];
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState('');
  const specs = useMemo(() => [...new Set(items.map((d) => d.specialization))].sort(), [items]);
  const shown = items.filter((d) => {
    const term = q.trim().toLowerCase().replace(/^(dr|डॉ)\.?\s*/, '');
    return (!term || `${d.name} ${d.name_en || ''}`.toLowerCase().includes(term)) && (!spec || d.specialization === spec);
  });
  const col = Number(s.columns) === 3 ? 'col-sm-6 col-lg-4' : s.show_filters ? 'col-sm-6 col-lg-4 col-xl-3' : 'col-sm-6 col-lg-3';
  return (
    <Section s={s}>
      <SectionHead s={s} extra={<HeadButton s={s} count={data?.total} />} />
      {s.show_filters && (
        <div className="row g-3 mb-4 align-items-center">
          <div className="col-md-6 col-lg-5"><div className="input-group">
            <span className="input-group-text bg-white"><i className="bi bi-search" /></span>
            <input type="search" className="form-control" placeholder={t('Search doctor by name')} aria-label={t('Search doctor by name')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div></div>
          <div className="col-md-6 col-lg-4">
            <select className="form-select" aria-label={t('Filter by speciality')} value={spec} onChange={(e) => setSpec(e.target.value)}>
              <option value="">{t('All specialities')}</option>{specs.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="col-lg-3 text-lg-end small text-muted-ll" aria-live="polite">{t('Showing {n} of {total} doctors', { n: shown.length, total: items.length })}</div>
        </div>
      )}
      <div className="row g-4">{shown.map((d) => <div key={d.id} className={col}><DoctorCard d={d} /></div>)}</div>
      {s.show_filters && !shown.length && (
        <div className="text-center py-5 text-muted-ll"><i className="bi bi-search fs-1 d-block mb-2" />{t('No doctors match your search.')}</div>
      )}
    </Section>
  );
}

export function BlogList({ s, data }) {
  const posts = data?.posts || [];
  const location = useLocation();
  const [cat, setCat] = useState(() => t(decodeURIComponent(location.hash.slice(1) || '')));
  const [q, setQ] = useState('');
  useEffect(() => { if (location.hash) setCat(t(decodeURIComponent(location.hash.slice(1)))); }, [location.hash]);
  const filtering = !!(cat || q.trim());
  const match = (p) => (!cat || p.category === cat) && (!q.trim() || `${p.title} ${p.excerpt} ${p.category}`.toLowerCase().includes(q.trim().toLowerCase()));
  const featured = s.show_featured && !filtering ? posts[0] : null;
  const rest = posts.filter((p) => p !== featured && match(p));
  return (
    <Section s={s}>
      <SectionHead s={s} extra={<HeadButton s={s} />} />
      {s.show_filters && (
        <div className="row g-3 align-items-center mb-4">
          <div className="col-lg-5"><div className="input-group">
            <span className="input-group-text bg-white"><i className="bi bi-search" /></span>
            <input type="search" className="form-control" placeholder={t('Search articles')} aria-label={t('Search articles')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div></div>
          <div className="col-lg-7"><div className="filter-btns post-cats">
            <button type="button" className={`btn btn-outline-primary btn-sm ${!cat ? 'active' : ''}`} onClick={() => setCat('')}>{t('All')}</button>
            {(data?.categories || []).map((c) => (
              <button key={c.name} type="button" className={`btn btn-outline-primary btn-sm ${cat === c.name ? 'active' : ''}`} onClick={() => setCat(c.name)}>{c.name}</button>
            ))}
          </div></div>
        </div>
      )}
      {featured && (
        <div className="mb-5"><article className="blog-featured"><div className="row g-0 align-items-stretch">
          <div className="col-lg-7"><Link className="thumb img-fit" to={`/blog/${featured.slug}`} style={{ backgroundImage: `url(${featured.cover_image})` }}><img src={featured.cover_image} alt="" fetchpriority="high" /></Link></div>
          <div className="col-lg-5"><div className="body">
            <span className="badge-latest">{t('Latest article')}</span>
            <div className="meta"><span><i className="bi bi-bookmark" />{featured.category}</span><span><i className="bi bi-calendar3" />{formatDate(featured.published_at)}</span><span><i className="bi bi-clock" />{t('{n} min read', { n: featured.read_time })}</span></div>
            <h2><Link to={`/blog/${featured.slug}`}>{featured.title}</Link></h2>
            <p>{featured.excerpt}</p>
            <div className="d-flex flex-wrap align-items-center gap-3"><Link className="btn btn-primary" to={`/blog/${featured.slug}`}>{t('Read article')}</Link><LikeButton type="post" slug={featured.slug} base={featured.likes} /></div>
          </div></div>
        </div></article></div>
      )}
      <div className="row g-4">{rest.map((p) => <div key={p.id} className="col-md-6 col-lg-4"><BlogCard p={p} /></div>)}</div>
      {filtering && !rest.length && <div className="text-center py-5 text-muted-ll"><i className="bi bi-journal-x fs-1 d-block mb-2" />{t('No articles found.')}</div>}
    </Section>
  );
}

export function Testimonials({ s, data, section }) {
  const items = data?.items || [];
  const pairs = [];
  for (let i = 0; i < items.length; i += 2) pairs.push(items.slice(i, i + 2));
  const id = `testi-${section.id}`;
  const ref = useBootstrapCarousel(s.interval || 7000, [items.length]);
  if (!items.length) return null;
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      <div id={id} ref={ref} className="carousel slide">
        <div className="carousel-inner">
          {pairs.map((pair, i) => (
            <div key={i} className={`carousel-item ${i === 0 ? 'active' : ''}`}><div className="row g-4">
              {pair.map((t) => (
                <div key={t.id} className="col-md-6"><div className="testimonial">
                  <div className="stars mb-2">{Array.from({ length: t.rating || 5 }, (_, k) => <i key={k} className="bi bi-star-fill" />)}</div>
                  <p>&ldquo;{t.content}&rdquo;</p>
                  <div className="who"><div className="ini">{t.name[0]}</div><div><strong>{t.name}</strong><div className="small text-muted-ll">{t.role_label}</div></div></div>
                </div></div>
              ))}
            </div></div>
          ))}
        </div>
        {pairs.length > 1 && (
          <div className="carousel-indicators">
            {pairs.map((_, i) => <button key={i} type="button" data-bs-target={`#${id}`} data-bs-slide-to={i} className={i === 0 ? 'active' : ''} aria-label={`Slide ${i + 1}`} />)}
          </div>
        )}
      </div>
    </Section>
  );
}

export function Faq({ s, data, section }) {
  const items = data?.items || [];
  const acc = `faq-${section.id}`;
  return (
    <Section s={s}>
      <div className="row g-5">
        <div className="col-lg-5">
          {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
          <h2 className="section-title">{s.title}</h2>
          {s.text && <p className="text-muted-ll">{s.text}</p>}
          {s.button_label && <SmartLink url={s.button_url} className="btn btn-wa">{s.button_label}</SmartLink>}
          {s.image && <img src={s.image} className="img-rounded mt-4 d-none d-lg-block" style={{ aspectRatio: '4/3' }} alt="" loading="lazy" />}
        </div>
        <div className="col-lg-7"><div className="accordion" id={acc}>
          {items.map((f, i) => (
            <div key={f.id} className="accordion-item">
              <h3 className="accordion-header">
                <button className={`accordion-button ${i ? 'collapsed' : ''}`} type="button" data-bs-toggle="collapse" data-bs-target={`#${acc}-${i}`} aria-expanded={!i}>{f.question}</button>
              </h3>
              <div id={`${acc}-${i}`} className={`accordion-collapse collapse ${i ? '' : 'show'}`} data-bs-parent={`#${acc}`}>
                <div className="accordion-body text-muted-ll">{f.answer}</div>
              </div>
            </div>
          ))}
        </div></div>
      </div>
    </Section>
  );
}

export function Gallery({ s, data }) {
  const items = data?.items || [];
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((o) => items[(items.indexOf(o) + 1) % items.length]);
      if (e.key === 'ArrowLeft') setOpen((o) => items[(items.indexOf(o) - 1 + items.length) % items.length]);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    closeRef.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); };
  }, [open, items]);
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      <div className="row g-3">
        {items.map((g) => (
          <div key={g.id} className="col-6 col-md-4 col-lg-3">
            <button type="button" className="gallery-item" onClick={() => setOpen(g)}><img src={g.image} alt={g.caption || ''} loading="lazy" />{g.caption && <span>{g.caption}</span>}</button>
          </div>
        ))}
      </div>
      {open && <>
        <div className="modal fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="modal-dialog modal-dialog-centered modal-xl"><div className="modal-content bg-transparent border-0">
            <button ref={closeRef} type="button" className="btn-close btn-close-white ms-auto mb-2" aria-label="Close" onClick={() => setOpen(null)} />
            <img src={open.image} alt={open.caption || ''} className="img-fluid rounded-3" />
            <p className="text-white text-center mt-2 mb-0">{open.caption}</p>
          </div></div>
        </div>
        <div className="modal-backdrop fade show" />
      </>}
    </Section>
  );
}
