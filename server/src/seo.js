/*
 * Server-side SEO for the public React site.
 *
 *  - 301 redirects from every URL of the old WordPress site (lifelinesuperspecialityhospital.com) so rankings,
 *    backlinks and bookmarks carry over to the new routes.
 *  - Trailing-slash URLs (/about/) are redirected to the canonical form (/about).
 *  - /robots.txt and /sitemap.xml (old Yoast sitemap URLs redirect to it).
 *  - Each HTML response gets its title, description, canonical, Open Graph / Twitter tags, JSON-LD schema,
 *    Google Search Console verification tags and Google Tag Manager / Google tag written into the <head>
 *    before it leaves the server, so crawlers and link previews see them without running JavaScript.
 */
import fs from 'node:fs';
import { query, one, parseJson } from './db.js';
import { config } from './config.js';

export { SEO_DEFAULTS } from './seo-defaults.js';
import { SEO_DEFAULTS } from './seo-defaults.js';

// ---------- Old WordPress URLs -> new routes ----------
const SERVICE_SLUGS = ['ultrasound', 'holter-monitoring', 'pacemaker', 'x-ray', 'open-heart-bypass-surgery', 'pulmonary-function-test',
  'endoscopy', 'psychology', 'mri', 'treadmill-test', 'ambulance', '24-hour-pathology', '24-hour-pharmacy', '2d-echo-color-doppler',
  'colonoscopy', 'ct-scan', 'dialysis', 'angiography', 'dietitian', 'angioplasty'];
const DEPARTMENT_SLUGS = ['cardiology', 'best-cardiologist-cardiac-surgery-jhansi', 'heart-attack-treatment-in-jhansi', 'child-disease',
  'gastroenterology', 'urologyy', 'orthopedic', 'neurology', 'general-surgery', 'neurosurgery', 'general-medicine', 'physiotherapy',
  'nephrology', 'e-n-t', 'laparoscopic-surgery', 'laparoscopic-surgery-in-jhansi', 'endoscopic-surgery', 'gall-bladder-stone-surgery'];

const WP_REDIRECTS = {
  'about-us': '/about',
  'our-doctor': '/doctors',
  'department': '/departments',
  'appointment': '/contact',
  'insurance': '/',
  'gallery': '/about', 'images': '/about', 'videos': '/about', 'news-media': '/blog', 'fyi': '/',
  'anesthesia': '/services/anaesthesia',
  'psychiatry': '/services/psychology',
  'expert-bypass-surgery-in-jhansi': '/services/open-heart-bypass-surgery',
  // Blog posts
  'living-with-heart-disease-a-guide-to-a-healthier-heart': '/blog/living-with-heart-disease',
  'ayushman-card-at-lifeline-hospital-jhansi-cashless-healthcare-for-families': '/blog/ayushman-card-lifeline-hospital-jhansi',
  'लिवर-को-स्वस्थ-कैसे-रखें-म': '/blog/healthy-liver-tips',
  'fatty-liver-diabetes-heart-disease-hindi': '/blog/fatty-liver-diabetes-heart-disease',
  'मानसिक-स्वास्थ्य-का-महत्': '/blog/mental-health-stress-management',
  'how-poor-sleep-affects-your-heart-brain-and-immune-system': '/blog/poor-sleep-heart-brain-immune-system',
  'best-neurologist-in-jhansi-lifeline-hospital-expert-brain-and-nerve-care-neurology-treatment-in-jhansi': '/blog/best-neurologist-in-jhansi',
  // Yoast sitemaps (Search Console has sitemap_index.xml registered)
  'sitemap_index.xml': '/sitemap.xml', 'post-sitemap.xml': '/sitemap.xml', 'page-sitemap.xml': '/sitemap.xml',
  'category-sitemap.xml': '/sitemap.xml', 'post_tag-sitemap.xml': '/sitemap.xml', 'author-sitemap.xml': '/sitemap.xml',
  'elementskit_content-sitemap.xml': '/sitemap.xml',
  'feed': '/blog', 'comments/feed': '/blog'
};
for (const s of SERVICE_SLUGS) WP_REDIRECTS[s] ||= `/services/${s}`;
for (const s of DEPARTMENT_SLUGS) WP_REDIRECTS[s] ||= '/departments';

