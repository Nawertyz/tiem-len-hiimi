#!/usr/bin/env node
/**
 * Moves legacy images from public/uploads (written to the server disk by the old /api/upload) into D1 through
 * the admin upload API, then writes the SQL that repoints products.images_json and order_items.image_snapshot.
 *   HIIMI_EMAIL=… HIIMI_PASSWORD=… node scripts/migration/upload-legacy-images.mjs \
 *     --api https://<worker> --dir ../public/uploads --refs migration.report.json --out rewrite-images.sql
 * Files over 1.9 MB or of another type are NOT uploaded; they are listed so they can be re-saved (or kept
 * as static assets under /uploads, which Workers Static Assets can serve unchanged).
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const API = String(args.api).replace(/\/$/, '');
const refs = JSON.parse(readFileSync(args.refs, 'utf8')).legacyUploadRefs ?? [];
let cookie = '';
const login = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: API }, body: JSON.stringify({ email: process.env.HIIMI_EMAIL, password: process.env.HIIMI_PASSWORD }) });
if (!login.ok) throw new Error(`login failed ${login.status}`);
cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
const map = {}, skipped = [];
const q = (s) => `'${s.replace(/'/g, "''")}'`;
for (const ref of refs) {
  const file = path.join(args.dir, ref.replace(/^\/uploads\//, ''));
  if (!existsSync(file)) { skipped.push({ ref, reason: 'missing on disk' }); continue; }
  if (statSync(file).size > 1_900_000) { skipped.push({ ref, reason: 'larger than 1.9 MB' }); continue; }
  const form = new FormData();
  form.append('file', new Blob([readFileSync(file)]), path.basename(file));
  const r = await fetch(`${API}/api/upload`, { method: 'POST', headers: { cookie, origin: API }, body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) { skipped.push({ ref, reason: j.message ?? `HTTP ${r.status}` }); continue; }
  map[ref] = j.url;
}
const sql = Object.entries(map).flatMap(([from, to]) => [
  `UPDATE products SET images_json = replace(images_json, ${q(JSON.stringify(from))}, ${q(JSON.stringify(to))}) WHERE instr(images_json, ${q(JSON.stringify(from))}) > 0;`,
  `UPDATE order_items SET image_snapshot = ${q(to)} WHERE image_snapshot = ${q(from)};`,
]);
writeFileSync(args.out, sql.join('\n') + '\n');
writeFileSync(args.out.replace(/\.sql$/, '') + '.map.json', JSON.stringify({ uploaded: map, skipped }, null, 2));
console.log(JSON.stringify({ uploaded: Object.keys(map).length, skipped }, null, 2));
process.exit(skipped.length ? 1 : 0);
