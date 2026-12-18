#!/usr/bin/env node
/** Local latency smoke benchmark (wrangler dev + local D1). Not a production SLA: real numbers come from the edge. */
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
const N = Number(process.argv[3] ?? 200);
const q = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];
const cookieOf = (r) => (r.headers.get('set-cookie') ?? '').split(';')[0];
const login = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ email: process.env.HIIMI_EMAIL, password: process.env.HIIMI_PASSWORD }) });
const admin = cookieOf(login);
const cases = [
  ['GET /api/products', '/api/products', {}],
  ['GET /api/products?q=len', '/api/products?q=len', {}],
  ['GET /api/products/:slug', '/api/products/gau-bong-moc-len-teddy', {}],
  ['GET /api/site', '/api/site', {}],
  ['GET /api/admin/orders (admin)', '/api/admin/orders?tab=done', { cookie: admin }],
  ['GET /api/admin/reports (admin)', '/api/admin/reports', { cookie: admin }],
  ['GET / (SPA shell, static asset)', '/', {}],
];
const out = [];
for (const [name, path, headers] of cases) {
  const t = [];
  let errors = 0;
  for (let i = 0; i < N; i++) {
    const s = performance.now();
    const r = await fetch(BASE + path, { headers });
    await r.arrayBuffer();
    if (!r.ok) errors++;
    t.push(performance.now() - s);
  }
  out.push({ name, n: N, p50: +q(t, 0.5).toFixed(1), p95: +q(t, 0.95).toFixed(1), max: +Math.max(...t).toFixed(1), errors });
}
const lt = [];
for (let i = 0; i < 20; i++) {
  const s = performance.now();
  await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ email: process.env.HIIMI_EMAIL, password: process.env.HIIMI_PASSWORD }) });
  lt.push(performance.now() - s);
}
out.push({ name: 'POST /api/auth/login (PBKDF2 20k)', n: 20, p50: +q(lt, 0.5).toFixed(1), p95: +q(lt, 0.95).toFixed(1), max: +Math.max(...lt).toFixed(1), errors: 0 });
console.table(out);
console.log(JSON.stringify(out));
