/*
 * Loads the blog posts from db/seed-data.json (imported from the old WordPress site by import-wp-blog.js)
 * into an existing database.
 *
 *   npm run db:blogs
 *
 * Also runs automatically, once, from setup.js (npm run db:setup, or app start with DB_AUTO_SETUP=true).
 * Posts are matched by slug: existing ones get the original article text, dates, tags, cover image and SEO fields
 * (views, likes, comments and the featured flag are kept); missing ones are created and published.
 * Missing blog categories are created too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { slugify } from '../src/utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** `q(sql, params)` must return mysql2 result rows / info. */
export async function loadBlogs(q, log = console.log) {
  const { posts } = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8'));
  let created = 0, updated = 0;
  for (const p of posts) {
    let cat = (await q('SELECT id FROM blog_categories WHERE name = ?', [p.category]))[0];
    if (!cat) {
      const pos = (await q('SELECT COALESCE(MAX(position), 0) + 1 AS n FROM blog_categories'))[0].n;
      cat = { id: (await q('INSERT INTO blog_categories SET ?', [{ name: p.category, slug: slugify(p.category), position: pos }])).insertId };
    }
    const published = new Date(p.published_at || `${p.published} 10:00:00`);
    const row = {
      title: p.title, category_id: cat.id, excerpt: p.excerpt, content: p.content, cover_image: p.cover_image,
      language: p.language, read_time: p.read_time, tags: JSON.stringify(p.tags || []),
      published_at: isNaN(published) ? new Date() : published, meta_title: p.meta_title, meta_description: p.meta_description
    };
    const existing = (await q('SELECT id FROM blog_posts WHERE slug = ?', [p.slug]))[0];
    if (existing) {
      await q('UPDATE blog_posts SET ? WHERE id = ?', [row, existing.id]);
      updated++;
    } else {
      const pos = (await q('SELECT COALESCE(MAX(position), 0) + 1 AS n FROM blog_posts'))[0].n;
      await q('INSERT INTO blog_posts SET ?', [{ ...row, slug: p.slug, status: 'published', is_active: 1, position: pos }]);
      created++;
    }
    log(`${existing ? 'updated' : 'created'}  /blog/${p.slug}`);
  }
  log(`Blog: ${updated} updated, ${created} created.`);
  return { created, updated };
}

// CLI: npm run db:blogs
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const mysql = (await import('mysql2/promise')).default;
  const { config } = await import('../src/config.js');
  const db = await mysql.createConnection({ ...config.db, charset: 'utf8mb4' });
  await loadBlogs(async (sql, params) => (await db.query(sql, params))[0]);
  await db.end();
}
