let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: form || (body ? JSON.stringify(body) : undefined)
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login')) onUnauthorized();
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
  upload: (p, files) => {
    const form = new FormData();
    [...files].forEach((f) => form.append('files', f));
    return request(p, { method: 'POST', form });
  }
};

/** Admin resource endpoints live under /api/admin. */
export const admin = {
  get: (p) => api.get(`/admin${p}`),
  post: (p, b) => api.post(`/admin${p}`, b),
  put: (p, b) => api.put(`/admin${p}`, b),
  patch: (p, b) => api.patch(`/admin${p}`, b),
  del: (p) => api.del(`/admin${p}`),
  upload: (files) => api.upload('/admin/media', files)
};
