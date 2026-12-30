import { useEffect, useRef, useState } from 'react';
import { Section, SectionHead } from '../components/common.jsx';
import { useSite } from '../site.jsx';
import { t } from '../i18n.js';

/** "@handle" from a profile URL such as https://www.instagram.com/lifeline_hospital_/ */
const handleFrom = (url) => {
  try { return new URL(url).pathname.split('/').filter(Boolean)[0] || ''; } catch { return ''; }
};
const compact = (n) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K` : String(n));

/** Width of an element, updated on resize (debounced so the Facebook iframe isn't reloaded on every pixel). */
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let t;
    const ro = new ResizeObserver(([e]) => { clearTimeout(t); t = setTimeout(() => setW(Math.round(e.contentRect.width)), 150); });
    ro.observe(el);
    setW(Math.round(el.getBoundingClientRect().width));
    return () => { ro.disconnect(); clearTimeout(t); };
  }, []);
  return [ref, w];
}

/** Official Facebook Page Plugin (no token needed). Facebook only allows 180–500 px wide, so it's centred in wider cards. */
function FacebookFeed({ url, height, name }) {
  const [ref, w] = useWidth();
  const width = Math.max(180, Math.min(500, w));
  const src = `https://www.facebook.com/plugins/page.php?${new URLSearchParams({
    href: url, tabs: 'timeline', width: String(width), height: String(height),
    small_header: 'false', adapt_container_width: 'true', hide_cover: 'false', show_facepile: 'true'
  })}`;
  return (
    <div className="social-card">
      <div className="social-card-head">
        <span className="social-ic fb"><i className="bi bi-facebook" /></span>
        <div className="me-auto"><strong>Facebook</strong><div className="small text-muted-ll">{t('Latest updates from {name}', { name })}</div></div>
        <a className="btn btn-sm btn-outline-primary" href={url} target="_blank" rel="noopener">{t('Follow')}</a>
      </div>
      <div ref={ref} className="fb-frame" style={{ minHeight: height }}>
        {w > 0 && (
          <iframe key={width} src={src} width={width} height={height} title={`${name} on Facebook`} loading="lazy"
            style={{ border: 0, overflow: 'hidden' }} scrolling="no" allow="encrypted-media; clipboard-write; web-share" />
        )}
      </div>
    </div>
  );
}

function InstagramFeed({ url, feed, columns }) {
  const handle = feed?.profile?.username || handleFrom(url);
  const posts = feed?.posts || [];
  const p = feed?.profile;
  return (
    <div className="social-card">
      <div className="social-card-head">
        {p?.picture ? <img className="social-avatar" src={p.picture} alt="" loading="lazy" /> : <span className="social-ic ig"><i className="bi bi-instagram" /></span>}
        <div className="me-auto">
          <strong>{handle ? `@${handle}` : 'Instagram'}</strong>
          {p && (p.posts != null || p.followers != null) && (
            <div className="small text-muted-ll">
              {p.posts != null && <>{compact(p.posts)} {t('posts')}</>}{p.posts != null && p.followers != null && ' · '}{p.followers != null && <>{compact(p.followers)} {t('followers')}</>}
            </div>
          )}
          {!p && <div className="small text-muted-ll">{t('Photos & reels from our hospital')}</div>}
        </div>
        <a className="btn btn-sm btn-ig" href={url} target="_blank" rel="noopener"><i className="bi bi-instagram" />{t('Follow')}</a>
      </div>
      {posts.length ? (
        <div className={`ig-grid cols-${columns}`}>
          {posts.map((m) => (
            <a key={m.id} className="ig-tile" href={m.permalink} target="_blank" rel="noopener"
              aria-label={m.caption ? `Instagram post: ${m.caption.slice(0, 80)}` : 'Open post on Instagram'}>
              <img src={m.image} alt={m.caption ? m.caption.slice(0, 120) : 'Instagram post'} loading="lazy" referrerPolicy="no-referrer" />
              {m.type === 'VIDEO' && <i className="bi bi-play-fill ig-badge" aria-hidden="true" />}
              {m.type === 'CAROUSEL_ALBUM' && <i className="bi bi-collection-fill ig-badge" aria-hidden="true" />}
              {m.caption && <span className="ig-cap" aria-hidden="true"><span>{m.caption}</span></span>}
            </a>
          ))}
        </div>
      ) : (
        <a className="ig-empty" href={url} target="_blank" rel="noopener">
          <i className="bi bi-instagram" />
          <strong>{t('See our latest posts on Instagram')}</strong>
          <span className="small text-muted-ll">{t('Health tips, hospital news and patient stories')}</span>
        </a>
      )}
    </div>
  );
}

export function SocialFeed({ s, data }) {
  const site = useSite();
  const social = site.settings.social || {};
  const name = site.settings.site?.short_name || site.settings.site?.name || 'us';
  const fb = s.show_facebook !== false && social.facebook;
  const ig = s.show_instagram !== false && social.instagram;
  if (!fb && !ig) return null;
  const height = Math.min(Math.max(Number(s.facebook_height) || 600, 300), 1200);
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      <div className="row g-4 justify-content-center align-items-stretch">
        {fb && <div className={ig ? 'col-lg-5' : 'col-lg-6'}><FacebookFeed url={social.facebook} height={height} name={name} /></div>}
        {ig && <div className={fb ? 'col-lg-7' : 'col-lg-8'}><InstagramFeed url={social.instagram} feed={data?.instagram} columns={Number(s.instagram_columns) || 3} /></div>}
      </div>
    </Section>
  );
}
