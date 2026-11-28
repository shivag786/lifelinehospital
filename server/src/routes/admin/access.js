import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, one, hydrate, transaction } from '../../db.js';
import { requirePermission } from '../../middleware/auth.js';
import { badRequest, notFound, HttpError, slugify, logActivity, toBool } from '../../utils.js';
import { MODULES, ACTION_LABELS, SUPER_ADMIN_SLUG } from '../../permissions.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- Permission catalogue (for the matrix UI) ----------
router.get('/permissions', requirePermission('roles.view', 'users.view'), async (_req, res) => {
  res.json({ modules: MODULES, actions: ACTION_LABELS });
});

// ---------- Roles ----------
async function roleWithPerms(id) {
  const role = hydrate(await one(
    'SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS user_count FROM roles r WHERE r.id = ?', [id]), { bool: ['is_system'] });
  if (!role) return null;
  role.permissions = (await query(
    'SELECT p.slug FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?', [id])).map((p) => p.slug);
  return role;
}

async function savePermissions(conn, roleId, slugs) {
  await conn.query('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
  if (!slugs.length) return;
  const [perms] = await conn.query('SELECT id FROM permissions WHERE slug IN (?)', [slugs]);
  if (perms.length) await conn.query('INSERT INTO role_permissions (role_id, permission_id) VALUES ?', [perms.map((p) => [roleId, p.id])]);
}

router.get('/roles', requirePermission('roles.view', 'users.view'), async (_req, res) => {
  const roles = await query('SELECT id FROM roles ORDER BY is_system DESC, id');
  res.json({ data: await Promise.all(roles.map((r) => roleWithPerms(r.id))) });
});

router.post('/roles', requirePermission('roles.create'), async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw badRequest('Role name is required');
  const slug = slugify(name);
  if (await one('SELECT id FROM roles WHERE slug = ?', [slug])) throw badRequest('A role with this name already exists');
  const id = await transaction(async (c) => {
    const [r] = await c.query('INSERT INTO roles (name, slug, description, color) VALUES (?,?,?,?)',
      [name, slug, req.body.description || '', req.body.color || '#12907a']);
    await savePermissions(c, r.insertId, req.body.permissions || []);
    return r.insertId;
  });
  await logActivity(req, 'create', 'roles', id, `Created role "${name}"`);
  res.status(201).json(await roleWithPerms(id));
});

