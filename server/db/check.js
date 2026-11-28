/*
 * Diagnostics for the server:  npm run db:check
 * Shows which database settings are being used (password hidden), tests the connection and lists what is missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, SERVER_ROOT } from '../src/config.js';

const envFile = path.join(SERVER_ROOT, '.env');
console.log(`Node ${process.version}`);
console.log(`.env file: ${fs.existsSync(envFile) ? envFile : `NOT FOUND (${envFile})`}`);
console.log(`NODE_ENV=${process.env.NODE_ENV || '(not set)'}  SITE_URL=${process.env.SITE_URL || '(not set)'}`);
const { password, ...shown } = config.db;
console.log('Database settings:', { ...shown, password: password ? `(set, ${password.length} chars)` : '(EMPTY)' });

try {
  const db = await mysql.createConnection({ ...config.db, charset: 'utf8mb4' });
  console.log('✓ Connected to MySQL');
  const tables = (await db.query('SHOW TABLES'))[0].map((r) => Object.values(r)[0]);
  const need = ['pages', 'blog_posts', 'settings', 'chat_conversations', 'chat_messages', 'chat_agents'];
  for (const t of need) console.log(`${tables.includes(t) ? '✓' : '✗'} table ${t}`);
  if (tables.includes('blog_posts')) {
    const [[b]] = await db.query('SELECT COUNT(*) AS n FROM blog_posts');
    console.log(`  blog posts: ${b.n}`);
  }
  if (tables.includes('settings')) {
    const [rows] = await db.query("SELECT `value` FROM settings WHERE `key` = '_migrations'");
    console.log(`  one-time updates applied: ${rows[0]?.value || 'none yet'}`);
  }
  await db.end();
  if (!need.every((t) => tables.includes(t))) console.log('\n→ Tables are missing: run "npm run db:setup" (or restart the app with DB_AUTO_SETUP=true).');
} catch (err) {
  console.log(`✗ Cannot connect: ${err.code || ''} ${err.message}`);
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.log('→ Wrong DB_USER / DB_PASSWORD. Copy them exactly from hPanel → Databases.');
  else if (err.code === 'ER_BAD_DB_ERROR') console.log('→ DB_NAME does not exist. Use the full name from hPanel (e.g. u123456789_lifeline).');
  else if (['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'].includes(err.code)) console.log('→ Wrong DB_HOST. On Hostinger it is usually "localhost" (see hPanel → Databases).');
  if (!fs.existsSync(envFile)) console.log('→ Variables set in the hPanel Node.js screen are NOT visible in SSH. Create server/.env (copy server/.env.example).');
  process.exitCode = 1;
}
