/** Customer order API (api/orders/*, api/reconcile). */
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { all, rateLimited, stmt } from '../lib/db';
import { bad, HttpError, newId, notFound, nowIso, readJson } from '../lib/http';
import { requireUser, userOf } from '../lib/session';
import * as shape from '../lib/shape';
import { isExpired, isWaiting, loadItems, loadOrder, makeCode, reconcileOne, type OrderRow } from '../services/orders';
import { shippingFee } from '../services/shipping';
import { priceLines } from './public';
import { roundToThousand } from '../../../src/lib/money';

export const orders = new Hono<AppEnv>();

const NAME_RE = /^[A-Za-zÀ-ỹ]+(?:\s+[A-Za-zÀ-ỹ]+)*$/u;

const createSchema = z.object({
  items: z.array(z.object({ productId: z.string().min(1).max(64), qty: z.number().int().min(1).max(10000) })).min(1).max(100),
  shippingName: z.string().trim().min(1).max(100).refine((v) => NAME_RE.test(v), { message: 'Tên người nhận không hợp lệ' }),
  shippingPhone: z.string().trim().refine((v) => /^0\d{9}$/.test(v), { message: 'Số điện thoại không hợp lệ' }),
  shippingAddress: z.string().trim().min(5).max(500),
  addressParts: z
    .object({ provinceCode: z.string().optional(), districtCode: z.string().optional(), wardCode: z.string().optional(), street: z.string().optional(), suggestedAddress: z.string().optional() })
    .optional(),
  note: z.string().max(1000).optional().nullable(),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER']),
});

orders.post('/orders', requireUser, async (c) => {
  const parsed = createSchema.safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad(parsed.error.issues.find((i) => i.message.includes('không hợp lệ'))?.message ?? 'Dữ liệu không hợp lệ');
  const d = parsed.data;
  const ap = d.addressParts;
  if (!ap?.provinceCode || !ap.districtCode || !ap.wardCode || !ap.street?.trim()) {
    throw bad('Vui lòng chọn đầy đủ Tỉnh/TP → Quận/Huyện → Phường/Xã và nhập Số nhà + Tên đường.');
  }
  // Same product twice in the payload is merged (the old code checked stock per line only).
  const merged = new Map<string, number>();
  for (const it of d.items) merged.set(it.productId, (merged.get(it.productId) ?? 0) + it.qty);
  const items = [...merged].map(([productId, qty]) => ({ productId, qty }));
  const { lines, itemsTotal, totalGram } = await priceLines(c.env, items, true);
  for (const l of lines) {
    if (l.qty > l.product.quantity) throw bad(`Sản phẩm "${l.product.name}" không đủ tồn kho (còn ${l.product.quantity})`);
  }
  if (totalGram <= 0 || lines.some((l) => l.product.weightGram <= 0)) throw bad('Sản phẩm chưa có cân nặng (gram). Vui lòng liên hệ shop.');
  const fee = await shippingFee(c.env, Number(ap.provinceCode), totalGram);
  const total = itemsTotal + fee;
  // COD: deposit 30% (rounded to 1.000đ), rest on delivery. Bank transfer: 100%.
  const deposit = d.paymentMethod === 'COD' ? roundToThousand(total * 0.3) : total;
  const status = d.paymentMethod === 'BANK_TRANSFER' ? 'CHO_XAC_NHAN_GIAO_DICH' : 'CHO_COC';
  const orderId = newId();
  const now = nowIso();
  const base = (c.env.APP_URL ?? '').replace(/\/$/, '');
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeCode();
    const batch = [
      stmt(
        c.env,
        `INSERT INTO orders (id, code, status, user_id, items_total, shipping_fee, total, deposit_amount, remaining_amount, payment_method,
           deposit_channel, shipping_name, shipping_phone, shipping_address, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TIMO', ?, ?, ?, ?, ?, ?)`,
        orderId, code, status, userOf(c).id, itemsTotal, fee, total, deposit, total - deposit, d.paymentMethod,
        d.shippingName.trim(), d.shippingPhone.trim(), d.shippingAddress, d.note?.trim() || null, now, now,
      ),
      ...lines.map((l, i) => {
        const img = l.product.images[0] ?? '';
        return stmt(
          c.env,
          'INSERT INTO order_items (id, order_id, product_id, name_snapshot, price_snapshot, quantity, image_snapshot, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          // Snapshot of the unit price actually charged (the old code stored the retail price even for wholesale lines).
          newId(), orderId, l.product.id, l.product.name, l.unit, l.qty, img.startsWith('/') && base ? `${base}${img}` : img, i,
        );
      }),
      stmt(c.env, "INSERT INTO order_events (id, order_id, type, created_at) VALUES (?, ?, 'PLACED', ?)", newId(), orderId, now),
    ];
    try {
      await c.env.DB.batch(batch);
      return c.json({ code });
    } catch (e) {
      if (e instanceof Error && e.message.includes('UNIQUE constraint failed: orders.code')) continue;
      throw e;
    }
  }
  throw new HttpError(503, 'Không tạo được mã đơn, vui lòng thử lại.');
});

orders.get('/orders', requireUser, async (c) => {
  const rows = await all(c.env, 'SELECT code, status, total, created_at, deposit_approved_at FROM orders WHERE user_id = ? ORDER BY created_at DESC', userOf(c).id);
  return c.json(rows.map((r) => ({ code: r.code, status: r.status, total: r.total, createdAt: r.created_at, expired: isExpired(r as unknown as OrderRow) })));
});

