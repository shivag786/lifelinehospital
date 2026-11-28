import { Router } from 'express';
import { query, one, hydrate, transaction } from './db.js';
import { requirePermission } from './middleware/auth.js';
import { badRequest, notFound, slugify, cleanHtml, logActivity, toBool } from './utils.js';

/**
 * Builds a REST router for a positioned content table.
 *
 * fields: { column: 'string' | 'text' | 'html' | 'int' | 'bool' | 'json' | 'date' | 'datetime' | 'slug' }
 * Every table is expected to have id, position, is_active, created_at, updated_at.
 */
export function crudRouter(def) {
  const {
    table, permission, label, fields, required = [], slugFrom, search = [], filters = {},
    orderBy = 'position ASC, id ASC', select = `${table}.*`, from = table, titleField = 'name',
    beforeSave, afterSave
  } = def;
  const json = Object.keys(fields).filter((k) => fields[k] === 'json');
  const bool = [...Object.keys(fields).filter((k) => fields[k] === 'bool'), 'is_active'];
  const router = Router();
  const P = (a) => requirePermission(`${permission}.${a}`);

  async function uniqueSlug(base, id) {
    let slug = slugify(base), n = 1;
    while (await one(`SELECT id FROM ${table} WHERE slug = ? AND id <> ?`, [slug, id || 0])) slug = `${slugify(base)}-${++n}`;
    return slug;
  }

  async function normalise(body, id, req) {
    const data = {};
    for (const [col, type] of Object.entries({ ...fields, is_active: 'bool' })) {
      if (body[col] === undefined) continue;
      let v = body[col];
      if (type === 'int') v = v === '' || v == null ? null : Number(v);
      else if (type === 'bool') v = toBool(v);
      else if (type === 'json') v = JSON.stringify(v ?? null);
      else if (type === 'html') v = cleanHtml(v);
      else if (type === 'date' || type === 'datetime') v = v ? String(v).replace('T', ' ').slice(0, type === 'date' ? 10 : 19) : null;
      else if (v != null) v = String(v).trim();
      data[col] = v;
    }
    if (fields.slug) {
      if (data.slug || (!id && slugFrom)) data.slug = await uniqueSlug(data.slug || body[slugFrom], id);
    }
    if (beforeSave) await beforeSave(data, { id, req, body });
    if (!id) {
      const missing = required.filter((k) => data[k] == null || data[k] === '');
      if (missing.length) throw badRequest(`Please fill in: ${missing.join(', ')}`);
    } else {
      const emptied = required.filter((k) => k in data && (data[k] == null || data[k] === ''));
      if (emptied.length) throw badRequest(`These fields cannot be empty: ${emptied.join(', ')}`);
    }
    return data;
  }

  const getById = async (id) => hydrate(await one(`SELECT ${select} FROM ${from} WHERE ${table}.id = ?`, [id]), { json, bool });

  router.get('/', P('view'), async (req, res) => {
    const where = [], params = [];
    if (req.query.q && search.length) {
      where.push(`(${search.map((c) => `${c} LIKE ?`).join(' OR ')})`);
      search.forEach(() => params.push(`%${req.query.q}%`));
    }
    for (const [key, type] of Object.entries({ ...filters, is_active: 'bool' })) {
      const v = req.query[key];
      if (v === undefined || v === '') continue;
      where.push(`${table}.${key} = ?`);
      params.push(type === 'bool' ? toBool(v) : v);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const limit = Math.min(Number(req.query.limit) || 500, 1000);
    const offset = (Math.max(Number(req.query.page) || 1, 1) - 1) * limit;
    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM ${from} ${whereSql}`, params);
    const rows = await query(`SELECT ${select} FROM ${from} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [...params, limit, offset]);
    res.json({ data: hydrate(rows, { json, bool }), total });
  });

  // Drag & drop: body { ids: [3, 1, 2] } -> position = index
  router.put('/reorder', P('edit'), async (req, res) => {
    const ids = (req.body.ids || []).map(Number).filter(Boolean);
    if (!ids.length) throw badRequest('ids are required');
    await transaction(async (conn) => {
      for (const [i, id] of ids.entries()) await conn.query(`UPDATE ${table} SET position = ? WHERE id = ?`, [i + 1, id]);
    });
    await logActivity(req, 'reorder', table, null, `Reordered ${ids.length} ${label.toLowerCase()} items`);
    res.json({ ok: true });
  });

  router.get('/:id', P('view'), async (req, res) => {
    const row = await getById(req.params.id);
    if (!row) throw notFound(`${label} not found`);
    res.json(row);
  });

  router.post('/', P('create'), async (req, res) => {
    const data = await normalise(req.body, null, req);
    const [{ maxPos }] = await query(`SELECT COALESCE(MAX(position), 0) AS maxPos FROM ${table}`);
    data.position = data.position ?? maxPos + 1;
    const result = await query(`INSERT INTO ${table} SET ?`, [data]);
    const row = await getById(result.insertId);
    if (afterSave) await afterSave(row, req);
    await logActivity(req, 'create', table, row.id, `Created ${label.toLowerCase()} "${row[titleField] ?? row.id}"`);
    res.status(201).json(row);
  });

  router.put('/:id', P('edit'), async (req, res) => {
    const existing = await getById(req.params.id);
    if (!existing) throw notFound(`${label} not found`);
    const data = await normalise(req.body, existing.id, req);
    if (Object.keys(data).length) await query(`UPDATE ${table} SET ? WHERE id = ?`, [data, existing.id]);
    const row = await getById(existing.id);
    if (afterSave) await afterSave(row, req);
    await logActivity(req, 'update', table, row.id, `Updated ${label.toLowerCase()} "${row[titleField] ?? row.id}"`);
    res.json(row);
  });

  // Quick toggle from list view, e.g. { field: 'is_active', value: false }
  router.patch('/:id/toggle', P('edit'), async (req, res) => {
    const { field, value } = req.body;
    if (!bool.includes(field)) throw badRequest('Field cannot be toggled');
    await query(`UPDATE ${table} SET ${field} = ? WHERE id = ?`, [toBool(value), req.params.id]);
    const row = await getById(req.params.id);
    await logActivity(req, 'update', table, row?.id, `Set ${field} = ${!!toBool(value)} on "${row?.[titleField]}"`);
    res.json(row);
  });

  router.delete('/:id', P('delete'), async (req, res) => {
    const existing = await getById(req.params.id);
    if (!existing) throw notFound(`${label} not found`);
    await query(`DELETE FROM ${table} WHERE id = ?`, [existing.id]);
    await logActivity(req, 'delete', table, existing.id, `Deleted ${label.toLowerCase()} "${existing[titleField] ?? existing.id}"`);
    res.json({ ok: true });
  });

  return router;
}
