import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSite, resolveLink, waUrl, formatDate } from '../site.jsx';
import { api } from '../api.js';
import { t } from '../i18n.js';

const store = {
  get(k, d) { try { const v = localStorage.getItem(`ll-${k}`); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`ll-${k}`, JSON.stringify(v)); } catch { /* storage unavailable */ } }
};
export { store };

/** A button/link that understands "whatsapp:", "tel:", internal and external URLs. */
export function SmartLink({ url, className = '', children, icon, showIcon = true, ...rest }) {
  const site = useSite();
  const l = resolveLink(site, url);
  const autoIcon = icon ?? (l.kind === 'wa' ? 'bi-whatsapp' : l.kind === 'tel' ? 'bi-telephone' : null);
  const content = <>{showIcon && autoIcon && <i className={`bi ${autoIcon}`} />}{children}</>;
  if (l.kind === 'internal') return <Link to={l.href} className={className} {...rest}>{content}</Link>;
  return <a href={l.href} className={className} {...(l.external ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>{content}</a>;
}

/** Icons are stored either as an image path or a Bootstrap icon class ("bi-heart"). */
export function Icon({ icon, alt = '' }) {
  if (!icon) return <i className="bi bi-plus-square" aria-hidden="true" />;
  if (icon.startsWith('bi-')) return <i className={`bi ${icon}`} aria-hidden="true" />;
  return <img src={icon} alt={alt} loading="lazy" />;
}

export function SectionHead({ s, center, extra }) {
  if (!s.eyebrow && !s.title && !s.lead) return null;
  const split = !center && s.header_style !== 'center';
  const body = (
    <>
      {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
      {s.title && <h2 className={`section-title ${split ? 'mb-2' : ''}`}>{s.title}</h2>}
      {s.lead && <p className={`section-lead ${split ? 'mb-0' : 'mx-auto'}`}>{s.lead}</p>}
    </>
  );
  if (!split) return <div className="text-center mb-5">{body}</div>;
  return (
    <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-5">
      <div>{body}</div>
      {extra}
    </div>
  );
}

export const fillCount = (label, count) => String(label || '').replace('{count}', count ?? '');

export function Section({ s, className = 'section', children }) {
  const bg = s.bg === 'soft' ? ' bg-soft' : '';
  return <section id={s.anchor || undefined} className={className + bg}><div className="container">{children}</div></section>;
}

export function Buttons({ s, primaryClass = 'btn btn-wa', secondaryClass = 'btn btn-outline-primary', size = '' }) {
  if (!s.primary_label && !s.secondary_label) return null;
  return (
    <div className="d-flex flex-wrap gap-2">
      {s.primary_label && <SmartLink url={s.primary_url} className={`${primaryClass} ${size}`}>{s.primary_label}</SmartLink>}
      {s.secondary_label && <SmartLink url={s.secondary_url} className={`${secondaryClass} ${size}`}>{s.secondary_label}</SmartLink>}
    </div>
  );
}

const initials = (name) => {
  const w = String(name || '').replace(/^dr\.?\s*/i, '').trim().split(/\s+/);
  return ((w[0]?.[0] || '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
};

export function DoctorCard({ d }) {
  const site = useSite();
  // Transparent cut-outs (PNG/WebP) stand in front of the blue panel; ordinary JPG photos fill it.
  const cutout = /\.(png|webp)$/i.test(d.photo || '');
  return (
    <div className="doc-card">
      <div className={`photo ${cutout ? 'cutout' : ''}`}>{d.photo ? <img src={d.photo} alt={`${d.name}, ${d.specialization}`} loading="lazy" /> : <div className="avatar" aria-hidden="true">{initials(d.name_en || d.name)}</div>}</div>
      <div className="body">
        <h3>{d.name}</h3>
        <div className="spec">{d.specialization}</div>
        <div className="qual">{d.qualification}</div>
        <a className="btn btn-wa btn-sm" target="_blank" rel="noopener"
          href={waUrl(site, t('Hello Lifeline Hospital, I would like to book an appointment with *{name}* ({spec}).', { name: d.name, spec: d.specialization }))}>
          <i className="bi bi-whatsapp" />{t('Book on WhatsApp')}
        </a>
      </div>
    </div>
  );
}

const enquiry = (name) => t('Hello Lifeline Hospital, I would like to enquire about *{name}*. Please share the details.', { name });

export function DepartmentCard({ d }) {
  const site = useSite();
  return (
    <div className="ll-card">
      <div className="icon-wrap"><Icon icon={d.icon} alt={d.name} /></div>
      <h3>{d.name}</h3>
      <p>{d.description}</p>
      <div className="card-actions">
        <a className="btn btn-wa btn-sm" href={waUrl(site, enquiry(d.name))} target="_blank" rel="noopener"><i className="bi bi-whatsapp" />{t('Enquire')}</a>
        <Link className="btn btn-outline-primary btn-sm" to={`/contact?dept=${encodeURIComponent(d.name_en || d.name)}#appointment`}>{t('Book visit')}</Link>
      </div>
    </div>
  );
}

export function ServiceFeatureCard({ s }) {
  const site = useSite();
  const url = `/services/${s.slug}`;
  return (
    <div className="feature-card">
      <Link className="thumb d-block" to={url}>
        {s.image ? <img src={s.image} alt={`${s.name} at Lifeline Hospital`} loading="lazy" /> : <div className="thumb-fallback"><Icon icon={s.icon} /></div>}
        <span className="tag">{s.category}</span>
      </Link>
      <div className="body">
        <h3><Link className="text-reset text-decoration-none" to={url}>{s.name}</Link></h3>
        <p>{s.short_desc}</p>
        <div className="card-actions">
          <a className="btn btn-wa btn-sm" href={waUrl(site, enquiry(s.name))} target="_blank" rel="noopener"><i className="bi bi-whatsapp" />{t('Enquire')}</a>
          <Link className="btn btn-outline-primary btn-sm" to={url}>{t('View details')}</Link>
        </div>
      </div>
    </div>
  );
}

export function ServiceCompactCard({ s }) {
  const site = useSite();
  const url = `/services/${s.slug}`;
  return (
    <div className="ll-card">
      <div className="d-flex gap-3 align-items-start">
        <div className="icon-wrap flex-shrink-0"><Icon icon={s.icon} alt={s.name} /></div>
        <div><h3><Link className="text-reset text-decoration-none" to={url}>{s.name}</Link></h3><p className="mb-2">{s.short_desc}</p></div>
      </div>
      <div className="card-actions">
        <a className="btn btn-wa btn-sm" href={waUrl(site, enquiry(s.name))} target="_blank" rel="noopener"><i className="bi bi-whatsapp" />{t('Enquire')}</a>
        <Link className="btn btn-outline-primary btn-sm" to={url}>{t('View details')}</Link>
      </div>
    </div>
  );
}

export function BlogCard({ p }) {
  const url = `/blog/${p.slug}`;
  return (
    <article className="blog-card">
      <Link className="thumb img-fit" to={url} style={{ backgroundImage: `url(${p.cover_image})` }}><img src={p.cover_image} alt="" loading="lazy" /></Link>
      <div className="body">
        {p.category && <span className="cat-tag">{p.category}</span>}
        <div className="meta">
          <span><i className="bi bi-calendar3" />{formatDate(p.published_at)}</span>
          <span><i className="bi bi-clock" />{t('{n} min read', { n: p.read_time })}</span>
          <span><i className="bi bi-translate" />{t(p.language)}</span>
        </div>
        <h3><Link to={url}>{p.title}</Link></h3>
        <p>{p.excerpt}</p>
        <div className="foot">
          <Link className="read-more" to={url}>{t('Read article')} <i className="bi bi-arrow-right" /></Link>
          <LikeButton type="post" slug={p.slug} base={p.likes} small />
        </div>
      </div>
    </article>
  );
}

/** Like button: remembers the visitor's like locally and keeps a shared counter on the server. */
export function LikeButton({ type, slug, base = 0, small }) {
  const key = `like-${type}-${slug}`;
  const [liked, setLiked] = useState(() => !!store.get(key, false));
  const [count, setCount] = useState(Number(base) || 0);
  useEffect(() => { setCount(Number(base) || 0); }, [base]);
  async function toggle() {
    const now = !liked;
    setLiked(now); store.set(key, now);
    setCount((c) => Math.max(0, c + (now ? 1 : -1)));
    if (now) toast(t('Thanks! Glad you found this helpful.'));
    try { const r = await api('/like', { method: 'POST', body: { type, slug, liked: now } }); setCount(r.likes); } catch { /* keep optimistic count */ }
  }
  return (
    <button type="button" className={`like-btn ${small ? 'like-sm' : ''} ${liked ? 'liked' : ''}`} aria-pressed={liked} onClick={toggle}>
      <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'}`} /><span className="like-label">{t(liked ? 'Liked' : 'Like')}</span>
      <span className="like-count">{count > 0 ? count : ''}</span>
    </button>
  );
}

const SHARES = [
  ['whatsapp', 'WhatsApp', 'bi-whatsapp', (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`],
  ['facebook', 'Facebook', 'bi-facebook', (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`],
  ['x', 'X', 'bi-twitter-x', (u, t) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`],
  ['linkedin', 'LinkedIn', 'bi-linkedin', (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`],
  ['telegram', 'Telegram', 'bi-telegram', (u, t) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`]
];

export function ShareBar({ title, label = true }) {
  const url = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast(t('Link copied to clipboard')); } catch { toast(t('Could not copy the link')); }
  };
  return (
    <div className="share-bar">
      {label && <span className="share-label">{t('Share:')}</span>}
      {SHARES.map(([k, name, icon, fn]) => (
        <a key={k} className={`share-btn share-${k}`} href={fn(url, title)} target="_blank" rel="noopener" aria-label={`Share on ${name}`} title={name}><i className={`bi ${icon}`} /></a>
      ))}
      <button type="button" className="share-btn share-copy" onClick={copy} aria-label="Copy link" title="Copy link"><i className="bi bi-link-45deg" /></button>
      {typeof navigator !== 'undefined' && navigator.share && (
        <button type="button" className="share-btn share-native" onClick={() => navigator.share({ title, url }).catch(() => {})} aria-label="More sharing options"><i className="bi bi-share" /></button>
      )}
    </div>
  );
}

let toastEl;
export function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'll-toast';
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

/** Initialise a Bootstrap carousel after React renders it (data-bs-ride only works on page load). */
export function useBootstrapCarousel(interval, deps = []) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.bootstrap) return undefined;
    const c = window.bootstrap.Carousel.getOrCreateInstance(el, { interval: Number(interval) || 6500, ride: 'carousel' });
    c.cycle();
    return () => c.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

export function Counter({ value, animate }) {
  const target = parseInt(String(value).replace(/\D/g, ''), 10) || 0;
  const [n, setN] = useState(animate ? 0 : null);
  const ref = useRef(null);
  useEffect(() => {
    if (!animate || !ref.current) return undefined;
    let raf;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const step = (ts) => {
        const p = Math.min((ts - start) / 1600, 1);
        setN(Math.floor(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [animate, target]);
  return <span ref={ref}>{animate ? n.toLocaleString('en-IN') : value}</span>;
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="breadcrumb"><ol className="breadcrumb">
      {items.map((it, i) => (i === items.length - 1
        ? <li key={i} className="breadcrumb-item active" aria-current="page">{it.label}</li>
        : <li key={i} className="breadcrumb-item"><Link to={it.to}>{it.label}</Link></li>))}
    </ol></nav>
  );
}
