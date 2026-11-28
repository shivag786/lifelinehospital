import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  dateStrings: true,
  decimalNumbers: true
});

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

export async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export function parseJson(value, fallback = null) {
  if (value == null || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

/** Parse the given JSON columns and cast TINYINT flags to booleans on each row. */
export function hydrate(rows, { json = [], bool = [] } = {}) {
  const fix = (row) => {
    if (!row) return row;
    for (const k of json) if (k in row) row[k] = parseJson(row[k], k.endsWith('s') ? [] : {});
    for (const k of bool) if (k in row) row[k] = !!row[k];
    return row;
  };
  return Array.isArray(rows) ? rows.map(fix) : fix(rows);
}
