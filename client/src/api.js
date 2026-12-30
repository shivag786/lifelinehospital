import { localize } from './i18n.js';

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/public${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  // In Hindi mode the English text from the database is swapped for its translation (see i18n.js).
  return localize(data);
}

export const track = (path) => api('/track', { method: 'POST', body: { path } }).catch(() => {});
