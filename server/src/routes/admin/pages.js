import { Router } from 'express';
import { query, one, hydrate, transaction } from '../../db.js';
import { requirePermission } from '../../middleware/auth.js';
import { badRequest, notFound, slugify, cleanSettings, logActivity, toBool } from '../../utils.js';
import { SECTION_TYPES } from '../../sections.js';

const router = Router();
const RESERVED = ['admin', 'api', 'uploads', 'assets', 'services', 'blog', 'doctors', 'departments', 'contact', 'about'];
const hydrateSection = (s) => hydrate(s, { json: ['settings'], bool: ['is_active'] });

// ---------- Pages ----------
router.get('/', requirePermission('pages.view'), async (_req, res) => {
  const rows = await query(
    `SELECT p.*, COUNT(s.id) AS section_count, SUM(s.is_active) AS visible_count
       FROM pages p LEFT JOIN page_sections s ON s.page_id = p.id
      GROUP BY p.id ORDER BY p.kind = 'template', p.position, p.id`);
  res.json({ data: hydrate(rows, { bool: ['is_system', 'is_published'] }) });
});

router.get('/:id', requirePermission('pages.view'), async (req, res) => {
  const page = hydrate(await one('SELECT * FROM pages WHERE id = ?', [req.params.id]), { bool: ['is_system', 'is_published'] });
  if (!page) throw notFound('Page not found');
  const sections = await query('SELECT * FROM page_sections WHERE page_id = ? ORDER BY position, id', [page.id]);
  res.json({ ...page, sections: sections.map(hydrateSection) });
});

router.post('/', requirePermission('pages.create'), async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) throw badRequest('Page title is required');
  const slug = slugify(req.body.slug || title);
  if (RESERVED.includes(slug)) throw badRequest(`"${slug}" is reserved, please choose another URL`);
  if (await one('SELECT id FROM pages WHERE slug = ?', [slug])) throw badRequest('A page with this URL already exists');
  const [{ maxPos }] = await query('SELECT COALESCE(MAX(position),0) AS maxPos FROM pages');
  const r = await query('INSERT INTO pages (title, slug, meta_title, meta_description, is_published, position) VALUES (?,?,?,?,?,?)',
    [title, slug, req.body.meta_title || title, req.body.meta_description || '', toBool(req.body.is_published ?? true), maxPos + 1]);
  // Every new page starts with a header so it never renders blank.
  await query('INSERT INTO page_sections (page_id, type, label, settings, position) VALUES (?,?,?,?,1)',
    [r.insertId, 'page_header', 'Page header', JSON.stringify({ title, subtitle: '', image: '/assets/images/hospital-building.jpg' })]);
  await logActivity(req, 'create', 'pages', r.insertId, `Created page "${title}"`);
  res.status(201).json(await one('SELECT * FROM pages WHERE id = ?', [r.insertId]));
});

router.put('/reorder', requirePermission('pages.edit'), async (req, res) => {
  const ids = (req.body.ids || []).map(Number);
  await transaction(async (c) => { for (const [i, id] of ids.entries()) await c.query('UPDATE pages SET position = ? WHERE id = ?', [i + 1, id]); });
  res.json({ ok: true });
});

router.put('/:id', requirePermission('pages.edit'), async (req, res) => {
  const page = await one('SELECT * FROM pages WHERE id = ?', [req.params.id]);
  if (!page) throw notFound('Page not found');
  const data = {};
  for (const k of ['title', 'meta_title', 'meta_description']) if (req.body[k] !== undefined) data[k] = String(req.body[k]);
  if (req.body.is_published !== undefined) {
    if (!req.user.is_super_admin && !req.user.permissions.includes('pages.publish')) throw badRequest('Publishing pages needs the "Publish Pages" permission');
    if (page.is_system && !toBool(req.body.is_published) && page.slug === 'home') throw badRequest('The home page cannot be unpublished');
    data.is_published = toBool(req.body.is_published);
  }
  if (req.body.slug !== undefined && !page.is_system) {
    const slug = slugify(req.body.slug);
    if (RESERVED.includes(slug)) throw badRequest(`"${slug}" is reserved`);
    if (await one('SELECT id FROM pages WHERE slug = ? AND id <> ?', [slug, page.id])) throw badRequest('Another page already uses this URL');
    data.slug = slug;
  }
  if (Object.keys(data).length) await query('UPDATE pages SET ? WHERE id = ?', [data, page.id]);
  await logActivity(req, 'update', 'pages', page.id, `Updated page "${data.title || page.title}"`);
  res.json(await one('SELECT * FROM pages WHERE id = ?', [page.id]));
});

