import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { query, one, hydrate, parseJson } from '../../db.js';
import { requirePermission, can } from '../../middleware/auth.js';
import { config } from '../../config.js';
import { badRequest, notFound, logActivity } from '../../utils.js';
import { instagramSettings, fetchInstagram, clearInstagramCache } from '../../social.js';

const router = Router();

// ---------- Settings ----------
export const SETTING_KEYS = ['site', 'contact', 'social', 'topbar', 'seo', 'booking', 'instagram'];

router.get('/settings', requirePermission('settings.view'), async (_req, res) => {
  const rows = await query('SELECT `key`, `value` FROM settings');
  const out = Object.fromEntries(rows.map((r) => [r.key, parseJson(r.value, {})]));
  // The Instagram token is a secret: the admin only learns whether one is saved, never its value.
  const { access_token, ...ig } = out.instagram || {};
  out.instagram = { ...ig, access_token: '', token_saved: !!access_token };
  res.json(out);
});

router.put('/settings', requirePermission('settings.edit'), async (req, res) => {
  const changed = Object.keys(req.body).filter((k) => SETTING_KEYS.includes(k));
  if (!changed.length) throw badRequest('Nothing to save');
  if (changed.includes('instagram')) {
    const prev = await instagramSettings();
    const { access_token, token_saved, remove_token, ...rest } = req.body.instagram || {};
    const token = String(access_token || '').trim();
    req.body.instagram = remove_token ? { ...rest, access_token: '' }
      : token ? { ...rest, access_token: token, token_saved_at: new Date().toISOString(), token_refreshed_at: '', last_error: '' }
      : { ...prev, ...rest, access_token: prev.access_token || '' };
    clearInstagramCache();
  }
  for (const key of changed) {
    await query('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)',
      [key, JSON.stringify(req.body[key] || {})]);
  }
  await logActivity(req, 'update', 'settings', null, `Updated settings: ${changed.join(', ')}`);
  res.json({ ok: true });
});

/** Checks the saved (or a just-typed) Instagram token without touching the public cache. */
router.post('/settings/instagram-test', requirePermission('settings.view'), async (req, res) => {
  const token = String(req.body?.access_token || '').trim() || (await instagramSettings()).access_token;
  if (!token) throw badRequest('No access token saved yet');
  try {
    const feed = await fetchInstagram(token, 3);
    res.json({ ok: true, username: feed.profile.username, followers: feed.profile.followers, posts: feed.profile.posts });
  } catch (err) {
    throw badRequest(`Instagram says: ${err.message}`);
  }
});

