/*
 * Creates the database, applies schema.sql and seeds the real hospital content.
 *   npm run db:setup          create + seed (skips seeding if data already exists, always syncs permissions)
 *   npm run db:reset          DROP the database and rebuild it from scratch
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { ALL_PERMISSIONS, DEFAULT_ROLES, SUPER_ADMIN_SLUG } from '../src/permissions.js';
import { slugify } from '../src/utils.js';
import { PAGES, SETTINGS, MENUS, HOME_DEPT_SPEC_MAP, SOCIAL_FEED } from './seed-content.js';
import { applyLiveMeta } from './seo-live.js';
import { loadBlogs } from './load-blogs.js';
import { applyDecember2026, applyNabhBanner, applyMicsBanner } from './update-2026-12.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const reset = process.argv.includes('--reset');
const { database, ...conn } = config.db;

const root = await mysql.createConnection({ ...conn, multipleStatements: true, charset: 'utf8mb4' });
if (reset) {
  console.log(`Dropping database ${database} ...`);
  await root.query(`DROP DATABASE IF EXISTS \`${database}\``);
}
try {
  await root.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
} catch (err) {
  // Shared hosting (e.g. Hostinger) creates the database in the control panel and the user can't run CREATE DATABASE.
  console.log(`Could not create database (${err.code}); using the existing "${database}".`);
}
await root.query(`USE \`${database}\``);
await root.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
console.log('Schema applied.');

const db = root;
const q = async (sql, params) => (await db.query(sql, params))[0];
const insert = async (table, row) => (await q(`INSERT INTO ${table} SET ?`, [row])).insertId;

// ---- Permissions & roles (idempotent; safe to re-run after adding permissions) ----
const knownBefore = new Set((await q('SELECT slug FROM permissions')).map((p) => p.slug));
for (const p of ALL_PERMISSIONS) {
  await q('INSERT INTO permissions (module, action, slug, label) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE label = VALUES(label)',
    [p.module, p.action, p.slug, p.label]);
}
const permIds = Object.fromEntries((await q('SELECT id, slug FROM permissions')).map((p) => [p.slug, p.id]));
for (const r of DEFAULT_ROLES) {
  let role = (await q('SELECT id FROM roles WHERE slug = ?', [r.slug]))[0];
  const fresh = !role;
  if (fresh) role = { id: await insert('roles', { name: r.name, slug: r.slug, description: r.description, color: r.color, is_system: r.is_system || 0 }) };
  // Super admin always receives every permission; other roles get their defaults on first creation, plus the
  // default permissions of modules added since the last setup run (e.g. Live Chat for receptionists).
  const grant = fresh || r.slug === SUPER_ADMIN_SLUG ? r.permissions : r.permissions.filter((s) => !knownBefore.has(s));
  const rows = grant.map((s) => [role.id, permIds[s]]).filter(([, id]) => id);
  if (rows.length) await q('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES ?', [rows]);
}
console.log(`Permissions synced (${ALL_PERMISSIONS.length}) and ${DEFAULT_ROLES.length} roles ready.`);

const superRole = (await q('SELECT id FROM roles WHERE slug = ?', [SUPER_ADMIN_SLUG]))[0];
if (!(await q('SELECT id FROM users LIMIT 1')).length) {
  await insert('users', {
    name: config.admin.name, email: config.admin.email.toLowerCase(),
    password_hash: await bcrypt.hash(config.admin.password, 10), role_id: superRole.id
  });
  console.log(`Super admin created: ${config.admin.email} / ${config.admin.password}  (change this password after first login!)`);
}

// ---- One-time content updates for databases that already have content ----
// Each runs once and is remembered in settings._migrations, so restarts with DB_AUTO_SETUP=true never repeat them
// (and never overwrite later edits made in the admin). A fresh database gets the same content from the seed below.
const MIGRATIONS = [
  ['2026-11-wp-blog', 'Original WordPress blog articles', () => loadBlogs(q, () => {})],
  ['2026-11-seo-live', 'SEO titles/descriptions from the live site', () => applyLiveMeta(q)],
  ['2026-11-social-feed', 'Facebook & Instagram feed on the home page', addSocialFeed],
  ['2026-12-doctors-logos-map', 'New doctor photos, building photo, insurance logos and home page map', () => applyDecember2026(q)],
  ['2026-12-nabh-banner', 'NABH accreditation banner as the first home page slide', () => applyNabhBanner(q)],
  ['2026-12-mics-banner', 'First MICS surgery banner as the third home page slide', () => applyMicsBanner(q)],
  ['2026-12-site-icon', 'Readable website icon (favicon) for browsers and Google', updateSiteIcon]
];

/** Switches the old shrunken-logo favicon to the new icon; an icon chosen in the admin is kept. */
async function updateSiteIcon() {
  const row = (await q("SELECT `value` FROM settings WHERE `key` = 'site'"))[0];
  if (!row) return;
  const site = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
  if (site.favicon && site.favicon !== '/assets/images/favicon.png') return;
  await q("UPDATE settings SET `value` = ? WHERE `key` = 'site'", [JSON.stringify({ ...site, favicon: '/assets/images/icon-192.png' })]);
}