router.delete('/:id', requirePermission('pages.delete'), async (req, res) => {
  const page = await one('SELECT * FROM pages WHERE id = ?', [req.params.id]);
  if (!page) throw notFound('Page not found');
  if (page.is_system) throw badRequest('Built-in pages cannot be deleted. You can hide their sections instead.');
  await query('DELETE FROM pages WHERE id = ?', [page.id]);
  await logActivity(req, 'delete', 'pages', page.id, `Deleted page "${page.title}"`);
  res.json({ ok: true });
});

// ---------- Sections ----------
router.post('/:id/sections', requirePermission('pages.edit'), async (req, res) => {
  const page = await one('SELECT id, title FROM pages WHERE id = ?', [req.params.id]);
  if (!page) throw notFound('Page not found');
  const { type, label, settings = {}, insertAt } = req.body;
  if (!SECTION_TYPES.includes(type)) throw badRequest('Unknown section type');
  const sections = await query('SELECT id FROM page_sections WHERE page_id = ? ORDER BY position, id', [page.id]);
  const at = insertAt == null ? sections.length : Math.max(0, Math.min(Number(insertAt), sections.length));
  const id = await transaction(async (c) => {
    const [r] = await c.query('INSERT INTO page_sections (page_id, type, label, settings, position) VALUES (?,?,?,?,?)',
      [page.id, type, label || null, JSON.stringify(cleanSettings(settings)), at + 1]);
    const ordered = sections.map((s) => s.id);
    ordered.splice(at, 0, r.insertId);
    for (const [i, sid] of ordered.entries()) await c.query('UPDATE page_sections SET position = ? WHERE id = ?', [i + 1, sid]);
    return r.insertId;
  });
  await logActivity(req, 'create', 'sections', id, `Added "${label || type}" section to ${page.title}`);
  res.status(201).json(hydrateSection(await one('SELECT * FROM page_sections WHERE id = ?', [id])));
});

// Drag & drop order for a page's sections: { ids: [...] }
router.put('/:id/sections/reorder', requirePermission('pages.edit'), async (req, res) => {
  const ids = (req.body.ids || []).map(Number);
  const owned = await query('SELECT id FROM page_sections WHERE page_id = ?', [req.params.id]);
  const ownedIds = new Set(owned.map((s) => s.id));
  if (ids.length !== ownedIds.size || ids.some((id) => !ownedIds.has(id))) throw badRequest('Section list is out of date, please reload');
  await transaction(async (c) => { for (const [i, id] of ids.entries()) await c.query('UPDATE page_sections SET position = ? WHERE id = ?', [i + 1, id]); });
  await logActivity(req, 'reorder', 'sections', Number(req.params.id), `Rearranged sections on page #${req.params.id}`);
  res.json({ ok: true });
});

router.put('/:id/sections/:sid', requirePermission('pages.edit'), async (req, res) => {
  const sec = await one('SELECT * FROM page_sections WHERE id = ? AND page_id = ?', [req.params.sid, req.params.id]);
  if (!sec) throw notFound('Section not found');
  const data = {};
  if (req.body.label !== undefined) data.label = req.body.label || null;
  if (req.body.settings !== undefined) data.settings = JSON.stringify(cleanSettings(req.body.settings));
  if (req.body.is_active !== undefined) data.is_active = toBool(req.body.is_active);
  if (Object.keys(data).length) await query('UPDATE page_sections SET ? WHERE id = ?', [data, sec.id]);
  await logActivity(req, 'update', 'sections', sec.id, `Updated "${data.label || sec.label || sec.type}" section`);
  res.json(hydrateSection(await one('SELECT * FROM page_sections WHERE id = ?', [sec.id])));
});

router.post('/:id/sections/:sid/duplicate', requirePermission('pages.edit'), async (req, res) => {
  const sec = await one('SELECT * FROM page_sections WHERE id = ? AND page_id = ?', [req.params.sid, req.params.id]);
  if (!sec) throw notFound('Section not found');
  const id = await transaction(async (c) => {
    await c.query('UPDATE page_sections SET position = position + 1 WHERE page_id = ? AND position > ?', [sec.page_id, sec.position]);
    const [r] = await c.query('INSERT INTO page_sections (page_id, type, label, settings, position, is_active) VALUES (?,?,?,?,?,?)',
      [sec.page_id, sec.type, `${sec.label || sec.type} (copy)`, sec.settings, sec.position + 1, sec.is_active]);
    return r.insertId;
  });
  res.status(201).json(hydrateSection(await one('SELECT * FROM page_sections WHERE id = ?', [id])));
});

router.delete('/:id/sections/:sid', requirePermission('pages.edit'), async (req, res) => {
  const sec = await one('SELECT * FROM page_sections WHERE id = ? AND page_id = ?', [req.params.sid, req.params.id]);
  if (!sec) throw notFound('Section not found');
  await query('DELETE FROM page_sections WHERE id = ?', [sec.id]);
  await logActivity(req, 'delete', 'sections', sec.id, `Removed "${sec.label || sec.type}" section`);
  res.json({ ok: true });
});

export default router;
