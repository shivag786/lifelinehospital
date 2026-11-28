import sanitizeHtml from 'sanitize-html';
import { query } from './db.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const notFound = (msg = 'Not found') => new HttpError(404, msg);

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9ऀ-ॿ]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150) || 'item';
}

/** Allow rich formatting for admin-authored HTML while stripping scripts and event handlers. */
export function cleanHtml(html) {
  return sanitizeHtml(html || '', {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'span', 'figure', 'figcaption', 'iframe', 'u', 's']),
    allowedAttributes: {
      '*': ['class', 'id', 'style', 'lang', 'dir'],
      a: ['href', 'name', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      iframe: ['src', 'width', 'height', 'title', 'allowfullscreen', 'loading']
    },
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'maps.google.com', 'www.google.com'],
    allowedSchemes: ['http', 'https', 'mailto', 'tel']
  });
}

/** Recursively sanitise any string fields named like *html / content inside section settings. */
export function cleanSettings(value, key = '') {
  if (Array.isArray(value)) return value.map((v) => cleanSettings(v, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cleanSettings(v, k)]));
  }
  if (typeof value === 'string' && /html$|^body$|^content$/i.test(key)) return cleanHtml(value);
  return value;
}

export async function logActivity(req, action, entity, entityId, description) {
  try {
    await query('INSERT INTO activity_logs (user_id, action, entity, entity_id, description) VALUES (?,?,?,?,?)',
      [req.user?.id || null, action, entity, entityId || null, (description || '').slice(0, 255)]);
  } catch (err) {
    console.error('activity log failed', err.message);
  }
}

export const toBool = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);

export function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
}