async function ownOrder(c: Context<AppEnv>, code: string): Promise<OrderRow> {
  const o = await loadOrder(c.env, code);
  if (!o || o.user_id !== userOf(c).id) throw notFound();
  return o;
}

/** Summary used by the deposit/QR page; reconciles silently like the old route. */
orders.get('/orders/:code', requireUser, async (c) => {
  let o = await ownOrder(c, c.req.param('code'));
  // The QR page polls this route; Gmail is queried at most once per 10 s per order (shared with /reconcile).
  if (o.deposit_channel === 'TIMO' && isWaiting(o.status) && !(await rateLimited(c.env, `reconcile:${o.code}`, 1, 10_000))) {
    await reconcileOne(c.env, o.code).catch((e) => console.error('reconcile failed', e));
    o = (await loadOrder(c.env, o.code)) ?? o;
  }
  return c.json({
    code: o.code, status: o.status, itemsTotal: o.items_total, shippingFee: o.shipping_fee, total: o.total,
    depositAmount: o.deposit_amount, remainingAmount: o.remaining_amount, shippingPhone: o.shipping_phone,
    depositChannel: o.deposit_channel, paymentMethod: o.payment_method, createdAt: o.created_at, expired: isExpired(o),
  });
});

/** Full detail for the order page (was a server component reading Prisma directly). */
orders.get('/orders/:code/detail', requireUser, async (c) => {
  const o = await ownOrder(c, c.req.param('code'));
  const events = await all(c.env, 'SELECT type, note, created_at FROM order_events WHERE order_id = ? ORDER BY created_at, rowid', o.id);
  return c.json({
    ...shape.order(o as unknown as Record<string, unknown>),
    expired: isExpired(o),
    items: (await loadItems(c.env, o.id)).map((i) => shape.item(i as unknown as Record<string, unknown>)),
    events: events.map((e) => ({ type: e.type, note: e.note, createdAt: e.created_at })),
  });
});

orders.post('/orders/:code/declare-deposit', requireUser, async (c) => {
  const parsed = z.object({ payerName: z.string().max(80).optional().nullable() }).safeParse((await readJson(c.req.raw)) ?? {});
  if (!parsed.success) throw bad();
  const o = await ownOrder(c, c.req.param('code'));
  const full = o.payment_method === 'BANK_TRANSFER' && o.remaining_amount === 0;
  const allowed = full ? ['CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_GIAO_DICH'] : ['CHO_COC', 'CHO_DUYET_COC'];
  if (!allowed.includes(o.status)) throw bad('Đơn không ở trạng thái chờ xác nhận');
  const now = nowIso();
  await c.env.DB.batch([
    stmt(
      c.env,
      `UPDATE orders SET status = ?, payer_name = COALESCE(?, payer_name), deposit_declared_at = ?, deposit_channel = 'TIMO', updated_at = ?
       WHERE id = ? AND status IN (?, ?)`,
      full ? 'CHO_DUYET_GIAO_DICH' : 'CHO_DUYET_COC', parsed.data.payerName ?? null, now, now, o.id, allowed[0], allowed[1],
    ),
    stmt(c.env, "INSERT INTO order_events (id, order_id, type, created_at) VALUES (?, ?, 'DEPOSIT_DECLARED', ?)", newId(), o.id, now),
  ]);
  return c.json({ ok: true });
});

orders.post('/orders/:code/check-payment', requireUser, async (c) => {
  const o = await loadOrder(c.env, c.req.param('code'));
  if (!o) throw notFound();
  if (userOf(c).role !== 'ADMIN' && o.user_id !== userOf(c).id) throw new HttpError(403, 'Forbidden');
  if (await rateLimited(c.env, `reconcile:${o.code}`, 1, 10_000)) return c.json({ ok: true, matched: false, reason: 'RATE_LIMITED' });
  const r = await reconcileOne(c.env, o.code);
  return c.json({ ok: true, matched: r.matched });
});

orders.post('/orders/:code/reorder', requireUser, async (c) => {
  const o = await ownOrder(c, c.req.param('code'));
  const its = await loadItems(c.env, o.id);
  const rows = await all(c.env, 'SELECT * FROM products WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(its.map((i) => i.product_id)));
  const pmap = new Map(rows.map((r) => [r.id as string, shape.product(r)]));
  return c.json({
    items: its.map((it) => {
      const p = pmap.get(it.product_id);
      return {
        productId: it.product_id, name: p?.name ?? it.name_snapshot, price: p?.price ?? it.price_snapshot, image: p?.images[0] ?? it.image_snapshot,
        slug: p?.slug ?? '', stock: p?.quantity, wholesalePrice: p?.wholesalePrice ?? null, wholesaleQty: p?.wholesaleQty ?? null, qty: it.quantity,
      };
    }),
  });
});

/**
 * Public reconcile by code (the QR page may be opened without login, as before). It can only confirm an order
 * when a matching bank email exists; limited to one call per order every 10 seconds to protect the Gmail quota.
 */
orders.get('/reconcile', async (c) => {
  const code = (c.req.query('code') ?? '').trim().toUpperCase();
  if (!/^HIIMI\d{4,8}$/.test(code)) throw bad('Missing code');
  if (await rateLimited(c.env, `reconcile:${code}`, 1, 10_000)) return c.json({ matched: false, reason: 'RATE_LIMITED' });
  return c.json(await reconcileOne(c.env, code));
});
