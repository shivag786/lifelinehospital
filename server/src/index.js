import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config, SERVER_ROOT } from './config.js';
import { pool } from './db.js';
import { authenticate } from './middleware/auth.js';
import { HttpError } from './utils.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import resourceRoutes from './routes/admin/resources.js';
import pageRoutes from './routes/admin/pages.js';
import accessRoutes from './routes/admin/access.js';
import siteRoutes from './routes/admin/site.js';
import { seoRedirects, renderSpa, robots, sitemap, adsTxt, siteUrl } from './seo.js';
import { publicChat, adminChat } from './routes/chat.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  // The site embeds Google Maps, YouTube, CDN fonts/scripts and wa.me links; a strict CSP is left to the hosting layer.
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  // With the admin on its own subdomain, its live page preview frames the main site, so framing is allowed for that host only (below).
  frameguard: config.adminHost ? false : undefined
}));
if (config.adminHost) {
  app.use((_req, res, next) => { res.set('Content-Security-Policy', `frame-ancestors 'self' https://${config.adminHost}`); next(); });
}
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// ---------- API ----------
app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/public/chat', publicChat);
app.use('/api/public', publicRoutes);
const admin = express.Router();
admin.use(authenticate);
admin.use('/pages', pageRoutes);
admin.use('/chat', adminChat);
admin.use('/', accessRoutes);
admin.use('/', siteRoutes);
admin.use('/', resourceRoutes);
app.use('/api/admin', admin);
app.use('/api', (_req, _res) => { throw new HttpError(404, 'API route not found'); });

// ---------- Static files ----------
const longCache = { maxAge: '30d', immutable: false };
// CSS/JS under /assets have no hashed names, so browsers must re-check them (ETag) or they keep old versions for weeks.
const revalidateCode = (res, file) => { if (/\.(css|js)$/i.test(file)) res.set('Cache-Control', 'no-cache'); };
app.use('/assets', express.static(config.legacyAssetsDir, { ...longCache, setHeaders: revalidateCode }));
app.use('/uploads', express.static(config.uploadDir, { ...longCache, setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));

// Old static-site URLs -> new routes (keeps Google links and bookmarks working)
const LEGACY = { 'index': '/', 'about': '/about', 'departments': '/departments', 'services': '/services', 'doctors': '/doctors', 'blog': '/blog', 'contact': '/contact' };
app.get(/^\/([a-z0-9-]+)\.html$/, (req, res, next) => {
  const name = req.params[0];
  const target = LEGACY[name] || (name.startsWith('service-') && `/services/${name.slice(8)}`) || (name.startsWith('blog-') && `/blog/${name.slice(5)}`);
  if (!target) return next();
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.redirect(301, target + qs);
});

// ---------- Admin on its own subdomain (ADMIN_HOST) ----------
// admin.example.com/login is served as /admin/login internally; example.com/admin/... redirects to the subdomain.
// /api, /assets and /uploads work on both hosts (same server, database and uploads folder).
if (config.adminHost) {
  const shared = /^\/(api|assets|uploads|admin\/static)(\/|$)/;
  app.use((req, res, next) => {
    const onAdminHost = req.hostname?.toLowerCase() === config.adminHost;
    const isAdminPath = /^\/admin(\/|$)/.test(req.path);
    if (!onAdminHost) {
      if (!isAdminPath || req.path.startsWith('/admin/static/')) return next();
      const rest = req.originalUrl.slice('/admin'.length);
      return res.redirect(301, `https://${config.adminHost}${rest.startsWith('/') ? rest : `/${rest}`}`);
    }
    if (shared.test(req.path)) return next();
    if (req.path === '/robots.txt') return res.type('text/plain').send('User-agent: *\nDisallow: /\n');
    if (isAdminPath) { // old bookmarks: admin.example.com/admin/x -> admin.example.com/x
      const rest = req.originalUrl.slice('/admin'.length);
      return res.redirect(301, rest.startsWith('/') ? rest : `/${rest}`);
    }
    req.url = `/admin${req.url}`;
    next();
  });
}

// ---------- SEO: old WordPress URLs, trailing slashes, robots.txt, sitemap.xml ----------
app.use(seoRedirects);
app.get('/robots.txt', robots);
app.get('/sitemap.xml', sitemap);
app.get('/ads.txt', adsTxt);

function spa(prefix, dist) {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(prefix, (_req, res) => res.status(503).send(`<p style="font-family:sans-serif">Build missing for <b>${prefix}</b>. Run <code>npm run build</code> in the project root, or use <code>npm run dev</code>.</p>`));
    return;
  }
  // Only Vite's hashed files in /static can be cached for long; others (e.g. /chatbot.js) are re-checked every visit.
  app.use(prefix, express.static(dist, { index: false, maxAge: '7d',
    setHeaders: (res, file) => { if (!/[\\/]static[\\/]/.test(file)) res.set('Cache-Control', 'no-cache'); } }));
  // The public site gets its SEO tags written into the HTML on the server; the admin is never indexed.
  const indexFile = path.join(dist, 'index.html');
  app.use(prefix, (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (prefix === '/') return renderSpa(req, res, indexFile).catch(next);
    res.set('X-Robots-Tag', 'noindex, nofollow');
    if (!config.adminHost) return res.sendFile(indexFile);
    // On the admin subdomain, tell the admin where the public website lives (for "View website" links and the preview).
    const html = fs.readFileSync(indexFile, 'utf8').replace('</head>',
      `<script>window.__SITE_URL__=${JSON.stringify(siteUrl())};</script>\n</head>`);
    res.set('Cache-Control', 'no-cache').type('html').send(html);
  });
}
spa('/admin', config.adminDist);
spa('/', config.clientDist);

// ---------- Errors ----------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') err = new HttpError(400, 'File is too large (max 8 MB)');
  if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Invalid JSON body');
  if (err.code === 'ER_DUP_ENTRY') err = new HttpError(409, 'A record with the same unique value already exists');
  const status = err.status || 500;
  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(status).json({ error: status >= 500 && config.isProd ? 'Something went wrong' : err.message, details: err.details });
});

// DB_AUTO_SETUP=true: create tables / seed / sync permissions on start (idempotent). Useful on hosts without SSH.
if (process.env.DB_AUTO_SETUP === 'true') {
  try {
    execFileSync(process.execPath, [path.join(SERVER_ROOT, 'db', 'setup.js')], { stdio: 'inherit' });
  } catch {
    console.error('[setup] Database setup failed. Check the DB_* environment variables.');
  }
}

app.listen(config.port, () => {
  console.log(`Lifeline server running on http://localhost:${config.port}  (admin: /admin, API: /api)`);
});