function wpTarget(key) {
  if (WP_REDIRECTS[key]) return WP_REDIRECTS[key];
  if (/^dr-[a-z0-9-]+$/.test(key)) return '/doctors'; // old doctor profile pages
  if (/^(category|tag|author)\//.test(key) || /^page\/\d+$/.test(key)) return '/blog';
  if (/^(blog|category\/[^/]+)\/page\/\d+$/.test(key)) return '/blog';
  return null;
}

const SKIP = /^\/(api|admin|assets|uploads)(\/|$)/;

export function seoRedirects(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (SKIP.test(req.path)) return next();
  let decoded;
  try { decoded = decodeURIComponent(req.path); } catch { return next(); }
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  // WordPress ?p=123 / ?page_id=123 links have no equivalent; send them home.
  if (decoded === '/' && /[?&](p|page_id)=\d+/.test(qs)) return res.redirect(301, '/');

  const key = decoded.replace(/^\/+|\/+$/g, '').toLowerCase();
  const target = key && wpTarget(key);
  if (target && target !== decoded) return res.redirect(301, target + (target.startsWith('/sitemap') ? '' : qs));
  if (decoded.length > 1 && decoded.endsWith('/')) return res.redirect(301, req.path.replace(/\/+$/, '') + qs);
  next();
}

// ---------- Helpers ----------
export const siteUrl = () => (process.env.SITE_URL || 'https://lifelinesuperspecialityhospital.com').replace(/\/+$/, '');
const abs = (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${siteUrl()}${u.startsWith('/') ? '' : '/'}${u}`);
// Search engines are allowed on the real domain (SITE_URL, with or without www) whatever NODE_ENV is; copies on other
// addresses stay hidden. SEO_ALLOW_INDEX=true / false in the environment overrides this.
const bareHost = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
function indexable(req) {
  if (process.env.SEO_ALLOW_INDEX) return process.env.SEO_ALLOW_INDEX === 'true';
  return config.isProd || bareHost(req.hostname) === bareHost(new URL(siteUrl()).hostname);
}
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s, max = 300) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const isoDate = (d) => { const t = d ? new Date(d) : null; return t && !isNaN(t) ? t.toISOString() : undefined; };
const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

async function loadSettings() {
  const rows = await query("SELECT `key`, `value` FROM settings WHERE `key` IN ('seo','site','contact','social')");
  // Empty strings are kept on purpose: clearing a field in the admin (e.g. gtm_id) switches that feature off.
  const s = Object.fromEntries(rows.map((r) => [r.key, parseJson(r.value, {})]));
  s.seo = { ...SEO_DEFAULTS, ...Object.fromEntries(Object.entries(s.seo || {}).filter(([, v]) => v !== undefined && v !== null)) };
  return s;
}

// Accepts "ca-pub-…" or "pub-…" (as AdSense shows it in different places); returns "ca-pub-…" or ''.
function adsenseClient(seo) {
  const m = String(seo.adsense_client || '').trim().match(/^(?:ca-)?pub-(\d{10,20})$/);
  return m ? `ca-pub-${m[1]}` : '';
}

function fullTitle(seo, title) {
  if (!title) return seo.default_title;
  return title.includes('|') || title.includes('Lifeline') ? title : `${title}${seo.title_suffix || ''}`;
}

/** Works out the page's meta from the URL. Returns { status, title, description, image, type, schema[] }. */
async function resolvePage(pathname, s) {
  const seo = s.seo;
  let m;
  if (pathname === '/' || pathname === '') {
    const p = await one("SELECT * FROM pages WHERE slug = 'home' AND is_published = 1");
    return { title: p?.meta_title || seo.default_title, description: p?.meta_description, crumbs: [] };
  }
  if ((m = pathname.match(/^\/services\/([^/]+)$/))) {
    const sv = await one('SELECT * FROM services WHERE slug = ? AND is_active = 1', [m[1]]);
    if (!sv) return null;
    return {
      title: sv.meta_title || `${sv.name} in Jhansi`, description: sv.meta_description || sv.short_desc, image: sv.image,
      modified: sv.updated_at, crumbs: [['Services', '/services'], [sv.name, pathname]],
      extra: [{ '@type': 'MedicalProcedure', name: sv.name, description: plain(sv.meta_description || sv.short_desc),
        url: abs(pathname), image: sv.image ? abs(sv.image) : undefined }]
    };
  }
  if ((m = pathname.match(/^\/blog\/([^/]+)$/))) {
    const p = await one(`SELECT p.*, u.name AS author FROM blog_posts p LEFT JOIN users u ON u.id = p.created_by
      WHERE p.slug = ? AND p.status = 'published' AND p.is_active = 1`, [m[1]]);
    if (!p) return null;
    return {
      title: p.meta_title || p.title, description: p.meta_description || p.excerpt, image: p.cover_image, type: 'article',
      published: p.published_at, modified: p.updated_at, lang: p.language,
      crumbs: [['Blog', '/blog'], [p.title, pathname]],
      extra: [{
        '@type': 'BlogPosting', headline: plain(p.title, 110), description: plain(p.meta_description || p.excerpt),
        image: p.cover_image ? abs(p.cover_image) : undefined, datePublished: isoDate(p.published_at), dateModified: isoDate(p.updated_at),
        mainEntityOfPage: abs(pathname), author: { '@id': `${siteUrl()}/#organization` }, publisher: { '@id': `${siteUrl()}/#organization` }
      }]
    };
  }
  if ((m = pathname.match(/^\/([^/]+)$/))) {
    const p = await one("SELECT * FROM pages WHERE slug = ? AND is_published = 1 AND kind = 'page'", [m[1]]);
    if (!p || p.slug === 'home') return null;
    return { title: p.meta_title || p.title, description: p.meta_description, modified: p.updated_at, crumbs: [[p.title, pathname]] };
  }
  return null;
}

