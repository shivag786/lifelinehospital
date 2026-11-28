/*
 * One-off extractor: reads the original static HTML site (project root) and writes
 * db/seed-data.json, so the database is seeded with the real hospital content.
 * Usage: npm run extract
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const load = (f) => cheerio.load(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const txt = ($el) => $el.text().replace(/\s+/g, ' ').trim();
const img = (src) => (src ? '/' + src.replace(/^\//, '') : null);
const slugFromFile = (href, prefix) => href.replace(prefix, '').replace(/\.html$/, '');

// ---- Departments ----
const $d = load('departments.html');
const $home = load('index.html');
const homeDepts = $home('.ll-card h3').map((_, el) => txt($home(el))).get();
const departments = $d('.ll-card').map((i, el) => {
  const $c = $d(el);
  const name = txt($c.find('h3').first());
  return {
    name,
    icon: img($c.find('.icon-wrap img').attr('src')),
    description: txt($c.find('p').first()),
    show_on_home: homeDepts.includes(name)
  };
}).get();

// ---- Services ----
const $s = load('services.html');
const featured = {};
$s('.feature-card').each((_, el) => {
  const $c = $s(el);
  const href = $c.find('a.thumb').attr('href');
  featured[slugFromFile(href, 'service-')] = { tag: txt($c.find('.tag')), image: img($c.find('a.thumb img').attr('src')) };
});
const homeServices = $home('.feature-card a.thumb').map((_, el) => slugFromFile($home(el).attr('href'), 'service-')).get();
const serviceOrder = [];
$s('a[href^="service-"]').each((_, el) => {
  const slug = slugFromFile($s(el).attr('href'), 'service-');
  if (!serviceOrder.includes(slug)) serviceOrder.push(slug);
});

const CATEGORY_BY_SLUG = {
  'open-heart-bypass-surgery': 'Heart Care', angioplasty: 'Heart Care', angiography: 'Heart Care', pacemaker: 'Heart Care',
  '2d-echo-color-doppler': 'Heart Care', 'treadmill-test': 'Heart Care', 'holter-monitoring': 'Heart Care',
  'ct-scan': 'Imaging', mri: 'Imaging', 'x-ray': 'Imaging', ultrasound: 'Imaging',
  endoscopy: 'Procedures', colonoscopy: 'Procedures', dialysis: 'Procedures', 'pulmonary-function-test': 'Diagnostics',
  '24-hour-pathology': 'Diagnostics', '24-hour-pharmacy': 'Support', ambulance: 'Support', anaesthesia: 'Support',
  dietitian: 'Support', psychology: 'Support'
};

const services = serviceOrder.map((slug) => {
  const $p = load(`service-${slug}.html`);
  const cards = $p('.info-card');
  const c1 = cards.eq(0), c2 = cards.eq(1);
  return {
    slug,
    name: txt($p('.page-header h1')),
    category: featured[slug]?.tag || CATEGORY_BY_SLUG[slug] || 'General',
    short_desc: txt($p('.page-header p.lead')),
    icon: img($p('.service-intro .icon-wrap img').attr('src'))
      || ($p('.service-intro .icon-wrap i').attr('class') || '').split(' ').find((k) => k.startsWith('bi-')) || null,
    image: img($p('img.post-cover').attr('src')) || featured[slug]?.image || null,
    header_image: img(($p('.page-header').attr('style') || '').match(/url\('?([^')]+)'?\)/)?.[1]),
    about_title: txt($p('.col-lg-8 > h2').first()),
    about: txt($p('.col-lg-8 > p.lead-sm').first()),
    indications_title: txt(c1.find('h3')),
    indications: c1.find('li').map((_, li) => txt($p(li))).get(),
    steps_title: txt(c2.find('h3')),
    steps: c2.find('li').map((_, li) => txt($p(li).find('div'))).get(),
    why: $p('.why-mini').map((_, w) => ({
      icon: ($p(w).find('i').attr('class') || '').replace('bi ', ''),
      title: txt($p(w).find('strong')),
      text: txt($p(w).find('span'))
    })).get(),
    faqs: $p('#serviceFaq .accordion-item').map((_, a) => ({
      q: txt($p(a).find('.accordion-button')),
      a: txt($p(a).find('.accordion-body'))
    })).get(),
    doctors: $p('.col-lg-8 .doc-col h3').map((_, h) => txt($p(h))).get(),
    is_featured: !!featured[slug],
    show_on_home: homeServices.includes(slug),
    meta_title: txt($p('title')),
    meta_description: $p('meta[name="description"]').attr('content') || ''
  };
});

// ---- Doctors ----
const $doc = load('doctors.html');
const homeDocs = $home('.doc-col h3').map((_, el) => txt($home(el))).get();
const doctors = $doc('#docGrid .doc-col').map((_, el) => {
  const $c = $doc(el);
  const name = txt($c.find('h3'));
  return {
    name,
    specialization: txt($c.find('.spec')),
    qualification: txt($c.find('.qual')),
    photo: img($c.find('.photo img').attr('src')),
    is_featured: homeDocs.includes(name)
  };
}).get();

// ---- Blog ----
const $b = load('blog.html');
const posts = $b('.post-col').map((_, el) => {
  const $c = $b(el);
  const href = $c.find('a[href^="blog-"]').first().attr('href');
  const slug = slugFromFile(href, 'blog-');
  const meta = $c.find('.meta span').map((_, s) => txt($b(s))).get();
  const $p = load(`blog-${slug}.html`);
  const $body = $p('article.post-body');
  return {
    slug,
    title: txt($p('.post-hero h1')),
    category: $c.attr('data-cat'),
    excerpt: txt($c.find('p').first()),
    cover_image: img($c.find('a.thumb img').attr('src')),
    published: txt($p('.post-meta span').eq(1)),
    read_time: parseInt(txt($p('.post-meta span').eq(2)), 10) || 3,
    language: txt($p('.post-meta span').eq(3)) || meta.find((m) => /English|Hindi/.test(m)) || 'English',
    content: ($body.html() || '').trim(),
    tags: $p('.post-tags a').map((_, a) => txt($p(a))).get(),
    meta_title: txt($p('title')),
    meta_description: $p('meta[name="description"]').attr('content') || ''
  };
}).get();
const seenPosts = new Set();
const uniquePosts = posts.filter((p) => !seenPosts.has(p.slug) && seenPosts.add(p.slug));

// ---- Testimonials, gallery ----
const testimonials = $home('.testimonial').map((_, el) => {
  const $t = $home(el);
  return {
    name: txt($t.find('.who strong')),
    role_label: txt($t.find('.who .small')),
    content: txt($t.find('p').first()).replace(/^[“"]|[”"]$/g, ''),
    rating: $t.find('.stars .bi-star-fill').length || 5
  };
}).get();

const $a = load('about.html');
const gallery = $a('.gallery-item').map((_, el) => ({
  image: img($a(el).attr('data-img')),
  caption: $a(el).attr('data-caption')
})).get();

// ---- Shared data.js (FAQs, directory, contacts) ----
const dataJs = fs.readFileSync(path.join(ROOT, 'assets/js/data.js'), 'utf8');
const LL = JSON.parse(dataJs.slice(dataJs.indexOf('{'), dataJs.lastIndexOf('}') + 1));

const $c = load('contact.html');
const directory = $c('.directory li').map((_, el) => ({
  name: txt($c(el).find('span')),
  icon: ($c(el).find('i').attr('class') || '').split(' ').find((k) => k.startsWith('bi-')) || 'bi-telephone',
  phone: txt($c(el).find('a'))
})).get();

const out = { departments, services, doctors, posts: uniquePosts, testimonials, gallery, faqs: LL.faqs, directory, contacts: {
  wa: LL.wa, phone: LL.phone, emergency: LL.emergency, ambulance: LL.ambulance, email: LL.email, address: LL.address
} };
fs.writeFileSync(path.join(__dirname, 'seed-data.json'), JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : 'object'}`).join('\n'));
