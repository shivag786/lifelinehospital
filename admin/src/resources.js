/*
 * Content managers that share the generic ResourcePage (drag & drop ordering, quick toggles, form drawer).
 * `toggles` are boolean columns that can be flipped right from the list.
 */
const ACTIVE = { key: 'is_active', label: 'Visible on website', type: 'toggle', default: true };
const SEO = [
  { type: 'heading', label: 'SEO (optional)' },
  { key: 'meta_title', label: 'Meta title', help: 'Shown in Google results and the browser tab' },
  { key: 'meta_description', label: 'Meta description', type: 'textarea', rows: 2 }
];

export const RESOURCES = {
  doctors: {
    endpoint: '/doctors', permission: 'doctors', title: 'Doctors', singular: 'doctor', icon: 'bi-person-badge',
    subtitle: 'Drag to set the order doctors appear on the website. Featured doctors show on the home page.',
    thumb: (r) => r.photo, thumbIcon: 'bi-person', primary: (r) => r.name, secondary: (r) => `${r.specialization}${r.department_name ? ` · ${r.department_name}` : ''}`,
    toggles: [{ key: 'is_featured', label: 'Featured', icon: 'bi-star' }, { key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    filters: [{ key: 'department_id', label: 'All departments', endpoint: '/departments' }, { key: 'is_featured', label: 'Featured', bool: true }],
    defaults: { is_active: true, is_featured: false },
    fields: [
      { key: 'name', label: 'Full name', required: true, col: 'col-md-6', placeholder: 'Dr. …' },
      { key: 'specialization', label: 'Speciality (shown on card)', required: true, col: 'col-md-6' },
      { key: 'department_id', label: 'Department', type: 'remote-select', endpoint: '/departments', numeric: true, col: 'col-md-6' },
      { key: 'slug', label: 'URL slug', col: 'col-md-6', help: 'Generated from the name if empty' },
      { key: 'qualification', label: 'Qualifications & experience', type: 'textarea', rows: 3 },
      { key: 'photo', label: 'Photo', type: 'image', help: 'Portrait photo; initials are shown if empty' },
      { key: 'bio', label: 'Short bio (optional)', type: 'textarea', rows: 3 },
      { key: 'is_featured', label: 'Featured doctor', type: 'toggle', help: 'Shown in "Meet our senior doctors" on the home page' }, ACTIVE
    ]
  },
  departments: {
    endpoint: '/departments', permission: 'departments', title: 'Departments', singular: 'department', icon: 'bi-diagram-3',
    subtitle: 'Drag to reorder. Departments marked "Home" appear on the home page.',
    thumb: (r) => r.icon, primary: (r) => r.name, secondary: (r) => r.description, contain: true,
    toggles: [{ key: 'show_on_home', label: 'Home', icon: 'bi-house' }, { key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true, show_on_home: false },
    fields: [
      { key: 'name', label: 'Name', required: true, col: 'col-md-7' }, { key: 'slug', label: 'URL slug', col: 'col-md-5' },
      { key: 'icon', label: 'Icon', type: 'icon', allowImage: true },
      { key: 'description', label: 'Description', type: 'textarea', rows: 3 },
      { key: 'show_on_home', label: 'Show on home page', type: 'toggle' }, ACTIVE
    ]
  },
  services: {
    endpoint: '/services', permission: 'services', title: 'Services', singular: 'service', icon: 'bi-clipboard2-pulse', wide: true,
    subtitle: 'Each service has its own page. Drag to reorder; featured services get image cards.',
    thumb: (r) => r.image || r.icon, primary: (r) => r.name, secondary: (r) => `${r.category} · ${r.short_desc || ''}`,
    preview: (r) => `/services/${r.slug}`,
    toggles: [{ key: 'show_on_home', label: 'Home', icon: 'bi-house' }, { key: 'is_featured', label: 'Featured', icon: 'bi-star' }, { key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    filters: [{ key: 'is_featured', label: 'Featured', bool: true }],
    defaults: { is_active: true, category: 'General', indications: [], steps: [], why: [], faqs: [], doctor_ids: [] },
    tabs: ['Basics', 'Page content', 'FAQs & doctors', 'SEO'],
    fields: [
      { tab: 0, key: 'name', label: 'Service name', required: true, col: 'col-md-7' },
      { tab: 0, key: 'category', label: 'Category', col: 'col-md-5', type: 'select', options: ['Heart Care', 'Imaging', 'Diagnostics', 'Procedures', 'Support', 'General'] },
      { tab: 0, key: 'slug', label: 'URL slug', col: 'col-md-6', help: '/services/<slug>' },
      { tab: 0, key: 'icon', label: 'Icon', type: 'icon', allowImage: true, col: 'col-md-6' },
      { tab: 0, key: 'short_desc', label: 'Short description', type: 'textarea', rows: 2, help: 'Used on cards and under the page title' },
      { tab: 0, key: 'image', label: 'Card / cover image', type: 'image', col: 'col-md-6' },
      { tab: 0, key: 'header_image', label: 'Page header background', type: 'image', col: 'col-md-6' },
      { tab: 0, key: 'is_featured', label: 'Featured (image card on Services page)', type: 'toggle' },
      { tab: 0, key: 'show_on_home', label: 'Show on home page', type: 'toggle' }, { tab: 0, ...ACTIVE },
      { tab: 1, key: 'about_title', label: 'About heading', placeholder: 'About …' },
      { tab: 1, key: 'about', label: 'About text', type: 'textarea', rows: 4 },
      { tab: 1, key: 'indications_title', label: 'List 1 heading', col: 'col-md-6', placeholder: 'When is it recommended?' },
      { tab: 1, key: 'steps_title', label: 'List 2 heading', col: 'col-md-6', placeholder: 'What to expect' },
      { tab: 1, key: 'indications', label: 'List 1 items', type: 'list', col: 'col-md-6' },
      { tab: 1, key: 'steps', label: 'List 2 steps (numbered)', type: 'list', col: 'col-md-6' },
      { tab: 1, key: 'why', label: '"Why choose Lifeline" points', type: 'repeater', itemName: 'point', thumbKey: 'icon', max: 6,
        fields: [{ key: 'icon', label: 'Icon', type: 'icon' }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text' }] },
      { tab: 2, key: 'faqs', label: 'Questions & answers', type: 'repeater', itemName: 'question', itemLabel: 'q',
        fields: [{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', type: 'textarea', rows: 3 }] },
      { tab: 2, key: 'doctor_ids', label: 'Specialists shown on this page (drag to order)', type: 'refs', endpoint: '/doctors', itemName: 'doctor', subKey: 'specialization' },
      ...SEO.map((f) => ({ ...f, tab: 3 }))
    ]
  },
  testimonials: {
    endpoint: '/testimonials', permission: 'testimonials', title: 'Testimonials', singular: 'testimonial', icon: 'bi-chat-quote',
    subtitle: 'Patient reviews shown in the testimonials carousel, in this order.',
    primary: (r) => `${r.name} · ${'★'.repeat(r.rating || 5)}`, secondary: (r) => r.content, thumbIcon: 'bi-chat-quote',
    toggles: [{ key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true, rating: 5, role_label: 'Patient family, Google review' },
    fields: [
      { key: 'name', label: 'Name', required: true, col: 'col-md-6' }, { key: 'role_label', label: 'Shown under the name', col: 'col-md-6' },
      { key: 'content', label: 'Review', type: 'textarea', rows: 4, required: true },
      { key: 'rating', label: 'Rating', type: 'select', col: 'col-md-4', noEmpty: true, options: [5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${n} star${n > 1 ? 's' : ''}` })) }, ACTIVE
    ]
  },
  faqs: {
    endpoint: '/faqs', permission: 'faqs', title: 'FAQs', singular: 'FAQ', icon: 'bi-question-circle',
    subtitle: 'Questions shown in FAQ sections and used by the chat assistant.',
    primary: (r) => r.question, secondary: (r) => `${r.faq_group} · ${r.answer}`, thumbIcon: 'bi-question-lg',
    toggles: [{ key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true, faq_group: 'general' },
    fields: [
      { key: 'question', label: 'Question', required: true }, { key: 'answer', label: 'Answer', type: 'textarea', rows: 4, required: true },
      { key: 'faq_group', label: 'Group', col: 'col-md-6', help: '"general" is shown on the home page and in the chatbot' }, ACTIVE
    ]
  },
  gallery: {
    endpoint: '/gallery', permission: 'gallery', title: 'Gallery', singular: 'photo', icon: 'bi-images',
    subtitle: 'Photos for gallery sections. Drag to change the order.',
    thumb: (r) => r.image, primary: (r) => r.caption || 'Untitled photo', secondary: (r) => r.image,
    toggles: [{ key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true },
    fields: [{ key: 'image', label: 'Photo', type: 'image', required: true }, { key: 'caption', label: 'Caption' }, ACTIVE]
  },
  directory: {
    endpoint: '/directory', permission: 'directory', title: 'Phone directory', singular: 'contact', icon: 'bi-telephone',
    subtitle: 'Department phone numbers on the Contact page and in the chatbot.',
    thumb: (r) => r.icon, primary: (r) => r.name, secondary: (r) => r.phone,
    toggles: [{ key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true, icon: 'bi-telephone' },
    fields: [{ key: 'name', label: 'Department / desk', required: true, col: 'col-md-7' }, { key: 'phone', label: 'Phone', required: true, col: 'col-md-5' }, { key: 'icon', label: 'Icon', type: 'icon' }, ACTIVE]
  },
  'blog-categories': {
    endpoint: '/blog-categories', permission: 'blog', title: 'Blog categories', singular: 'category', icon: 'bi-tags',
    subtitle: 'Category filters on the blog, in this order.',
    primary: (r) => r.name, secondary: (r) => `/${r.slug}`, thumbIcon: 'bi-tag',
    toggles: [{ key: 'is_active', label: 'Visible', icon: 'bi-eye' }],
    defaults: { is_active: true },
    fields: [{ key: 'name', label: 'Name', required: true, col: 'col-md-7' }, { key: 'slug', label: 'Slug', col: 'col-md-5' }, ACTIVE]
  }
};
