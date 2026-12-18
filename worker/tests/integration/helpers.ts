import { env, exports } from 'cloudflare:workers';
import { hashPassword } from '../../src/lib/crypto';

export const ADMIN = { id: 'u-admin', email: 'admin@hiimi.local', password: 'Admin2026x' };
export const USER = { id: 'u-user', email: 'khach@gmail.com', password: 'Khach2026x' };
export const USER2 = { id: 'u-user2', email: 'khac@gmail.com', password: 'Khac2026x' };
let seeded = false;

export async function seed(): Promise<void> {
  if (seeded) return;
  const stmts = [];
  for (const [u, role] of [[ADMIN, 'ADMIN'], [USER, 'USER'], [USER2, 'USER']] as const) {
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)').bind(u.id, u.email, u.email.split('@')[0], await hashPassword(u.password, 1000), role));
  }
  await env.DB.batch(stmts);
  seeded = true;
}

export async function product(slug: string, opts: { price?: number; quantity?: number; weight?: number; wholesalePrice?: number | null; wholesaleQty?: number | null; active?: boolean } = {}): Promise<string> {
  const id = `p-${slug}`;
  await env.DB.prepare(
    `INSERT INTO products (id, name, slug, price, quantity, description, category, images_json, is_active, wholesale_price, wholesale_qty, weight_gram)
     VALUES (?, ?, ?, ?, ?, 'Mô tả', 'Gấu bông', '["/img1.jpg"]', ?, ?, ?, ?)`,
  )
    .bind(id, `SP ${slug}`, slug, opts.price ?? 100000, opts.quantity ?? 10, opts.active === false ? 0 : 1, opts.wholesalePrice ?? null, opts.wholesaleQty ?? null, opts.weight ?? 200)
    .run();
  return id;
}

export interface Res<T = any> {
  status: number;
  body: T;
  cookie: string | null;
}

export async function call<T = any>(cookie: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res<T>> {
  const h: Record<string, string> = { origin: 'https://hiimi.test', ...headers };
  if (cookie) h.cookie = cookie;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    h['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await exports.default.fetch(new Request(`https://hiimi.test${path}`, { method, headers: h, body: payload }));
  const ct = res.headers.get('content-type') ?? '';
  const parsed = ct.includes('json') ? await res.json() : (await res.arrayBuffer(), null);
  const sc = res.headers.get('set-cookie');
  return { status: res.status, body: parsed as T, cookie: sc ? sc.split(';')[0] : null };
}

const cookies = new Map<string, string>();
export async function login(u: { email: string; password: string }): Promise<string> {
  const hit = cookies.get(u.email);
  if (hit) return hit;
  const r = await call(null, 'POST', '/api/auth/login', { email: u.email, password: u.password });
  if (r.status !== 200) throw new Error(`login ${u.email}: ${r.status} ${JSON.stringify(r.body)}`);
  cookies.set(u.email, r.cookie!);
  return r.cookie!;
}
export const forget = (email: string) => cookies.delete(email);

export async function as<T = any>(u: { email: string; password: string }, method: string, path: string, body?: unknown): Promise<Res<T>> {
  return call<T>(await login(u), method, path, body);
}

export const address = { provinceCode: '1', districtCode: '1', wardCode: '1', street: '12 Láng' };
export const orderBody = (items: { productId: string; qty: number }[], paymentMethod: 'COD' | 'BANK_TRANSFER' = 'COD') => ({
  items,
  shippingName: 'Nguyễn Thị Hoa',
  shippingPhone: '0912345678',
  shippingAddress: '12 Láng, Đống Đa, Hà Nội',
  addressParts: address,
  paymentMethod,
});

export async function stock(id: string): Promise<number> {
  return (await env.DB.prepare('SELECT quantity FROM products WHERE id = ?').bind(id).first<{ quantity: number }>())!.quantity;
}
export async function orderStatus(code: string): Promise<string> {
  return (await env.DB.prepare('SELECT status FROM orders WHERE code = ?').bind(code).first<{ status: string }>())!.status;
}
