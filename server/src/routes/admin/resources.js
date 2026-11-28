import { Router } from 'express';
import { crudRouter } from '../../crud.js';
import { badRequest } from '../../utils.js';
import { can } from '../../middleware/auth.js';
import { one } from '../../db.js';

const router = Router();

router.use('/departments', crudRouter({
  table: 'departments', permission: 'departments', label: 'Department',
  fields: { name: 'string', slug: 'slug', icon: 'string', description: 'text', show_on_home: 'bool' },
  required: ['name'], slugFrom: 'name', search: ['name', 'description'], filters: { show_on_home: 'bool' }
}));

router.use('/doctors', crudRouter({
  table: 'doctors', permission: 'doctors', label: 'Doctor',
  fields: { name: 'string', slug: 'slug', specialization: 'string', department_id: 'int', qualification: 'text', photo: 'string', bio: 'text', is_featured: 'bool' },
  required: ['name', 'specialization'], slugFrom: 'name', search: ['doctors.name', 'specialization', 'qualification'],
  filters: { department_id: 'int', is_featured: 'bool', specialization: 'string' },
  select: 'doctors.*, d.name AS department_name', from: 'doctors LEFT JOIN departments d ON d.id = doctors.department_id',
  orderBy: 'doctors.position ASC, doctors.id ASC'
}));

router.use('/services', crudRouter({
  table: 'services', permission: 'services', label: 'Service',
  fields: {
    name: 'string', slug: 'slug', category: 'string', icon: 'string', image: 'string', header_image: 'string', short_desc: 'text',
    about_title: 'string', about: 'text', indications_title: 'string', indications: 'json', steps_title: 'string', steps: 'json',
    why: 'json', faqs: 'json', doctor_ids: 'json', meta_title: 'string', meta_description: 'text', is_featured: 'bool', show_on_home: 'bool'
  },
  required: ['name'], slugFrom: 'name', search: ['name', 'category', 'short_desc'], filters: { category: 'string', is_featured: 'bool', show_on_home: 'bool' }
}));

router.use('/blog-categories', crudRouter({
  table: 'blog_categories', permission: 'blog', label: 'Category',
  fields: { name: 'string', slug: 'slug' }, required: ['name'], slugFrom: 'name', search: ['name']
}));

router.use('/blog-posts', crudRouter({
  table: 'blog_posts', permission: 'blog', label: 'Post', titleField: 'title',
  fields: {
    title: 'string', slug: 'slug', category_id: 'int', excerpt: 'text', content: 'html', cover_image: 'string', language: 'string',
    read_time: 'int', tags: 'json', author: 'string', status: 'string', is_featured: 'bool', published_at: 'datetime',
    meta_title: 'string', meta_description: 'text'
  },
  required: ['title'], slugFrom: 'title', search: ['title', 'excerpt'], filters: { status: 'string', category_id: 'int' },
  select: 'blog_posts.*, c.name AS category_name, (SELECT COUNT(*) FROM blog_comments bc WHERE bc.post_id = blog_posts.id) AS comment_count',
  from: 'blog_posts LEFT JOIN blog_categories c ON c.id = blog_posts.category_id',
  orderBy: 'blog_posts.published_at IS NULL DESC, blog_posts.published_at DESC, blog_posts.id DESC',
  async beforeSave(data, { id, req }) {
    if (data.status && !['draft', 'published'].includes(data.status)) throw badRequest('Invalid status');
    if (data.status === 'published' && !can(req.user, 'blog.publish')) throw badRequest('You can save drafts, but publishing needs the "Publish Blog" permission');
    if (data.status === 'published' && !data.published_at) {
      const existing = id ? await one('SELECT published_at FROM blog_posts WHERE id = ?', [id]) : null;
      if (!existing?.published_at) data.published_at = new Date().toLocaleString('sv-SE'); // local "YYYY-MM-DD HH:mm:ss"
      else delete data.published_at;
    }
    if (!id) data.created_by = req.user.id;
    if (data.content && !data.read_time) data.read_time = Math.max(1, Math.round(data.content.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 200));
  }
}));

router.use('/testimonials', crudRouter({
  table: 'testimonials', permission: 'testimonials', label: 'Testimonial',
  fields: { name: 'string', role_label: 'string', content: 'text', rating: 'int' }, required: ['name', 'content'], search: ['name', 'content']
}));

router.use('/faqs', crudRouter({
  table: 'faqs', permission: 'faqs', label: 'FAQ', titleField: 'question',
  fields: { question: 'string', answer: 'text', faq_group: 'string' }, required: ['question', 'answer'],
  search: ['question', 'answer'], filters: { faq_group: 'string' }
}));

router.use('/gallery', crudRouter({
  table: 'gallery', permission: 'gallery', label: 'Photo', titleField: 'caption',
  fields: { image: 'string', caption: 'string' }, required: ['image'], search: ['caption']
}));

router.use('/directory', crudRouter({
  table: 'directory_contacts', permission: 'directory', label: 'Contact',
  fields: { name: 'string', phone: 'string', icon: 'string' }, required: ['name', 'phone'], search: ['name', 'phone']
}));

router.use('/menu-items', crudRouter({
  table: 'menu_items', permission: 'menus', label: 'Menu item', titleField: 'label',
  fields: { location: 'string', label: 'string', url: 'string', open_new_tab: 'bool' }, required: ['location', 'label', 'url'],
  filters: { location: 'string' }, orderBy: 'location, position, id'
}));

export default router;
