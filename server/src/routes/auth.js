import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { one, query } from '../db.js';
import { authenticate, signToken, loadUser, COOKIE, cookieOptions } from '../middleware/auth.js';
import { badRequest, HttpError, logActivity } from '../utils.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again in 15 minutes.' }
});

router.post('/login', loginLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw badRequest('Email and password are required');
  const row = await one('SELECT id, password_hash, is_active FROM users WHERE email = ?', [email]);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) throw new HttpError(401, 'Incorrect email or password');
  if (!row.is_active) throw new HttpError(403, 'This account has been disabled');
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [row.id]);
  const user = await loadUser(row.id);
  req.user = user;
  await logActivity(req, 'login', 'users', user.id, `${user.name} signed in`);
  res.cookie(COOKIE, signToken(user), cookieOptions());
  res.json({ user });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.put('/profile', authenticate, async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw badRequest('Name is required');
  await query('UPDATE users SET name = ?, phone = ?, avatar = ? WHERE id = ?',
    [name, req.body.phone || null, req.body.avatar || null, req.user.id]);
  res.json({ user: await loadUser(req.user.id) });
});

router.put('/password', authenticate, async (req, res) => {
  const { current, next } = req.body;
  if (!next || String(next).length < 8) throw badRequest('New password must be at least 8 characters');
  const row = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(String(current || ''), row.password_hash))) throw badRequest('Current password is incorrect');
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(next), 10), req.user.id]);
  await logActivity(req, 'update', 'users', req.user.id, 'Changed own password');
  res.json({ ok: true });
});

export default router;