/** Puts the social feed on the home page right after the FAQ (or before the logos/CTA if the FAQ was removed). */
async function addSocialFeed() {
  const home = (await q("SELECT id FROM pages WHERE slug = 'home'"))[0];
  if (!home || (await q("SELECT id FROM page_sections WHERE page_id = ? AND type = 'social_feed'", [home.id])).length) return;
  const rows = await q('SELECT id, type, position FROM page_sections WHERE page_id = ? ORDER BY position, id', [home.id]);
  const faq = rows.findLast((r) => r.type === 'faq');
  const before = rows.find((r) => r.type === 'accreditation' || r.type === 'cta_band');
  const pos = faq ? faq.position + 1 : before ? before.position : (rows.at(-1)?.position || 0) + 1;
  await q('UPDATE page_sections SET position = position + 1 WHERE page_id = ? AND position >= ?', [home.id, pos]);
  await insert('page_sections', { page_id: home.id, type: 'social_feed', label: 'Facebook & Instagram', settings: JSON.stringify(SOCIAL_FEED), position: pos });
}
const migRow = (await q("SELECT `value` FROM settings WHERE `key` = '_migrations'"))[0];
const applied = new Set(migRow ? JSON.parse(migRow.value || '[]') : []);
const saveMigrations = () => q("INSERT INTO settings (`key`, `value`) VALUES ('_migrations', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)",
  [JSON.stringify([...applied])]);

// ---- Content (only when the database is empty) ----
if ((await q('SELECT id FROM pages LIMIT 1')).length) {
  for (const [id, label, run] of MIGRATIONS) {
    if (applied.has(id)) continue;
    await run();
    applied.add(id);
    await saveMigrations();
    console.log(`Update applied: ${label}`);
  }
  console.log('Content already present, skipping content seed. Use "npm run db:reset" to rebuild from scratch.');
  await db.end();
  process.exit(0);
}

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8'));

for (const [key, value] of Object.entries(SETTINGS)) await insert('settings', { key, value: JSON.stringify(value) });
for (const [location, items] of Object.entries(MENUS)) {
  for (const [i, m] of items.entries()) await insert('menu_items', { location, label: m.label, url: m.url, position: i + 1 });
}

const deptIds = {};
for (const [i, d] of data.departments.entries()) {
  deptIds[d.name] = await insert('departments', {
    name: d.name, slug: slugify(d.name), icon: d.icon, description: d.description, show_on_home: d.show_on_home ? 1 : 0, position: i + 1
  });
}