function organization(s) {
  const c = s.contact || {}, social = s.social || {};
  const phones = [c.phone, c.emergency].filter(Boolean);
  return {
    '@type': ['Hospital', 'MedicalOrganization'],
    '@id': `${siteUrl()}/#organization`,
    name: 'Lifeline Super-speciality Hospital and Heart Center',
    alternateName: ['Lifeline Super-speciality Hospital Jhansi', 'Lifeline Hospital Jhansi'],
    url: `${siteUrl()}/`,
    // Google shows logos in a square, so the standard wide logo is replaced by its square version here.
    logo: abs(!s.site?.logo || s.site.logo === '/assets/images/logo.png' ? '/assets/images/logo-square.png' : s.site.logo),
    image: abs(s.seo.og_image || '/assets/images/hospital-building.jpg'),
    telephone: phones[0] || '+91 7309055947',
    email: c.email || 'lifeline_hospitaljhs@rediffmail.com',
    foundingDate: '2001',
    address: {
      '@type': 'PostalAddress', streetAddress: 'Kanpur Road, Near Bundelkhand University', addressLocality: 'Jhansi',
      addressRegion: 'Uttar Pradesh', postalCode: '284128', addressCountry: 'IN'
    },
    openingHoursSpecification: { '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' },
    medicalSpecialty: ['Cardiovascular', 'Surgical', 'Emergency', 'Gastroenterologic', 'Neurologic', 'Pediatric', 'Renal', 'Urologic'],
    sameAs: Object.values(social).filter((v) => typeof v === 'string' && /^https?:\/\//.test(v))
  };
}

function headTags(page, s, pathname, allowIndex) {
  const seo = s.seo;
  const title = fullTitle(seo, page.title);
  const description = plain(page.description || seo.default_description, 300);
  const url = abs(pathname === '/' ? '/' : pathname);
  const image = abs(page.image || seo.og_image);
  const noindex = page.status === 404 || !allowIndex;

  const graph = [
    organization(s),
    { '@type': 'WebSite', '@id': `${siteUrl()}/#website`, url: `${siteUrl()}/`, name: 'Lifeline Super-speciality Hospital and Heart Center',
      alternateName: 'Lifeline Super-speciality Hospital Jhansi', publisher: { '@id': `${siteUrl()}/#organization` }, inLanguage: 'en-IN' }
  ];
  if (page.status !== 404) {
    graph.push({ '@type': 'WebPage', '@id': `${url}#webpage`, url, name: title, description,
      isPartOf: { '@id': `${siteUrl()}/#website` }, about: { '@id': `${siteUrl()}/#organization` },
      primaryImageOfPage: image ? { '@type': 'ImageObject', url: image } : undefined,
      datePublished: isoDate(page.published), dateModified: isoDate(page.modified), inLanguage: page.lang === 'hi' ? 'hi-IN' : 'en-IN' });
    if (page.crumbs?.length) {
      graph.push({ '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ...page.crumbs].map(([name, p], i) => ({
        '@type': 'ListItem', position: i + 1, name: plain(name, 110), item: abs(p) })) });
    }
    graph.push(...(page.extra || []));
  }

  const verification = String(seo.google_verification || '').split(/[\s,]+/).filter(Boolean);
  const gtm = /^GTM-[A-Z0-9]+$/.test(seo.gtm_id || '') ? seo.gtm_id : '';
  const ga = /^(G|GT|AW)-[A-Z0-9]+$/.test(seo.ga_id || '') ? seo.ga_id : '';
  const adsense = adsenseClient(seo);

  const icon = s.site?.favicon || '/assets/images/icon-192.png';
  const tags = [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    `<link rel="icon" href="${esc(icon)}"${icon === '/assets/images/icon-192.png' ? ' type="image/png" sizes="192x192"' : ''}>`,
    '<link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">',
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}">`,
    page.status !== 404 ? `<link rel="canonical" href="${esc(url)}">` : '',
    `<meta property="og:locale" content="en_IN">`,
    `<meta property="og:type" content="${page.type || 'website'}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:site_name" content="Lifeline Hospital">`,
    image ? `<meta property="og:image" content="${esc(image)}">` : '',
    s.social?.facebook ? `<meta property="article:publisher" content="${esc(s.social.facebook)}">` : '',
    page.published ? `<meta property="article:published_time" content="${isoDate(page.published)}">` : '',
    page.modified ? `<meta property="article:modified_time" content="${isoDate(page.modified)}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    image ? `<meta name="twitter:image" content="${esc(image)}">` : '',
    ...verification.map((v) => `<meta name="google-site-verification" content="${esc(v)}">`),
    `<script type="application/ld+json">${jsonLd({ '@context': 'https://schema.org', '@graph': graph })}</script>`
  ];
  if (gtm) {
    tags.push(`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');</script>`);
  }
  if (ga) {
    tags.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');</script>`);
  }
  // AdSense Auto ads: Google places the ads; which ad types appear is chosen in the AdSense dashboard. Not on 404 pages.
  if (adsense && page.status !== 404) {
    tags.push(`<meta name="google-adsense-account" content="${adsense}">`,
      `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense}" crossorigin="anonymous"></script>`);
  }
  const bodyTags = gtm
    ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtm}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`
    : '';
  return { head: tags.filter(Boolean).join('\n  '), body: bodyTags };
}

// ---------- HTML rendering ----------
// index.html is cached, but re-read when a new build replaces it (its file time changes).
let template = null, templateTime = 0;
export async function renderSpa(req, res, indexFile) {
  const mtime = fs.statSync(indexFile).mtimeMs;
  if (!template || mtime !== templateTime) { template = fs.readFileSync(indexFile, 'utf8'); templateTime = mtime; }
  let pathname;
  try { pathname = decodeURIComponent(req.path); } catch { pathname = req.path; }
  let html = template;
  let status = 200;
  try {
    const s = await loadSettings();
    let page = await resolvePage(pathname, s);
    if (!page) { status = 404; page = { status: 404, title: 'Page not found' }; }
    const { head, body } = headTags(page, s, pathname, indexable(req));
    html = html.replace(/<title>[\s\S]*?<\/title>/i, '').replace(/<meta\s+name="description"[^>]*>/i, '').replace(/<link\s+rel="icon"[^>]*>\s*/i, '')
      .replace('</head>', `  ${head}\n</head>`).replace(/<body([^>]*)>/i, `<body$1>\n  ${body}`);
  } catch (err) {
    console.error('[seo] Could not build page meta:', err.message); // still serve the app
  }
  res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
}

// ---------- robots.txt & sitemap.xml ----------
export async function robots(req, res) {
  const allow = indexable(req);
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(allow
    ? `User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${siteUrl()}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n');
}

