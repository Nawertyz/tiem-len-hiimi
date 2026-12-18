/** Public product images stored in D1. */
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { first } from '../lib/db';
import { notFound } from '../lib/http';

export const files = new Hono<AppEnv>();

files.get('/files/products/:name', async (c) => {
  const row = await first<{ content_type: string; sha256: string; data: ArrayBuffer | number[] }>(
    c.env,
    'SELECT content_type, sha256, data FROM files WHERE path = ?',
    `products/${c.req.param('name')}`,
  );
  if (!row) throw notFound();
  const etag = `"${row.sha256}"`;
  const headers = { 'Content-Type': row.content_type, 'Cache-Control': 'public, max-age=31536000, immutable', ETag: etag, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" };
  if (c.req.header('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(row.data as ArrayBuffer), { headers });
});
