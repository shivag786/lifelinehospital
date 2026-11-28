/*
 * One-off import of the blog from the old WordPress site (lifelinesuperspecialityhospital.com).
 *
 *   node db/import-wp-blog.js [posts.json]
 *
 * Reads every published post through the WordPress REST API (or a saved copy of
 * /wp-json/wp/v2/posts?per_page=100&_embed=1), keeps the article text exactly as written (headings, lists, tables,
 * FAQs, callout boxes) but removes the Elementor page-builder wrappers and inline styles, downloads the featured
 * images to assets/images/blog/ (afterwards converted to ~1200px JPEGs to keep pages fast), and writes the posts into db/seed-data.json.
 * Load them into the database with `npm run db:blogs`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import { LIVE_META } from './seo-live.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SEED = path.join(__dirname, 'seed-data.json');
const IMG_DIR = path.join(ROOT, 'assets', 'images', 'blog');
const WP = 'https://lifelinesuperspecialityhospital.com';

// Old WordPress slug -> new slug (new slugs are shorter; the old URLs 301-redirect, see server/src/seo.js).
const SLUGS = {
  'how-poor-sleep-affects-your-heart-brain-and-immune-system': 'poor-sleep-heart-brain-immune-system',
  'मानसिक-स्वास्थ्य-का-महत्': 'mental-health-stress-management',
  'fatty-liver-diabetes-heart-disease-hindi': 'fatty-liver-diabetes-heart-disease',
  'लिवर-को-स्वस्थ-कैसे-रखें-म': 'healthy-liver-tips',
  'ayushman-card-at-lifeline-hospital-jhansi-cashless-healthcare-for-families': 'ayushman-card-lifeline-hospital-jhansi',
  'living-with-heart-disease-a-guide-to-a-healthier-heart': 'living-with-heart-disease',
  'best-neurologist-in-jhansi-lifeline-hospital-expert-brain-and-nerve-care-neurology-treatment-in-jhansi': 'best-neurologist-in-jhansi'
};
const CATEGORY = {
  'poor-sleep-heart-brain-immune-system': 'Heart Health', 'living-with-heart-disease': 'Heart Health',
  'mental-health-stress-management': 'Mental Health', 'fatty-liver-diabetes-heart-disease': 'Liver Health',
  'healthy-liver-tips': 'Liver Health', 'ayushman-card-lifeline-hospital-jhansi': 'Ayushman & Insurance',
  'best-neurologist-in-jhansi': 'Neurology'
};
// Old internal links -> new routes
const LINKS = [
  [/^https?:\/\/(www\.)?lifelinesuperspecialityhospital\.com\/?$/i, '/'],
  [/^https?:\/\/(www\.)?lifelinesuperspecialityhospital\.com\/(contact|appointment)\/?$/i, '/contact'],
  [/^https?:\/\/(www\.)?lifelinesuperspecialityhospital\.com\/about-us\/?$/i, '/about'],
  [/^https?:\/\/(www\.)?lifelinesuperspecialityhospital\.com\/our-doctor\/?$/i, '/doctors'],
  [/^https?:\/\/(www\.)?lifelinesuperspecialityhospital\.com\/(services|department)\/?$/i, (m) => (m[2] === 'services' ? '/services' : '/departments')]
];

const decodeSlug = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const text = (html) => cheerio.load(html).text().replace(/\s+/g, ' ').trim();
const entities = (s) => cheerio.load(`<p>${s}</p>`)('p').text();

function cleanContent(html, title) {
  const $ = cheerio.load(html, null, false);
  $('style, script, noscript, svg, form, iframe, .ez-toc-container, #ez-toc-container').remove();
  // A visible "Table of Contents" block from the old editor; the new article page builds its own.
  $('h1, h2, h3, h4, h5, h6, p, strong').each((_, el) => {
    const t = $(el).text().trim().toLowerCase();
    if (t === 'table of contents' || t === 'विषय सूची') {
      const list = $(el).nextAll('ul, ol').first();
      if (list.length && $(el).next().is(list)) list.remove();
      $(el).remove();
    }
  });
  // The article title is printed by the page itself; repeating it inside the body would make a second H1.
  $('h1').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (!t || norm(t) === norm(title)) $(el).remove(); else el.tagName = 'h2';
  });
  $('h1,h2,h3,h4,h5,h6,p,li').each((_, el) => { if (!$(el).text().trim() && !$(el).find('img').length) $(el).remove(); });
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href');
    for (const [re, to] of LINKS) {
      const m = href.match(re);
      if (m) { $(el).attr('href', typeof to === 'function' ? to(m) : to); return; }
    }
  });

  const clean = sanitizeHtml($.html(), {
    allowedTags: ['h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 'a', 'blockquote',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'img', 'figure', 'figcaption', 'section', 'div', 'span', 'sup', 'sub'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'], '*': ['class'] },
    // Keep only the callout box classes the articles were written with (styled in assets/css/style.css).
    allowedClasses: { '*': ['intro-box', 'highlight', 'warning', 'faq', 'cta', 'tip', 'note', 'info-box', 'box', 'summary'] },
    transformTags: { b: 'strong', i: 'em' },
    exclusiveFilter: (f) => f.tag === 'span' && !f.text.trim()
  });
  // Unwrap the remaining layout-only <div>/<section>/<span> (no class left) and collapse whitespace.
  const $c = cheerio.load(clean, null, false);
  let changed = true;
  while (changed) {
    changed = false;
    $c('div:not([class]), section:not([class]), span:not([class])').each((_, el) => { $c(el).replaceWith($c(el).contents()); changed = true; });
  }
  $c('a:not([href])').each((_, el) => { $c(el).replaceWith($c(el).contents()); });
  // Keep the article's heading hierarchy but start it at <h2> (several posts used <h5> for their sections),
  // so headings get proper sizes and the article page's table of contents picks them up.
  // The section level is the first heading level used more than once (a single intro heading above it stays h2).
  const base = [2, 3, 4, 5, 6].find((n) => $c(`h${n}`).length > 1);
  if (base > 2) {
    const shift = base - 2;
    $c('h3, h4, h5, h6').each((_, el) => { el.tagName = `h${Math.max(2, Number(el.tagName[1]) - shift)}`; });
  }
  $c('a[href^="http"]').each((_, el) => {
    if (!/lifelinesuperspecialityhospital\.com/.test($c(el).attr('href'))) $c(el).attr({ target: '_blank', rel: 'noopener' });
  });
  return $c.html().replace(/\n\s*\n+/g, '\n').replace(/>\s+</g, '>\n<').trim();
}
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

async function download(url, slug) {
  if (!url) return null;
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const ext = (path.extname(new URL(url).pathname) || '.jpg').toLowerCase();
  const file = `${slug}${ext}`;
  const dest = path.join(IMG_DIR, file);
  if (!fs.existsSync(dest)) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (blog import)' } });
    if (!res.ok) { console.warn(`  image failed (${res.status}): ${url}`); return null; }
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  }
  return `/assets/images/blog/${file}`;
}

// Copy-paste mistakes on the old site: the heart-disease article carried the neurology article's tags and description.
const FIXES = {
  'living-with-heart-disease': {
    tags: ['Heart Health', 'Heart disease', 'Cardiologist in Jhansi', 'Heart recovery', 'Lifeline Hospital Jhansi'],
    meta_description: 'A practical guide to living with heart disease: medicines, heart-healthy diet, exercise, stress control and warning signs, from the cardiology team at Lifeline Hospital, Jhansi.'
  }
};

const DATE_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const input = process.argv[2];
const posts = input
  ? JSON.parse(fs.readFileSync(input, 'utf8'))
  : await (await fetch(`${WP}/wp-json/wp/v2/posts?per_page=100&_embed=1`, { headers: { 'User-Agent': 'Mozilla/5.0 (blog import)' } })).json();

const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'));
const old = Object.fromEntries(seed.posts.map((p) => [p.slug, p]));
const out = [];
for (const p of posts.filter((x) => x.status === 'publish')) {
  const wpSlug = decodeSlug(p.slug);
  const slug = SLUGS[wpSlug] || wpSlug;
  const title = entities(p.title.rendered).replace(/\s+/g, ' ').trim();
  const content = cleanContent(p.content.rendered, title);
  const words = text(content).split(' ').length;
  const isHindi = (text(content).match(/[ऀ-ॿ]/g) || []).length > text(content).length * 0.15;
  const yoast = p.yoast_head_json || {};
  const terms = (p._embedded?.['wp:term'] || []).flat().filter((t) => t.taxonomy === 'post_tag').map((t) => entities(t.name));
  const media = p._embedded?.['wp:featuredmedia']?.[0];
  const cover = (await download(media?.source_url, slug)) || old[slug]?.cover_image || null;
  const description = entities(yoast.description || yoast.og_description || '');
  const firstPara = text(cheerio.load(content)('p').first().html() || '');
  const prev = old[slug] || {};
  out.push({
    slug,
    title,
    category: CATEGORY[slug] || prev.category || 'Health Tips',
    excerpt: (description || firstPara).slice(0, 300),
    cover_image: cover,
    cover_alt: media?.alt_text || title,
    published: DATE_FMT.format(new Date(p.date)),
    published_at: p.date.replace('T', ' '),
    updated_at: p.modified.replace('T', ' '),
    read_time: Math.max(2, Math.round(words / 200)),
    language: isHindi ? 'Hindi' : 'English',
    content,
    tags: FIXES[slug]?.tags || (terms.length ? terms : prev.tags || []),
    meta_title: (yoast.title || title).replace(/\s+-\s+Lifeline Hospital$/, ''),
    // The live pages serve a custom description (seo-live.js); the REST API only returns Yoast's auto one.
    meta_description: LIVE_META.posts[slug]?.meta_description || FIXES[slug]?.meta_description || prev.meta_description || description,
    wp_url: decodeSlug(p.link)
  });
  console.log(`✓ ${slug}  (${words} words, ${isHindi ? 'Hindi' : 'English'}, ${terms.length} tags${cover ? ', image' : ''})`);
}
out.sort((a, b) => b.published_at.localeCompare(a.published_at));
seed.posts = out;
fs.writeFileSync(SEED, JSON.stringify(seed, null, 2) + '\n');
console.log(`\n${out.length} posts written to db/seed-data.json. Run "npm run db:blogs" to load them into the database.`);