// ---------- Media library ----------
fs.mkdirSync(config.uploadDir, { recursive: true });
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg', 'application/pdf': '.pdf' };
const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ALLOWED[file.mimetype]}`)
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (ALLOWED[file.mimetype] ? cb(null, true) : cb(badRequest('Only JPG, PNG, WEBP, GIF, SVG or PDF files are allowed')))
});

router.get('/media', requirePermission('media.view'), async (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : '%';
  const rows = await query(
    `SELECT m.*, u.name AS uploaded_by_name FROM media m LEFT JOIN users u ON u.id = m.uploaded_by
      WHERE m.original_name LIKE ? ORDER BY m.id DESC LIMIT 500`, [q]);
  res.json({ data: rows });
});

router.post('/media', requirePermission('media.create'), upload.array('files', 20), async (req, res) => {
  if (!req.files?.length) throw badRequest('Please choose a file to upload');
  const saved = [];
  for (const f of req.files) {
    const url = `/uploads/${f.filename}`;
    const r = await query('INSERT INTO media (filename, original_name, url, mime, size, uploaded_by) VALUES (?,?,?,?,?,?)',
      [f.filename, f.originalname, url, f.mimetype, f.size, req.user.id]);
    saved.push({ id: r.insertId, url, original_name: f.originalname, mime: f.mimetype, size: f.size });
  }
  await logActivity(req, 'create', 'media', saved[0].id, `Uploaded ${saved.length} file(s)`);
  res.status(201).json({ data: saved });
});

router.delete('/media/:id', requirePermission('media.delete'), async (req, res) => {
  const m = await one('SELECT * FROM media WHERE id = ?', [req.params.id]);
  if (!m) throw notFound('File not found');
  await query('DELETE FROM media WHERE id = ?', [m.id]);
  // Only uploaded files are removed from disk; the original site images under /assets stay.
  if (m.url.startsWith('/uploads/')) fs.rm(path.join(config.uploadDir, path.basename(m.filename)), { force: true }, () => {});
  await logActivity(req, 'delete', 'media', m.id, `Deleted file ${m.original_name}`);
  res.json({ ok: true });
});

// ---------- Appointments ----------
const APPT_STATUSES = ['new', 'confirmed', 'completed', 'cancelled'];

function apptFilters(q) {
  const where = [], params = [];
  if (q.status) { where.push('a.status = ?'); params.push(q.status); }
  if (q.source) { where.push('a.source = ?'); params.push(q.source); }
  if (q.department) { where.push('a.department = ?'); params.push(q.department); }
  if (q.from) { where.push('DATE(a.created_at) >= ?'); params.push(q.from); }
  if (q.to) { where.push('DATE(a.created_at) <= ?'); params.push(q.to); }
  if (q.q) { where.push('(a.patient_name LIKE ? OR a.phone LIKE ? OR a.message LIKE ?)'); params.push(...Array(3).fill(`%${q.q}%`)); }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}
const APPT_SELECT = `SELECT a.*, d.name AS doctor_name, u.name AS handled_by_name FROM appointments a
  LEFT JOIN doctors d ON d.id = a.doctor_id LEFT JOIN users u ON u.id = a.handled_by`;

router.get('/appointments', requirePermission('appointments.view'), async (req, res) => {
  const { sql, params } = apptFilters(req.query);
  const limit = Math.min(Number(req.query.limit) || 25, 200);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM appointments a ${sql}`, params);
  const rows = await query(`${APPT_SELECT} ${sql} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  const counts = await query('SELECT status, COUNT(*) AS n FROM appointments GROUP BY status');
  res.json({ data: rows, total, page, limit, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

router.get('/appointments/export', requirePermission('appointments.export'), async (req, res) => {
  const { sql, params } = apptFilters(req.query);
  const rows = await query(`${APPT_SELECT} ${sql} ORDER BY a.created_at DESC`, params);
  const cols = ['id', 'created_at', 'patient_name', 'phone', 'email', 'department', 'doctor_name', 'preferred_date', 'preferred_time', 'status', 'source', 'message', 'notes'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
  await logActivity(req, 'export', 'appointments', null, `Exported ${rows.length} appointments`);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="appointments-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + csv);
});

router.post('/appointments', requirePermission('appointments.create'), async (req, res) => {
  const b = req.body;
  if (!b.patient_name || !b.phone) throw badRequest('Patient name and phone are required');
  const r = await query(
    `INSERT INTO appointments (patient_name, phone, email, department, doctor_id, preferred_date, preferred_time, message, source, status, notes, handled_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [b.patient_name, b.phone, b.email || null, b.department || null, b.doctor_id || null, b.preferred_date || null, b.preferred_time || null,
      b.message || null, b.source || 'phone', APPT_STATUSES.includes(b.status) ? b.status : 'confirmed', b.notes || null, req.user.id]);
  await logActivity(req, 'create', 'appointments', r.insertId, `Added appointment for ${b.patient_name}`);
  res.status(201).json(await one(`${APPT_SELECT} WHERE a.id = ?`, [r.insertId]));
});

router.put('/appointments/:id', requirePermission('appointments.edit'), async (req, res) => {
  const a = await one('SELECT * FROM appointments WHERE id = ?', [req.params.id]);
  if (!a) throw notFound('Appointment not found');
  const data = {};
  for (const k of ['patient_name', 'phone', 'email', 'department', 'preferred_time', 'message', 'notes']) if (req.body[k] !== undefined) data[k] = req.body[k] || null;
  if (req.body.preferred_date !== undefined) data.preferred_date = req.body.preferred_date || null;
  if (req.body.doctor_id !== undefined) data.doctor_id = req.body.doctor_id || null;
  if (req.body.status !== undefined) {
    if (!APPT_STATUSES.includes(req.body.status)) throw badRequest('Invalid status');
    data.status = req.body.status;
  }
  data.handled_by = req.user.id;
  await query('UPDATE appointments SET ? WHERE id = ?', [data, a.id]);
  await logActivity(req, 'update', 'appointments', a.id, data.status && data.status !== a.status
    ? `Marked appointment of ${a.patient_name} as ${data.status}` : `Updated appointment of ${a.patient_name}`);
  res.json(await one(`${APPT_SELECT} WHERE a.id = ?`, [a.id]));
});

