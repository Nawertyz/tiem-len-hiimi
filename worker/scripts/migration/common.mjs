/** Shared helpers for the Prisma-SQLite → D1 migration (Node ≥ 22.5, uses node:sqlite; read-only on the source). */
import { DatabaseSync } from 'node:sqlite';

export const openReadOnly = (file) => new DatabaseSync(file, { readOnly: true });

/** Prisma (SQLite) stores DateTime as integer ms; rows written by CURRENT_TIMESTAMP defaults are 'YYYY-MM-DD HH:MM:SS' UTC text. */
export function toIso(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' || typeof v === 'bigint' || /^\d{10,}$/.test(String(v))) {
    const n = Number(v);
    const d = new Date(n < 1e11 ? n * 1000 : n);
    if (Number.isNaN(d.getTime())) throw new Error(`invalid timestamp ${v}`);
    return d.toISOString();
  }
  const s = String(v).trim();
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s) ? s.replace(' ', 'T') + 'Z' : s);
  if (Number.isNaN(d.getTime())) throw new Error(`invalid datetime ${JSON.stringify(v)}`);
  return d.toISOString();
}

export const bool01 = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);

export function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'bigint') {
    if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`non-finite number ${v}`);
    return String(v);
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

export const insert = (table, row) => {
  const cols = Object.keys(row);
  return `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => sqlValue(row[c])).join(', ')});`;
};

export const tableExists = (db, name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name);
export const columns = (db, table) => new Set(db.prepare(`PRAGMA table_info("${table}")`).all().map((c) => c.name));