router.put('/roles/:id', requirePermission('roles.edit'), async (req, res) => {
  const role = await one('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (!role) throw notFound('Role not found');
  if (role.slug === SUPER_ADMIN_SLUG) throw badRequest('The Super Admin role always has every permission and cannot be changed');
  if (role.id === req.user.role_id && !req.user.is_super_admin) throw badRequest('You cannot change the permissions of your own role');
  await transaction(async (c) => {
    const data = {};
    if (req.body.name) data.name = String(req.body.name).trim();
    if (req.body.description !== undefined) data.description = req.body.description;
    if (req.body.color) data.color = req.body.color;
    if (Object.keys(data).length) await c.query('UPDATE roles SET ? WHERE id = ?', [data, role.id]);
    if (Array.isArray(req.body.permissions)) await savePermissions(c, role.id, req.body.permissions);
  });
  await logActivity(req, 'update', 'roles', role.id, `Updated role "${req.body.name || role.name}" (${(req.body.permissions || []).length} permissions)`);
  res.json(await roleWithPerms(role.id));
});

router.delete('/roles/:id', requirePermission('roles.delete'), async (req, res) => {
  const role = await roleWithPerms(req.params.id);
  if (!role) throw notFound('Role not found');
  if (role.is_system) throw badRequest('Built-in roles cannot be deleted');
  if (role.user_count > 0) throw badRequest(`Move the ${role.user_count} user(s) with this role to another role first`);
  await query('DELETE FROM roles WHERE id = ?', [role.id]);
  await logActivity(req, 'delete', 'roles', role.id, `Deleted role "${role.name}"`);
  res.json({ ok: true });
});

// ---------- Users ----------
const USER_SELECT = `SELECT u.id, u.name, u.email, u.phone, u.avatar, u.is_active, u.role_id, u.last_login_at, u.created_at,
  r.name AS role_name, r.slug AS role_slug, r.color AS role_color FROM users u JOIN roles r ON r.id = u.role_id`;

async function guardSuperAdmin(req, targetRoleId, targetUser) {
  const role = targetRoleId ? await one('SELECT slug FROM roles WHERE id = ?', [targetRoleId]) : null;
  if (targetRoleId && !role) throw badRequest('Selected role does not exist');
  const touchesSuper = role?.slug === SUPER_ADMIN_SLUG || targetUser?.role_slug === SUPER_ADMIN_SLUG;
  if (touchesSuper && !req.user.is_super_admin) throw new HttpError(403, 'Only the Super Admin can manage Super Admin accounts');
}

async function superAdminCount() {
  const [{ n }] = await query(`SELECT COUNT(*) AS n FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = ? AND u.is_active = 1`, [SUPER_ADMIN_SLUG]);
  return n;
}

router.get('/users', requirePermission('users.view'), async (req, res) => {
  const where = [], params = [];
  if (req.query.q) { where.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  if (req.query.role_id) { where.push('u.role_id = ?'); params.push(req.query.role_id); }
  const rows = await query(`${USER_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.id`, params);
  res.json({ data: hydrate(rows, { bool: ['is_active'] }) });
});

router.post('/users', requirePermission('users.create'), async (req, res) => {
  const { name, email, password, role_id, phone } = req.body;
  if (!name || !email || !role_id) throw badRequest('Name, email and role are required');
  if (!EMAIL_RE.test(email)) throw badRequest('Please enter a valid email');
  if (!password || String(password).length < 8) throw badRequest('Password must be at least 8 characters');
  await guardSuperAdmin(req, role_id);
  if (await one('SELECT id FROM users WHERE email = ?', [email.toLowerCase()])) throw badRequest('This email is already in use');
  const r = await query('INSERT INTO users (name, email, phone, password_hash, role_id, is_active) VALUES (?,?,?,?,?,?)',
    [name.trim(), email.toLowerCase().trim(), phone || null, await bcrypt.hash(String(password), 10), role_id, toBool(req.body.is_active ?? true)]);
  await logActivity(req, 'create', 'users', r.insertId, `Created user ${email}`);
  res.status(201).json(hydrate(await one(`${USER_SELECT} WHERE u.id = ?`, [r.insertId]), { bool: ['is_active'] }));
});

router.put('/users/:id', requirePermission('users.edit'), async (req, res) => {
  const user = await one(`${USER_SELECT} WHERE u.id = ?`, [req.params.id]);
  if (!user) throw notFound('User not found');
  await guardSuperAdmin(req, req.body.role_id, user);
  const data = {};
  if (req.body.name) data.name = String(req.body.name).trim();
  if (req.body.phone !== undefined) data.phone = req.body.phone || null;
  if (req.body.email) {
    if (!EMAIL_RE.test(req.body.email)) throw badRequest('Please enter a valid email');
    if (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [req.body.email.toLowerCase(), user.id])) throw badRequest('This email is already in use');
    data.email = req.body.email.toLowerCase().trim();
  }
  if (req.body.role_id) data.role_id = Number(req.body.role_id);
  if (req.body.is_active !== undefined) data.is_active = toBool(req.body.is_active);
  if (req.body.password) {
    if (String(req.body.password).length < 8) throw badRequest('Password must be at least 8 characters');
    data.password_hash = await bcrypt.hash(String(req.body.password), 10);
  }
  const losingSuper = user.role_slug === SUPER_ADMIN_SLUG && ((data.role_id && data.role_id !== user.role_id) || data.is_active === 0);
  if (losingSuper && (await superAdminCount()) <= 1) throw badRequest('There must always be at least one active Super Admin');
  if (user.id === req.user.id && data.is_active === 0) throw badRequest('You cannot disable your own account');
  if (Object.keys(data).length) await query('UPDATE users SET ? WHERE id = ?', [data, user.id]);
  await logActivity(req, 'update', 'users', user.id, `Updated user ${data.email || user.email}`);
  res.json(hydrate(await one(`${USER_SELECT} WHERE u.id = ?`, [user.id]), { bool: ['is_active'] }));
});

router.delete('/users/:id', requirePermission('users.delete'), async (req, res) => {
  const user = await one(`${USER_SELECT} WHERE u.id = ?`, [req.params.id]);
  if (!user) throw notFound('User not found');
  if (user.id === req.user.id) throw badRequest('You cannot delete your own account');
  await guardSuperAdmin(req, null, user);
  if (user.role_slug === SUPER_ADMIN_SLUG && (await superAdminCount()) <= 1) throw badRequest('There must always be at least one Super Admin');
  await query('DELETE FROM users WHERE id = ?', [user.id]);
  await logActivity(req, 'delete', 'users', user.id, `Deleted user ${user.email}`);
  res.json({ ok: true });
});

export default router;