router.delete('/appointments/:id', requirePermission('appointments.delete'), async (req, res) => {
  const a = await one('SELECT * FROM appointments WHERE id = ?', [req.params.id]);
  if (!a) throw notFound('Appointment not found');
  await query('DELETE FROM appointments WHERE id = ?', [a.id]);
  await logActivity(req, 'delete', 'appointments', a.id, `Deleted appointment of ${a.patient_name}`);
  res.json({ ok: true });
});

// ---------- Blog comments ----------
router.get('/comments', requirePermission('comments.view'), async (req, res) => {
  const where = [], params = [];
  if (req.query.status) { where.push('c.status = ?'); params.push(req.query.status); }
  if (req.query.post_id) { where.push('c.post_id = ?'); params.push(req.query.post_id); }
  const rows = await query(
    `SELECT c.*, p.title AS post_title, p.slug AS post_slug, pc.name AS parent_name FROM blog_comments c
       JOIN blog_posts p ON p.id = c.post_id LEFT JOIN blog_comments pc ON pc.id = c.parent_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.created_at DESC LIMIT 500`, params);
  const counts = await query('SELECT status, COUNT(*) AS n FROM blog_comments GROUP BY status');
  res.json({ data: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

router.patch('/comments/:id', requirePermission('comments.edit'), async (req, res) => {
  if (!['pending', 'approved', 'spam'].includes(req.body.status)) throw badRequest('Invalid status');
  await query('UPDATE blog_comments SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  await logActivity(req, 'update', 'comments', Number(req.params.id), `Marked comment #${req.params.id} as ${req.body.status}`);
  res.json({ ok: true });
});

router.post('/comments/:id/reply', requirePermission('comments.edit'), async (req, res) => {
  const parent = await one('SELECT * FROM blog_comments WHERE id = ?', [req.params.id]);
  if (!parent) throw notFound('Comment not found');
  const content = String(req.body.content || '').trim();
  if (!content) throw badRequest('Reply cannot be empty');
  await query('UPDATE blog_comments SET status = "approved" WHERE id = ?', [parent.id]);
  const r = await query('INSERT INTO blog_comments (post_id, parent_id, name, content, status) VALUES (?,?,?,?,"approved")',
    [parent.post_id, parent.id, 'Lifeline Hospital', content.slice(0, 1000)]);
  await logActivity(req, 'create', 'comments', r.insertId, `Replied to ${parent.name}`);
  res.status(201).json({ id: r.insertId });
});

router.delete('/comments/:id', requirePermission('comments.delete'), async (req, res) => {
  await query('DELETE FROM blog_comments WHERE id = ? OR parent_id = ?', [req.params.id, req.params.id]);
  await logActivity(req, 'delete', 'comments', Number(req.params.id), `Deleted comment #${req.params.id}`);
  res.json({ ok: true });
});

// ---------- Activity log ----------
router.get('/activity', requirePermission('activity.view'), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const where = req.query.entity ? 'WHERE l.entity = ?' : '';
  const params = req.query.entity ? [req.query.entity] : [];
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM activity_logs l ${where}`, params);
  const rows = await query(
    `SELECT l.*, u.name AS user_name, u.avatar AS user_avatar FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
      ${where} ORDER BY l.id DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  res.json({ data: rows, total, page, limit });
});

// ---------- Dashboard ----------
function denseDays(rows, days, key = 'n') {
  const map = Object.fromEntries(rows.map((r) => [r.d, r]));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    const d = dt.toLocaleDateString('en-CA');
    out.push({ date: d, ...(map[d] ? { ...map[d] } : {}), [key]: Number(map[d]?.[key] || 0) });
  }
  return out.map(({ d, ...rest }) => rest);
}
const pct = (now, prev) => (prev ? Math.round(((now - prev) / prev) * 100) : now ? 100 : 0);

router.get('/dashboard', requirePermission('dashboard.view'), async (req, res) => {
  const days = [7, 14, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const u = req.user;
  const out = { days };

  const [content] = await query(`SELECT
      (SELECT COUNT(*) FROM doctors WHERE is_active = 1) AS doctors,
      (SELECT COUNT(*) FROM departments WHERE is_active = 1) AS departments,
      (SELECT COUNT(*) FROM services WHERE is_active = 1) AS services,
      (SELECT COUNT(*) FROM blog_posts WHERE status = 'published') AS posts,
      (SELECT COUNT(*) FROM blog_posts WHERE status = 'draft') AS drafts,
      (SELECT COUNT(*) FROM blog_comments WHERE status = 'pending') AS pending_comments,
      (SELECT COUNT(*) FROM testimonials WHERE is_active = 1) AS testimonials,
      (SELECT COUNT(*) FROM pages WHERE kind = 'page') AS pages,
      (SELECT COUNT(*) FROM page_sections WHERE is_active = 1) AS sections,
      (SELECT COUNT(*) FROM users WHERE is_active = 1) AS users,
      (SELECT COUNT(*) FROM media) AS media`);
  out.content = content;

  const [traffic] = await query(`SELECT
      COALESCE(SUM(CASE WHEN view_date > CURDATE() - INTERVAL 7 DAY THEN views END), 0) AS last7,
      COALESCE(SUM(CASE WHEN view_date <= CURDATE() - INTERVAL 7 DAY AND view_date > CURDATE() - INTERVAL 14 DAY THEN views END), 0) AS prev7,
      COALESCE(SUM(CASE WHEN view_date = CURDATE() THEN views END), 0) AS today
    FROM page_views WHERE view_date > CURDATE() - INTERVAL 14 DAY`);
  out.traffic = { ...traffic, change: pct(traffic.last7, traffic.prev7) };
  out.traffic_series = denseDays(await query(
    `SELECT DATE_FORMAT(view_date, '%Y-%m-%d') AS d, SUM(views) AS n FROM page_views WHERE view_date > CURDATE() - INTERVAL ? DAY GROUP BY view_date`, [days]), days, 'n')
    .map((r) => ({ date: r.date, views: r.n }));
  out.top_pages = await query(
    `SELECT path, SUM(views) AS views FROM page_views WHERE view_date > CURDATE() - INTERVAL ? DAY GROUP BY path ORDER BY views DESC LIMIT 6`, [days]);
  out.popular_posts = await query(
    `SELECT id, title, slug, views, likes, cover_image FROM blog_posts WHERE status = 'published' ORDER BY views DESC, likes DESC LIMIT 5`);

  if (can(u, 'appointments.view')) {
    const [a] = await query(`SELECT
        SUM(DATE(created_at) = CURDATE()) AS today,
        SUM(status = 'new') AS pending,
        SUM(created_at > NOW() - INTERVAL ? DAY) AS period,
        SUM(created_at <= NOW() - INTERVAL ? DAY AND created_at > NOW() - INTERVAL ? DAY) AS prev_period,
        SUM(status = 'completed' AND created_at > NOW() - INTERVAL ? DAY) AS completed,
        COUNT(*) AS total FROM appointments`, [days, days, days * 2, days]);
    for (const k of Object.keys(a)) a[k] = Number(a[k] || 0);
    a.change = pct(a.period, a.prev_period);
    a.conversion = a.period ? Math.round((a.completed / a.period) * 100) : 0;
    out.appointments = a;
    out.appointment_series = denseDays(await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS n, SUM(status = 'completed') AS completed, SUM(status = 'cancelled') AS cancelled
         FROM appointments WHERE created_at > CURDATE() - INTERVAL ? DAY GROUP BY d`, [days]), days, 'n')
      .map((r) => ({ date: r.date, total: r.n, completed: Number(r.completed || 0), cancelled: Number(r.cancelled || 0) }));
    out.by_status = await query(`SELECT status, COUNT(*) AS value FROM appointments WHERE created_at > NOW() - INTERVAL ? DAY GROUP BY status`, [days]);
    out.by_department = await query(
      `SELECT COALESCE(department, 'General enquiry') AS name, COUNT(*) AS value FROM appointments
        WHERE created_at > NOW() - INTERVAL ? DAY GROUP BY name ORDER BY value DESC LIMIT 8`, [days]);
    out.by_source = await query(`SELECT source AS name, COUNT(*) AS value FROM appointments WHERE created_at > NOW() - INTERVAL ? DAY GROUP BY source ORDER BY value DESC`, [days]);
    out.recent_appointments = await query(`${APPT_SELECT} ORDER BY a.created_at DESC LIMIT 6`);
  }
  if (can(u, 'activity.view')) {
    out.recent_activity = await query(
      `SELECT l.id, l.action, l.entity, l.description, l.created_at, u.name AS user_name FROM activity_logs l
         LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 8`);
  }
  out.pages = hydrate(await query(
    `SELECT p.id, p.title, p.slug, p.kind, COUNT(s.id) AS sections, COALESCE(SUM(s.is_active), 0) AS visible, p.updated_at
       FROM pages p LEFT JOIN page_sections s ON s.page_id = p.id GROUP BY p.id ORDER BY p.position LIMIT 12`), {});
  res.json(out);
});

export default router;
