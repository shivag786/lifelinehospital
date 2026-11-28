import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { one, query } from '../db.js';
import { HttpError } from '../utils.js';
import { SUPER_ADMIN_SLUG } from '../permissions.js';

export const COOKIE = 'll_admin';

export function signToken(user) {
  return jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: config.jwtExpires });
}

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: config.isProd,
  path: '/',
  maxAge: 12 * 60 * 60 * 1000
});

/** Load the user + their permission slugs. Fresh on every request so role changes apply immediately. */
export async function loadUser(id) {
  const user = await one(
    `SELECT u.id, u.name, u.email, u.phone, u.avatar, u.is_active, u.role_id, u.last_login_at,
            r.name AS role_name, r.slug AS role_slug, r.color AS role_color
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`, [id]);
  if (!user || !user.is_active) return null;
  const perms = await query(
    `SELECT p.slug FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?`, [user.role_id]);
  user.is_super_admin = user.role_slug === SUPER_ADMIN_SLUG;
  user.permissions = perms.map((p) => p.slug);
  delete user.is_active;
  return user;
}

export async function authenticate(req, _res, next) {
  const header = req.headers.authorization;
  const token = req.cookies?.[COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) throw new HttpError(401, 'Please sign in');
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  const user = await loadUser(payload.sub);
  if (!user) throw new HttpError(401, 'Account is disabled or no longer exists');
  req.user = user;
  next();
}

export const can = (user, slug) => !!user && (user.is_super_admin || user.permissions.includes(slug));

/** Route guard: requires at least one of the listed permissions. */
export const requirePermission = (...slugs) => (req, _res, next) => {
  if (slugs.some((s) => can(req.user, s))) return next();
  throw new HttpError(403, "You don't have permission to do this");
};

export const requireSuperAdmin = (req, _res, next) => {
  if (req.user?.is_super_admin) return next();
  throw new HttpError(403, 'Only the Super Admin can do this');
};
