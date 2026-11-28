import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query, one, hydrate, parseJson } from '../db.js';
import { resolveSections } from '../sections.js';
import { badRequest, notFound } from '../utils.js';

const router = Router();
const formLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' } });

async function settings() {
  const rows = await query("SELECT `key`, `value` FROM settings WHERE `key` NOT IN ('_migrations', 'instagram')");
  return Object.fromEntries(rows.map((r) => [r.key, parseJson(r.value, {})]));
}

async function pageWithSections(slug, ctx) {
  const page = await one('SELECT * FROM pages WHERE slug = ? AND is_published = 1', [slug]);
  if (!page) return null;
  const sections = hydrate(await query('SELECT * FROM page_sections WHERE page_id = ? AND is_active = 1 ORDER BY position, id', [page.id]), { json: ['settings'] });
  return {
    page: { id: page.id, title: page.title, slug: page.slug, meta_title: page.meta_title, meta_description: page.meta_description },
    sections: await resolveSections(sections, ctx)
  };
}

/** Everything the layout (header, footer, chatbot) needs, loaded once per visit. */
router.get('/site', async (_req, res) => {
  const [s, menus, departments, services, doctors, directory, faqs] = await Promise.all([
    settings(),
    query('SELECT location, label, url, open_new_tab FROM menu_items WHERE is_active = 1 ORDER BY location, position, id'),
    query('SELECT name, slug, description FROM departments WHERE is_active = 1 ORDER BY position, id'),
    query('SELECT name, slug, short_desc, category FROM services WHERE is_active = 1 ORDER BY position, id'),
    query('SELECT name, specialization, qualification FROM doctors WHERE is_active = 1 ORDER BY position, id'),
    query('SELECT name, phone, icon FROM directory_contacts WHERE is_active = 1 ORDER BY position, id'),
    query("SELECT question, answer FROM faqs WHERE is_active = 1 AND faq_group = 'general' ORDER BY position, id")
  ]);
  const grouped = {};
  for (const m of menus) (grouped[m.location] ||= []).push({ ...m, open_new_tab: !!m.open_new_tab });
  res.set('Cache-Control', 'no-cache');
  res.json({ settings: s, menus: grouped, departments, services, doctors, directory, faqs });
});

router.get('/pages/:slug', async (req, res) => {
  const result = await pageWithSections(req.params.slug);
  if (!result) throw notFound('Page not found');
  res.json(result);
});

router.get('/services/:slug', async (req, res) => {
  const service = hydrate(await one('SELECT * FROM services WHERE slug = ? AND is_active = 1', [req.params.slug]),
    { json: ['indications', 'steps', 'why', 'faqs', 'doctor_ids'] });
  if (!service) throw notFound('Service not found');
  const ids = service.doctor_ids || [];
  const doctors = ids.length
    ? await query('SELECT id, name, slug, specialization, qualification, photo FROM doctors WHERE is_active = 1 AND id IN (?)', [ids])
    : [];
  service.doctors = ids.map((id) => doctors.find((d) => d.id === id)).filter(Boolean);
  service.all_services = await query('SELECT name, slug FROM services WHERE is_active = 1 ORDER BY position, id');
  const tpl = await pageWithSections('service-detail', { service });
  res.json({ service, sections: tpl?.sections || [] });
});

router.get('/blog/:slug', async (req, res) => {
  const post = hydrate(await one(
    `SELECT p.*, c.name AS category FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id
      WHERE p.slug = ? AND p.status = 'published' AND p.is_active = 1`, [req.params.slug]), { json: ['tags'] });
  if (!post) throw notFound('Article not found');
  query('UPDATE blog_posts SET views = views + 1 WHERE id = ?', [post.id]).catch(() => {});
  const [comments, recent, categories] = await Promise.all([
    query("SELECT id, parent_id, name, content, created_at FROM blog_comments WHERE post_id = ? AND status = 'approved' ORDER BY created_at", [post.id]),
    query(`SELECT title, slug, cover_image, published_at FROM blog_posts WHERE status = 'published' AND is_active = 1 AND id <> ? ORDER BY published_at DESC LIMIT 4`, [post.id]),
    query(`SELECT c.name, COUNT(p.id) AS count FROM blog_categories c JOIN blog_posts p ON p.category_id = c.id AND p.status = 'published' GROUP BY c.id ORDER BY c.position`)
  ]);
  delete post.created_by;
  const tpl = await pageWithSections('blog-post', { post });
  res.json({ post, comments, recent, categories, sections: tpl?.sections || [] });
});

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

router.post('/appointments', formLimiter, async (req, res) => {
  const name = clean(req.body.name, 120), phone = clean(req.body.phone, 30);
  if (!name) throw badRequest("Please enter the patient's name");
  if (!/^[0-9+\s-]{10,15}$/.test(phone)) throw badRequest('Please enter a valid phone number');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.body.date || '') ? req.body.date : null;
  const r = await query(
    'INSERT INTO appointments (patient_name, phone, email, department, preferred_date, preferred_time, message, source) VALUES (?,?,?,?,?,?,?,?)',
    [name, phone, clean(req.body.email, 160) || null, clean(req.body.department, 160) || null, date,
      clean(req.body.time, 40) || null, clean(req.body.message, 2000) || null, req.body.source === 'chatbot' ? 'chatbot' : 'website']);
  res.status(201).json({ ok: true, id: r.insertId });
});

router.post('/blog/:slug/comments', formLimiter, async (req, res) => {
  const post = await one("SELECT id FROM blog_posts WHERE slug = ? AND status = 'published'", [req.params.slug]);
  if (!post) throw notFound('Article not found');
  const name = clean(req.body.name, 60), content = clean(req.body.content, 1000), email = clean(req.body.email, 120);
  if (!name || !content) throw badRequest('Name and comment are required');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Please enter a valid email');
  const parent = req.body.parent_id ? await one('SELECT id FROM blog_comments WHERE id = ? AND post_id = ?', [req.body.parent_id, post.id]) : null;
  await query('INSERT INTO blog_comments (post_id, parent_id, name, email, content, ip) VALUES (?,?,?,?,?,?)',
    [post.id, parent?.id || null, name, email || null, content, req.ip]);
  res.status(201).json({ ok: true, message: 'Thanks! Your comment will appear after review.' });
});

const likeLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
router.post('/like', likeLimiter, async (req, res) => {
  const table = { post: 'blog_posts', service: 'services' }[req.body.type];
  if (!table) throw badRequest('Invalid type');
  const delta = req.body.liked ? '+ 1' : '- 1';
  await query(`UPDATE ${table} SET likes = GREATEST(CAST(likes AS SIGNED) ${delta}, 0) WHERE slug = ?`, [String(req.body.slug || '')]);
  const row = await one(`SELECT likes FROM ${table} WHERE slug = ?`, [String(req.body.slug || '')]);
  res.json({ likes: row?.likes || 0 });
});

const trackLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
router.post('/track', trackLimiter, async (req, res) => {
  const path = clean(req.body.path, 190).split('?')[0];
  if (path.startsWith('/') && !/bot|crawl|spider/i.test(req.get('user-agent') || '')) {
    await query('INSERT INTO page_views (view_date, path, views) VALUES (CURDATE(), ?, 1) ON DUPLICATE KEY UPDATE views = views + 1', [path]);
  }
  res.status(204).end();
});

export default router;