// ads.txt lists who may sell ads on this site. Built from the AdSense ID; 404 when AdSense is off.
export async function adsTxt(_req, res) {
  let client = '';
  try { client = adsenseClient((await loadSettings()).seo); } catch (err) { console.error('[seo] ads.txt:', err.message); }
  if (!client) return res.status(404).type('text/plain').send('Not found\n');
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600')
    .send(`google.com, ${client.slice(3)}, DIRECT, f08c47fec0942fa0\n`);
}

export async function sitemap(_req, res) {
  const [pages, services, posts] = await Promise.all([
    query("SELECT slug, updated_at FROM pages WHERE is_published = 1 AND kind = 'page' ORDER BY position, id"),
    query('SELECT slug, updated_at FROM services WHERE is_active = 1 ORDER BY position, id'),
    query("SELECT slug, updated_at, published_at FROM blog_posts WHERE status = 'published' AND is_active = 1 ORDER BY published_at DESC")
  ]);
  const urls = [
    ...pages.map((p) => ({ loc: p.slug === 'home' ? '/' : `/${p.slug}`, lastmod: p.updated_at, priority: p.slug === 'home' ? '1.0' : '0.8' })),
    ...services.map((s) => ({ loc: `/services/${s.slug}`, lastmod: s.updated_at, priority: '0.8' })),
    ...posts.map((p) => ({ loc: `/blog/${p.slug}`, lastmod: p.updated_at || p.published_at, priority: '0.6' }))
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) =>
    `  <url><loc>${esc(abs(u.loc))}</loc>${isoDate(u.lastmod) ? `<lastmod>${isoDate(u.lastmod)}</lastmod>` : ''}<priority>${u.priority}</priority></url>`
  ).join('\n')}\n</urlset>\n`;
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
}
