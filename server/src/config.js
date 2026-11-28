import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env'), quiet: true });

const env = process.env;
export const config = {
  port: Number(env.PORT || 5000),
  isProd: env.NODE_ENV === 'production',
  jwtSecret: env.JWT_SECRET || 'change-this-secret-in-production',
  jwtExpires: env.JWT_EXPIRES || '12h',
  db: {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'lifeline_hospital'
  },
  admin: {
    name: env.ADMIN_NAME || 'Super Admin',
    email: env.ADMIN_EMAIL || 'admin@lifelinehospital.in',
    password: env.ADMIN_PASSWORD || 'Admin@12345'
  },
  // Optional: serve the admin panel at the root of its own subdomain, e.g. admin.lifelinesuperspecialityhospital.com.
  // Empty = admin stays at /admin on the main domain.
  adminHost: String(env.ADMIN_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  uploadDir: path.join(SERVER_ROOT, 'uploads'),
  legacyAssetsDir: path.join(PROJECT_ROOT, 'assets'),
  clientDist: path.join(PROJECT_ROOT, 'client', 'dist'),
  adminDist: path.join(PROJECT_ROOT, 'admin', 'dist')
};

if (config.isProd && config.jwtSecret === 'change-this-secret-in-production') {
  console.warn('[warn] JWT_SECRET is not set. Set it in server/.env before going live.');
}