const doctorIds = {};
const usedSlugs = new Set();
for (const [i, d] of data.doctors.entries()) {
  let slug = slugify(d.name.replace(/^dr\.?\s*/i, ''));
  while (usedSlugs.has(slug)) slug += '-2';
  usedSlugs.add(slug);
  const dept = deptIds[d.specialization] || deptIds[HOME_DEPT_SPEC_MAP[d.specialization]] || null;
  doctorIds[d.name] = await insert('doctors', {
    name: d.name, slug, specialization: d.specialization, qualification: d.qualification, photo: d.photo,
    department_id: dept, is_featured: d.is_featured ? 1 : 0, position: i + 1
  });
}

for (const [i, s] of data.services.entries()) {
  await insert('services', {
    name: s.name, slug: s.slug, category: s.category, icon: s.icon, image: s.image, header_image: s.header_image, short_desc: s.short_desc,
    about_title: s.about_title, about: s.about, indications_title: s.indications_title, indications: JSON.stringify(s.indications),
    steps_title: s.steps_title, steps: JSON.stringify(s.steps), why: JSON.stringify(s.why), faqs: JSON.stringify(s.faqs),
    doctor_ids: JSON.stringify(s.doctors.map((n) => doctorIds[n]).filter(Boolean)),
    meta_title: s.meta_title, meta_description: s.meta_description, is_featured: s.is_featured ? 1 : 0, show_on_home: s.show_on_home ? 1 : 0,
    position: i + 1
  });
}

const catIds = {};
const cats = [...new Set(data.posts.map((p) => p.category))].sort();
for (const [i, name] of cats.entries()) catIds[name] = await insert('blog_categories', { name, slug: slugify(name), position: i + 1 });
for (const [i, p] of data.posts.entries()) {
  const published = new Date(p.published_at || `${p.published} 10:00:00`);
  await insert('blog_posts', {
    title: p.title, slug: p.slug, category_id: catIds[p.category], excerpt: p.excerpt, content: p.content, cover_image: p.cover_image,
    language: p.language, read_time: p.read_time, tags: JSON.stringify(p.tags), status: 'published', is_featured: i === 0 ? 1 : 0,
    published_at: isNaN(published) ? new Date() : published, meta_title: p.meta_title, meta_description: p.meta_description, position: i + 1
  });
}

for (const [i, t] of data.testimonials.entries()) await insert('testimonials', { ...t, position: i + 1 });
for (const [i, f] of data.faqs.entries()) await insert('faqs', { question: f.q, answer: f.a, faq_group: 'general', position: i + 1 });
for (const [i, g] of data.gallery.entries()) await insert('gallery', { ...g, position: i + 1 });
for (const [i, c] of data.directory.entries()) await insert('directory_contacts', { ...c, position: i + 1 });

// Register the original site's images in the media library so they can be picked in the admin.
const imagesDir = path.join(config.legacyAssetsDir, 'images');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
for (const file of fs.existsSync(imagesDir) ? walk(imagesDir) : []) {
  const ext = path.extname(file).toLowerCase();
  if (!MIME[ext]) continue;
  const rel = path.relative(config.legacyAssetsDir, file).split(path.sep).join('/');
  await insert('media', { filename: rel, original_name: rel.replace(/^images\//, ''), url: `/assets/${rel}`, mime: MIME[ext], size: fs.statSync(file).size });
}

for (const [i, p] of PAGES.entries()) {
  const pageId = await insert('pages', {
    title: p.title, slug: p.slug, kind: p.kind || 'page', meta_title: p.meta_title, meta_description: p.meta_description,
    is_system: 1, position: i + 1
  });
  for (const [j, s] of p.sections.entries()) {
    await insert('page_sections', { page_id: pageId, type: s.type, label: s.label, settings: JSON.stringify(s.settings || {}), position: j + 1 });
  }
}

await applyLiveMeta(q);
await applyDecember2026(q);
await applyNabhBanner(q);
await applyMicsBanner(q);
for (const [id] of MIGRATIONS) applied.add(id);
await saveMigrations();

console.log(`Seeded: ${data.departments.length} departments, ${data.doctors.length} doctors, ${data.services.length} services, ` +
  `${data.posts.length} posts, ${PAGES.length} pages with ${PAGES.reduce((n, p) => n + p.sections.length, 0)} sections.`);
await db.end();
