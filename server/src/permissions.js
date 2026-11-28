/** Every permission in the system, grouped by module. Seeded into the `permissions` table. */
const CRUD = ['view', 'create', 'edit', 'delete'];

export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', group: 'General', actions: ['view'] },
  { key: 'appointments', label: 'Appointments', group: 'General', actions: [...CRUD, 'export'] },
  { key: 'chat', label: 'Live Chat', group: 'General', actions: ['view', 'edit', 'delete'] },
  { key: 'pages', label: 'Pages & Sections', group: 'Website', actions: [...CRUD, 'publish'] },
  { key: 'menus', label: 'Menus', group: 'Website', actions: CRUD },
  { key: 'media', label: 'Media Library', group: 'Website', actions: ['view', 'create', 'delete'] },
  { key: 'doctors', label: 'Doctors', group: 'Hospital', actions: CRUD },
  { key: 'departments', label: 'Departments', group: 'Hospital', actions: CRUD },
  { key: 'services', label: 'Services', group: 'Hospital', actions: CRUD },
  { key: 'testimonials', label: 'Testimonials', group: 'Hospital', actions: CRUD },
  { key: 'faqs', label: 'FAQs', group: 'Hospital', actions: CRUD },
  { key: 'gallery', label: 'Gallery', group: 'Hospital', actions: CRUD },
  { key: 'directory', label: 'Phone Directory', group: 'Hospital', actions: CRUD },
  { key: 'blog', label: 'Blog Posts & Categories', group: 'Blog', actions: [...CRUD, 'publish'] },
  { key: 'comments', label: 'Blog Comments', group: 'Blog', actions: ['view', 'edit', 'delete'] },
  { key: 'users', label: 'Users', group: 'Administration', actions: CRUD },
  { key: 'roles', label: 'Roles & Permissions', group: 'Administration', actions: CRUD },
  { key: 'settings', label: 'Site Settings', group: 'Administration', actions: ['view', 'edit'] },
  { key: 'activity', label: 'Activity Log', group: 'Administration', actions: ['view'] }
];

export const ACTION_LABELS = { view: 'View', create: 'Create', edit: 'Edit', delete: 'Delete', publish: 'Publish', export: 'Export' };

export const ALL_PERMISSIONS = MODULES.flatMap((m) =>
  m.actions.map((a) => ({ module: m.key, action: a, slug: `${m.key}.${a}`, label: `${ACTION_LABELS[a]} ${m.label}` }))
);

export const SUPER_ADMIN_SLUG = 'super-admin';

const all = (mods) => ALL_PERMISSIONS.filter((p) => mods.includes(p.module)).map((p) => p.slug);

/** Default roles created on first setup (the super admin always gets everything). */
export const DEFAULT_ROLES = [
  { name: 'Super Admin', slug: SUPER_ADMIN_SLUG, color: '#d64545', is_system: 1,
    description: 'Full, unrestricted access. Cannot be edited or deleted.', permissions: ALL_PERMISSIONS.map((p) => p.slug) },
  { name: 'Administrator', slug: 'admin', color: '#12907a',
    description: 'Manages the whole website and hospital content, but not roles.',
    permissions: ALL_PERMISSIONS.filter((p) => p.module !== 'roles' && !(p.module === 'users' && p.action === 'delete')).map((p) => p.slug) },
  { name: 'Content Editor', slug: 'editor', color: '#6f42c1',
    description: 'Edits pages, sections, blog and hospital listings.',
    permissions: ['dashboard.view', ...all(['pages', 'media', 'doctors', 'departments', 'services', 'testimonials', 'faqs', 'gallery', 'blog', 'comments']), 'menus.view']
      .filter((s) => s !== 'pages.delete') },
  { name: 'Receptionist', slug: 'receptionist', color: '#0d6efd',
    description: 'Answers live chat, handles appointment requests and the phone directory.',
    permissions: ['dashboard.view', 'chat.view', 'chat.edit', 'appointments.view', 'appointments.create', 'appointments.edit', 'appointments.export', 'doctors.view', 'departments.view', 'directory.view', 'directory.edit'] }
];
