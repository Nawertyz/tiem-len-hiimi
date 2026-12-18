/** Public storefront API: products, site content, payment config, locations, shipping quote, contact. */
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { all, first, rateLimited } from '../lib/db';
import { bad, HttpError, notFound, readJson } from '../lib/http';
import * as shape from '../lib/shape';
import { contactMail, sendMail } from '../services/email';
import { shippingFee } from '../services/shipping';
import { getSite } from '../services/site';
import { getUnitPrice } from '../../../src/lib/pricing';

export const pub = new Hono<AppEnv>();

pub.get('/products', async (c) => {
  const q = (c.req.query('q') ?? '').trim().slice(0, 100);
  const category = (c.req.query('category') ?? '').trim();
  const sort = c.req.query('sort') ?? 'new';
  const order = sort === 'price_asc' ? 'price ASC, created_at DESC' : sort === 'price_desc' ? 'price DESC, created_at DESC' : 'created_at DESC';
  const ids = (c.req.query('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 50);
  const where = ['is_active = 1'];
  const params: unknown[] = [];
  if (q) {
    // LIKE with escaped wildcards (Prisma `contains` semantics).
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push("(name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (ids.length) {
    where.push('id IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(ids));
  }
  const limit = Math.min(Number(c.req.query('limit') ?? 500) || 500, 500);
  const rows = await all(c.env, `SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ?`, ...params, limit);
  return c.json(rows.map(shape.publicProduct));
});

pub.get('/products/:slug', async (c) => {
  const p = await first(c.env, 'SELECT * FROM products WHERE slug = ?', c.req.param('slug'));
  if (!p) throw notFound('Không tìm thấy sản phẩm.');
  return c.json(shape.publicProduct(p));
});

pub.get('/categories', async (c) => {
  const rows = await all<{ category: string }>(c.env, 'SELECT DISTINCT category FROM products ORDER BY category');
  return c.json(rows.map((r) => r.category));
});

pub.get('/site', async (c) => c.json(await getSite(c.env)));

/** Payment details shown on the deposit page (were NEXT_PUBLIC_* build variables). */
pub.get('/config', (c) =>
  c.json({
    demo: c.env.DEMO_MODE === '1',
    bankCode: c.env.VIETQR_BANK_CODE || 'TIMO',
    bankAccountNumber: c.env.BANK_ACCOUNT_NUMBER || '',
    bankAccountName: c.env.BANK_ACCOUNT_NAME || '',
  }),
);

/** Proxy for Vietnamese administrative units (provinces.open-api.vn), cached at the edge for a day. */
pub.get('/locations', async (c) => {
  const level = (c.req.query('level') ?? '').toLowerCase();
  const code = (c.req.query('code') ?? '').trim();
  if (code && !/^\d{1,6}$/.test(code)) throw bad('Invalid code');
  const base = 'https://provinces.open-api.vn/api';
  const url = level === 'province' ? `${base}/p/` : level === 'district' && code ? `${base}/p/${code}?depth=2` : level === 'ward' && code ? `${base}/d/${code}?depth=2` : null;
  if (!url) throw bad(level ? 'Missing code' : 'Invalid level');
  const res = await fetch(url, { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
  if (!res.ok) throw new HttpError(502, 'Upstream error');
  const data = (await res.json()) as { code: number; name: string; districts?: { code: number; name: string }[]; wards?: { code: number; name: string }[] }[] & {
    districts?: { code: number; name: string }[];
    wards?: { code: number; name: string }[];
  };
  const list = level === 'province' ? (Array.isArray(data) ? data : []) : level === 'district' ? (data.districts ?? []) : (data.wards ?? []);
  c.header('Cache-Control', 'public, max-age=86400');
  return c.json(list.map((x) => ({ code: String(x.code), name: String(x.name) })));
});

const lineSchema = z.array(z.object({ productId: z.string().min(1).max(64), qty: z.number().int().min(1).max(10000) })).min(1).max(100);

/** Server-side price and weight of cart lines (the client cannot change prices or weights). */
export async function priceLines(env: AppEnv['Bindings'], items: { productId: string; qty: number }[], activeOnly: boolean) {
  const ids = [...new Set(items.map((i) => i.productId))];
  const rows = await all(env, `SELECT * FROM products WHERE id IN (SELECT value FROM json_each(?))${activeOnly ? ' AND is_active = 1' : ''}`, JSON.stringify(ids));
  const map = new Map(rows.map((r) => [r.id as string, shape.product(r)]));
  if (map.size !== ids.length) throw bad('Có sản phẩm không hợp lệ');
  let itemsTotal = 0;
  let totalGram = 0;
  const lines = items.map((it) => {
    const p = map.get(it.productId)!;
    // One pricing rule for cart, quote and order (src/lib/pricing.ts): per-product wholesale price, or the shop
    // default (≥30 pcs: −10.000đ) announced on the product and policy pages.
    const unit = getUnitPrice(p.price, it.qty, p.wholesalePrice, p.wholesaleQty);
    itemsTotal += unit * it.qty;
    totalGram += p.weightGram * it.qty;
    return { product: p, qty: it.qty, unit };
  });
  return { lines, itemsTotal, totalGram };
}

pub.post('/shipping/quote', async (c) => {
  const parsed = z
    .object({ receiverProvinceId: z.number().int().positive(), receiverDistrictId: z.number().int().positive(), receiverWardId: z.number().int().positive().optional(), items: lineSchema })
    .safeParse(await readJson(c.req.raw));
  if (!parsed.success) return c.json({ ok: false, message: 'Dữ liệu không hợp lệ' }, 400);
  const { lines, itemsTotal, totalGram } = await priceLines(c.env, parsed.data.items, false);
  if (lines.some((l) => l.product.weightGram <= 0)) return c.json({ ok: false, message: 'Sản phẩm chưa có cân nặng (gram). Vui lòng liên hệ shop.' }, 400);
  const fee = await shippingFee(c.env, parsed.data.receiverProvinceId, totalGram);
  return c.json({ ok: true, fee, totalGram, itemsTotal });
});

pub.post('/contact', async (c) => {
  const body = await readJson<{ name?: string; phone?: string; message?: string }>(c.req.raw);
  const name = String(body?.name ?? '').trim().slice(0, 100);
  const phone = String(body?.phone ?? '').trim().slice(0, 30);
  const message = String(body?.message ?? '').trim().slice(0, 3000);
  if (!name || !phone || !message) return c.json({ ok: false, error: 'Thiếu thông tin' }, 400);
  const ip = c.req.header('cf-connecting-ip') ?? 'local';
  if (await rateLimited(c.env, `contact:${ip}`, 5, 60 * 60 * 1000)) return c.json({ ok: false, error: 'Bạn gửi quá nhiều lần, vui lòng thử lại sau.' }, 429);
  const to = c.env.CONTACT_EMAIL_TO || c.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return c.json({ ok: false, error: 'Server chưa cấu hình email' }, 500);
  await sendMail(c.env, contactMail(to, name, phone, message));
  return c.json({ ok: true });
});
