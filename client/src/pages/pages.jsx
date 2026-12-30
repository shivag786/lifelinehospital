import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Sections } from '../sections/index.jsx';
import { useSite, pageTitle } from '../site.jsx';
import { t, lang } from '../i18n.js';

function useLoad(path) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    api(path)
      .then((data) => alive && setState({ loading: false, data, error: null }))
      .catch((error) => alive && setState({ loading: false, data: null, error }));
    return () => { alive = false; };
  }, [path]);
  return state;
}

/** Creates or updates one head tag, so tags written by the server are reused instead of duplicated. */
function upsert(selector, create, attr, value) {
  let el = document.head.querySelector(selector);
  if (!value) { el?.remove(); return; }
  if (!el) { el = create(); document.head.appendChild(el); }
  el.setAttribute(attr, value);
}
// The server marks 404 responses noindex; when the app was opened on a 404 URL, real pages must not inherit that.
const serverRobots = document.head.querySelector('meta[name="robots"]')?.content || '';
const INITIAL_ROBOTS = /noindex/.test(serverRobots) && document.head.querySelector('link[rel="canonical"]') === null && import.meta.env.MODE !== 'development'
  ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  : serverRobots;

/**
 * Keeps the head in sync during client-side navigation. The first page load already has the full SEO head
 * (canonical, Open Graph, JSON-LD…) rendered by the server (server/src/seo.js).
 */
function Meta({ title, description, image, noindex }) {
  const site = useSite();
  const seo = site.settings.seo || {};
  const t = pageTitle(site, title);
  const desc = String(description || seo.default_description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  const img = image || seo.og_image || '';
  useEffect(() => {
    const origin = window.location.origin;
    const url = origin + (window.location.pathname.replace(/\/+$/, '') || '/');
    const absImg = img && !/^https?:/.test(img) ? origin + img : img;
    document.title = t;
    const named = (n, v) => upsert(`meta[name="${n}"]`, () => { const m = document.createElement('meta'); m.name = n; return m; }, 'content', v);
    const prop = (p, v) => upsert(`meta[property="${p}"]`, () => { const m = document.createElement('meta'); m.setAttribute('property', p); return m; }, 'content', v);
    named('description', desc);
    named('twitter:title', t); named('twitter:description', desc); named('twitter:image', absImg);
    prop('og:title', t); prop('og:description', desc); prop('og:url', url); prop('og:image', absImg);
    upsert('link[rel="canonical"]', () => { const l = document.createElement('link'); l.rel = 'canonical'; return l; }, 'href', noindex ? '' : url);
    named('robots', noindex ? 'noindex, nofollow' : INITIAL_ROBOTS);
  }, [t, desc, img, noindex]);
  return null;
}

export function Loading() {
  return <div className="page-loading"><div className="spinner-border text-success" role="status"><span className="visually-hidden">Loading…</span></div></div>;
}

export function NotFound() {
  return (
    <section className="section"><div className="container text-center py-5">
      <Meta title="Page not found | Lifeline Hospital" noindex />
      <div className="display-1 fw-bold text-primary-ll">404</div>
      <h1 className="h3 mb-3">{t("We couldn't find that page")}</h1>
      <p className="text-muted-ll mb-4">{t("It may have moved. Try the home page or contact us, we're open 24x7.")}</p>
      <div className="d-flex gap-2 justify-content-center"><Link to="/" className="btn btn-primary">{t('Go home')}</Link><Link to="/contact" className="btn btn-outline-primary">{t('Contact Us')}</Link></div>
    </div></section>
  );
}

function Failed({ error }) {
  if (error?.status === 404) return <NotFound />;
  return (
    <section className="section"><div className="container text-center py-5">
      <h1 className="h4">{t('Something went wrong')}</h1><p className="text-muted-ll">{t(error?.message)}</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>{t('Try again')}</button>
    </div></section>
  );
}

/** Any page built in the admin page builder: /, /about, /contact, or custom /:slug pages. */
export function DynamicPage({ slug: fixed }) {
  const { slug: param } = useParams();
  const slug = fixed || param;
  const { loading, data, error } = useLoad(`/pages/${encodeURIComponent(slug)}`);
  if (loading && !data) return <Loading />;
  if (error) return <Failed error={error} />;
  return (
    <>
      <Meta title={data.page.meta_title || data.page.title} description={data.page.meta_description} />
      <Sections sections={data.sections} page={data.page} />
    </>
  );
}

export function ServicePage() {
  const { slug } = useParams();
  const { loading, data, error } = useLoad(`/services/${encodeURIComponent(slug)}`);
  if (loading && !data) return <Loading />;
  if (error) return <Failed error={error} />;
  const sv = data.service;
  return (
    <>
      <Meta title={lang === 'hi' ? t('{name} in Jhansi', { name: sv.name }) : sv.meta_title || `${sv.name} in Jhansi`} description={sv.meta_description || sv.short_desc} image={sv.image} />
      <Sections sections={data.sections} ctx={{ service: sv }} />
    </>
  );
}

export function BlogPostPage() {
  const { slug } = useParams();
  const { loading, data, error } = useLoad(`/blog/${encodeURIComponent(slug)}`);
  if (loading && !data) return <Loading />;
  if (error) return <Failed error={error} />;
  const p = data.post;
  return (
    <>
      <Meta title={p.meta_title || p.title} description={p.meta_description || p.excerpt} image={p.cover_image} />
      <Sections sections={data.sections} ctx={data} />
    </>
  );
}
