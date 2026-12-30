import { query, hydrate } from './db.js';
import { instagramFeed } from './social.js';

/**
 * Section types the page builder accepts. `resolve` attaches live database records to a section
 * at render time, so admins pick *what* to show in section settings and order the records
 * themselves in their own managers (positions are respected everywhere).
 */
const lim = (n, d) => Math.min(Math.max(Number(n) || d, 1), 100);

const resolvers = {
  async departments_grid(s) {
    const where = s.source === 'home' ? 'AND show_on_home = 1' : '';
    return { items: await query(`SELECT id, name, slug, icon, description FROM departments WHERE is_active = 1 ${where} ORDER BY position, id LIMIT ?`, [lim(s.limit, 50)]) };
  },
  async services_grid(s) {
    const where = { home: 'AND show_on_home = 1', featured: 'AND is_featured = 1', others: 'AND is_featured = 0', category: 'AND category = ?' }[s.source] || '';
    const params = s.source === 'category' ? [s.category || '', lim(s.limit, 50)] : [lim(s.limit, 50)];
    const items = await query(`SELECT id, name, slug, category, icon, image, short_desc FROM services WHERE is_active = 1 ${where} ORDER BY position, id LIMIT ?`, params);
    const [{ total }] = await query('SELECT COUNT(*) AS total FROM services WHERE is_active = 1');
    return { items, total };
  },
  async doctors_grid(s) {
    const where = s.source === 'featured' ? 'AND is_featured = 1' : '';
    const items = await query(`SELECT id, name, slug, specialization, qualification, photo FROM doctors WHERE is_active = 1 ${where} ORDER BY position, id LIMIT ?`, [lim(s.limit, 100)]);
    const [{ total }] = await query('SELECT COUNT(*) AS total FROM doctors WHERE is_active = 1');
    return { items, total };
  },
  async blog_list(s) {
    const posts = await query(
      `SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.language, p.read_time, p.published_at, p.likes, p.is_featured, c.name AS category
         FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id
        WHERE p.status = 'published' AND p.is_active = 1 AND (p.published_at IS NULL OR p.published_at <= NOW())
        ORDER BY p.is_featured DESC, p.published_at DESC, p.position LIMIT ?`, [lim(s.limit, 50)]);
    const categories = s.show_filters
      ? await query(`SELECT c.name, COUNT(p.id) AS count FROM blog_categories c JOIN blog_posts p ON p.category_id = c.id AND p.status = 'published'
                      WHERE c.is_active = 1 GROUP BY c.id ORDER BY c.position, c.name`)
      : [];
    return { posts: hydrate(posts, { bool: ['is_featured'] }), categories };
  },
  async testimonials(s) {
    return { items: await query('SELECT id, name, role_label, content, rating FROM testimonials WHERE is_active = 1 ORDER BY position, id LIMIT ?', [lim(s.limit, 20)]) };
  },
  async faq(s) {
    return { items: await query('SELECT id, question, answer FROM faqs WHERE is_active = 1 AND faq_group = ? ORDER BY position, id LIMIT ?', [s.group || 'general', lim(s.limit, 50)]) };
  },
  async gallery(s) {
    return { items: await query('SELECT id, image, caption FROM gallery WHERE is_active = 1 ORDER BY position, id LIMIT ?', [lim(s.limit, 60)]) };
  },
  async social_feed(s) {
    return { instagram: s.show_instagram === false ? null : await instagramFeed(lim(s.instagram_limit, 9)) };
  },
  async appointment_form(s) {
    const departments = await query('SELECT name FROM departments WHERE is_active = 1 ORDER BY position, id');
    const directory = s.show_directory === false ? [] : await query('SELECT name, phone, icon FROM directory_contacts WHERE is_active = 1 ORDER BY position, id');
    return { departments: departments.map((d) => d.name), directory };
  },
  async related_services(_s, ctx) {
    if (!ctx.service) return { items: [] };
    return { items: await query(
      `SELECT id, name, slug, category, icon, short_desc FROM services
        WHERE is_active = 1 AND id <> ? ORDER BY (category = ?) DESC, position LIMIT ?`, [ctx.service.id, ctx.service.category, lim(_s.limit, 3)]) };
  },
  async related_posts(s, ctx) {
    if (!ctx.post) return { posts: [] };
    return { posts: await query(
      `SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.language, p.read_time, p.published_at, p.likes, c.name AS category
         FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id
        WHERE p.status = 'published' AND p.is_active = 1 AND p.id <> ?
        ORDER BY (p.category_id <=> ?) DESC, p.published_at DESC LIMIT ?`, [ctx.post.id, ctx.post.category_id, lim(s.limit, 3)]) };
  }
};

export const SECTION_TYPES = [
  'hero_carousel', 'page_header', 'quick_actions', 'about_intro', 'stats', 'departments_grid', 'services_grid',
  'why_choose', 'doctors_grid', 'banner', 'blog_list', 'testimonials', 'faq', 'accreditation', 'insurance_logos', 'cta_band',
  'facilities', 'action_cards', 'gallery', 'contact_cards', 'appointment_form', 'map', 'rich_text', 'video', 'social_feed',
  // template-only sections (service detail / blog post pages)
  'service_detail', 'related_services', 'post_detail', 'related_posts'
];

export async function resolveSections(sections, ctx = {}) {
  return Promise.all(sections.map(async (sec) => {
    const settings = sec.settings || {};
    const fn = resolvers[sec.type];
    return { id: sec.id, type: sec.type, settings, data: fn ? await fn(settings, ctx) : null };
  }));
}
