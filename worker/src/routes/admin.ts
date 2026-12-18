/** Admin API (api/admin/*, api/upload, api/reconcile POST). Every route re-checks the ADMIN role from D1. */
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { sha256Hex } from '../lib/crypto';
import { all, first, stmt } from '../lib/db';
import { bad, HttpError, newId, notFound, nowIso, readJson } from '../lib/http';
import { requireAdmin } from '../lib/session';
import * as shape from '../lib/shape';
import { approvePayment, cancelOrder, isWaiting, loadItems, loadOrder, notifyAdminPaid, reconcileBatch, sendCanceledEmail, WAITING } from '../services/orders';
import { getSite, updateSite } from '../services/site';

export const admin = new Hono<AppEnv>();
admin.use('/admin/*', requireAdmin);
admin.use('/upload', requireAdmin);
admin.use('/admin', requireAdmin);

const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
export const ADMIN_TABS = ['waiting', 'overdue', 'paidDeposit', 'paidFull', 'making', 'shipping', 'done', 'canceled'] as const;

/** Order lists per tab (was computed in the server component on the latest 200 orders). */
admin.get('/admin/orders', async (c) => {
  const tab = (ADMIN_TABS as readonly string[]).includes(c.req.query('tab') ?? '') ? (c.req.query('tab') as (typeof ADMIN_TABS)[number]) : 'waiting';
  const cutoff = new Date(Date.now() - PAYMENT_WINDOW_MS).toISOString();
  const waiting = `status IN (${WAITING.map(() => '?').join(', ')})`;
  // "Chờ thanh toán"/"quá hạn" include CHO_DUYET_* (customer said they paid) – the old tabs hid those orders.
  const filters: Record<string, [string, unknown[]]> = {
    waiting: [`${waiting} AND created_at >= ?`, [...WAITING, cutoff]],
    overdue: [`${waiting} AND created_at < ?`, [...WAITING, cutoff]],
    paidDeposit: ["status IN ('DA_COC', 'DA_XAC_NHAN_GIAO_DICH') AND payment_method = 'COD'", []],
    paidFull: ["status IN ('DA_COC', 'DA_XAC_NHAN_GIAO_DICH') AND payment_method = 'BANK_TRANSFER'", []],
    making: ["status = 'DANG_LAM_HANG'", []],
    shipping: ["status = 'DANG_GIAO'", []],
    done: ["status = 'HOAN_TAT'", []],
    canceled: ["status = 'HUY'", []],
  };
  const [where, params] = filters[tab];
  const rows = await all(c.env, `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT 500`, ...params);
  const counts = await all<{ status: string; n: number }>(c.env, 'SELECT status, COUNT(*) AS n FROM orders GROUP BY status');
  return c.json({ tab, orders: rows.map((r) => shape.order(r)), counts: Object.fromEntries(counts.map((x) => [x.status, x.n])) });
});

admin.get('/admin/orders/:code', async (c) => {
  const o = await loadOrder(c.env, c.req.param('code'));
  if (!o) throw notFound();
  const cancel = await first<{ note: string | null }>(c.env, "SELECT note FROM order_events WHERE order_id = ? AND type = 'CANCELED' ORDER BY created_at DESC, rowid DESC LIMIT 1", o.id);
  const events = await all(c.env, 'SELECT type, note, created_at FROM order_events WHERE order_id = ? ORDER BY created_at, rowid', o.id);
  return c.json({
    ...shape.order(o as unknown as Record<string, unknown>),
    items: (await loadItems(c.env, o.id)).map((i) => shape.item(i as unknown as Record<string, unknown>)),
    events: events.map((e) => ({ type: e.type, note: e.note, createdAt: e.created_at })),
    cancelReason: cancel?.note ?? null,
  });
});

admin.patch('/admin/orders/:code/approve-deposit', async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  await approvePayment(c.env, code, 'Admin approve');
  c.executionCtx.waitUntil(notifyAdminPaid(c.env, code, 'MANUAL').catch(() => undefined));
  return c.json({ ok: true });
});

admin.patch('/admin/orders/:code/reject-deposit', async (c) => {
  const o = await loadOrder(c.env, c.req.param('code'));
  if (!o) throw notFound();
  if (!isWaiting(o.status)) throw bad('Không ở trạng thái chờ duyệt');
  const r = await cancelOrder(c.env, o.code, 'REJECTED');
  if (!r) throw bad('Không ở trạng thái chờ duyệt');
  return c.json({ ok: true });
});

admin.patch('/admin/orders/:code/cancel', async (c) => {
  const body = await readJson<{ reason?: string }>(c.req.raw);
  const reason = String(body?.reason ?? '').trim().slice(0, 500);
  if (!reason) throw bad('Vui lòng nhập lý do hủy đơn.');
  const o = await cancelOrder(c.env, c.req.param('code').trim().toUpperCase(), reason);
  if (o) c.executionCtx.waitUntil(sendCanceledEmail(c.env, o, reason).catch(() => undefined));
  return c.json({ ok: true });
});

admin.patch('/admin/orders/:code/status', async (c) => {
  const parsed = z.object({ status: z.enum(['DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT']) }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  const o = await loadOrder(c.env, c.req.param('code'));
  if (!o) throw notFound();
  const next = parsed.data.status;
  const from: Record<typeof next, string[]> = { DANG_LAM_HANG: ['DA_XAC_NHAN_GIAO_DICH', 'DA_COC'], DANG_GIAO: ['DANG_LAM_HANG'], HOAN_TAT: ['DANG_GIAO'] };
  const messages = {
    DANG_LAM_HANG: 'Chỉ bắt đầu làm hàng sau khi đã xác nhận giao dịch',
    DANG_GIAO: 'Chỉ chuyển đang giao sau khi đang làm hàng',
    HOAN_TAT: 'Chỉ hoàn tất sau khi đang giao',
  };
  if (!from[next].includes(o.status)) throw bad(messages[next]);
  const now = nowIso();
  const type = next === 'DANG_LAM_HANG' ? 'MAKING_STARTED' : next === 'DANG_GIAO' ? 'SHIPPED' : 'COMPLETED';
  const res = await c.env.DB.batch([
    stmt(
      c.env,
      `UPDATE orders SET status = ?,
         making_started_at = CASE WHEN ? = 'DANG_LAM_HANG' THEN ? WHEN ? = 'DANG_GIAO' THEN COALESCE(making_started_at, ?) ELSE making_started_at END,
         shipped_at = CASE WHEN ? = 'DANG_GIAO' THEN ? ELSE shipped_at END,
         completed_at = CASE WHEN ? = 'HOAN_TAT' THEN ? ELSE completed_at END, updated_at = ?
       WHERE id = ? AND status = ?`,
      next, next, now, next, now, next, now, next, now, now, o.id, o.status,
    ),
    stmt(c.env, 'INSERT INTO order_events (id, order_id, type, created_at) SELECT ?, ?, ?, ? WHERE changes() = 1', newId(), o.id, type, now),
  ]);
  if ((res[0].meta.changes ?? 0) !== 1) throw new HttpError(409, 'Đơn vừa được cập nhật ở nơi khác, vui lòng tải lại.');
  return c.json({ ok: true });
});

// ------------------------------------------------------------------ products
const productSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang'),
  price: z.number().int().nonnegative(),
  quantity: z.number().int().nonnegative(),
  description: z.string().trim().min(1).max(5000),
  category: z.string().trim().min(1).max(100),
  images: z.array(z.string().max(500).refine((u) => u.startsWith('/') || /^https:\/\//.test(u), 'Ảnh không hợp lệ')).min(1).max(10),
  isActive: z.boolean().optional().default(true),
  wholesalePrice: z.number().int().nonnegative().optional().nullable(),
  wholesaleQty: z.number().int().min(1).optional().nullable(),
  weightGram: z.number().int().min(1, 'Cân nặng (gram) phải >= 1'),
});

// Only our own Vietnamese messages reach the user; zod's built-in English messages become a generic text.
const firstIssue = (e: z.ZodError) => {
  const m = e.issues[0]?.message ?? '';
  return m && !/^(Invalid|Expected|Required|Too (small|big)|Unrecognized)/i.test(m) ? m : 'Dữ liệu không hợp lệ';
};

admin.get('/admin/products', async (c) => c.json((await all(c.env, 'SELECT * FROM products ORDER BY created_at DESC')).map(shape.product)));

admin.post('/admin/products', async (c) => {
  const parsed = productSchema.safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad(firstIssue(parsed.error));
  const p = parsed.data;
  if (await first(c.env, 'SELECT 1 AS x FROM products WHERE slug = ?', p.slug)) throw bad('Slug đã tồn tại, hãy chọn slug khác');
  const id = newId();
  const now = nowIso();
  await stmt(
    c.env,
    `INSERT INTO products (id, name, slug, price, quantity, description, category, images_json, is_active, wholesale_price, wholesale_qty, weight_gram, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, p.name, p.slug, p.price, p.quantity, p.description, p.category, JSON.stringify(p.images), p.isActive ? 1 : 0,
    p.wholesalePrice ?? null, p.wholesaleQty ?? null, p.weightGram, now, now,
  ).run();
  return c.json({ id });
});

admin.get('/admin/products/:id', async (c) => {
  const p = await first(c.env, 'SELECT * FROM products WHERE id = ?', c.req.param('id'));
  if (!p) throw notFound();
  return c.json(shape.product(p));
});

admin.patch('/admin/products/:id', async (c) => {
  const parsed = productSchema.partial().safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad(firstIssue(parsed.error));
  const current = await first(c.env, 'SELECT * FROM products WHERE id = ?', c.req.param('id'));
  if (!current) throw notFound();
  const cur = shape.product(current);
  const p = { ...cur, ...Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined)) } as typeof cur & { images: string[] };
  if (parsed.data.slug && parsed.data.slug !== cur.slug && (await first(c.env, 'SELECT 1 AS x FROM products WHERE slug = ?', parsed.data.slug))) {
    throw bad('Slug đã tồn tại, hãy chọn slug khác');
  }
  const wp = 'wholesalePrice' in parsed.data ? (parsed.data.wholesalePrice ?? null) : cur.wholesalePrice;
  const wq = 'wholesaleQty' in parsed.data ? (parsed.data.wholesaleQty ?? null) : cur.wholesaleQty;
  await stmt(
    c.env,
    `UPDATE products SET name = ?, slug = ?, price = ?, quantity = ?, description = ?, category = ?, images_json = ?, is_active = ?,
       wholesale_price = ?, wholesale_qty = ?, weight_gram = ?, updated_at = ? WHERE id = ?`,
    p.name, p.slug, p.price, p.quantity, p.description, p.category, JSON.stringify(p.images), p.isActive ? 1 : 0, wp, wq, p.weightGram, nowIso(), cur.id,
  ).run();
  return c.json({ id: cur.id });
});

admin.delete('/admin/products/:id', async (c) => {
  // Order lines keep name/price/image snapshots, so deleting a product does not change past orders.
  const res = await stmt(c.env, 'DELETE FROM products WHERE id = ?', c.req.param('id')).run();
  if (!res.meta.changes) throw notFound();
  return c.json({ ok: true });
});

// ------------------------------------------------------------------ reports (Vietnam time, UTC+7)
const VN = 7 * 3600_000;
const vnYmd = (iso: string) => new Date(Date.parse(iso) + VN).toISOString().slice(0, 10);

admin.get('/admin/reports', async (c) => {
  const okDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const today = vnYmd(new Date().toISOString());
  const fromYmd = okDate(c.req.query('from')) ?? vnYmd(new Date(Date.now() - 30 * 86_400_000).toISOString());
  const toYmd = okDate(c.req.query('to')) ?? today;
  const from = new Date(`${fromYmd}T00:00:00+07:00`).toISOString();
  const to = new Date(`${toYmd}T23:59:59.999+07:00`).toISOString();
  const rows = await all<{ id: string; status: string; total: number; created_at: string }>(c.env, 'SELECT id, status, total, created_at FROM orders WHERE created_at BETWEEN ? AND ? ORDER BY created_at', from, to);
  const done = rows.filter((o) => o.status === 'HOAN_TAT');
  const byDay = new Map<string, { revenue: number; orders: number }>();
  for (const o of done) {
    const d = byDay.get(vnYmd(o.created_at)) ?? { revenue: 0, orders: 0 };
    d.revenue += o.total;
    d.orders += 1;
    byDay.set(vnYmd(o.created_at), d);
  }
  const top = done.length
    ? await all<{ product_id: string; qty: number; name: string | null; stock: number | null; snap: string }>(
        c.env,
        `SELECT i.product_id, SUM(i.quantity) AS qty, p.name, p.quantity AS stock, MAX(i.name_snapshot) AS snap
           FROM order_items i LEFT JOIN products p ON p.id = i.product_id
          WHERE i.order_id IN (SELECT value FROM json_each(?)) GROUP BY i.product_id ORDER BY qty DESC LIMIT 10`,
        JSON.stringify(done.map((o) => o.id)),
      )
    : [];
  const statusCounts: Record<string, number> = {};
  for (const o of rows) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
  const low = await all<{ id: string; name: string; quantity: number }>(c.env, 'SELECT id, name, quantity FROM products WHERE quantity <= 5 ORDER BY quantity LIMIT 20');
  return c.json({
    ok: true,
    range: { from, to },
    revenueTotal: done.reduce((s, o) => s + o.total, 0),
    orderCount: done.length,
    series: [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, v]) => ({ day, ...v })),
    topProducts: top.map((t) => ({ productId: t.product_id, name: t.name ?? t.snap ?? '(Sản phẩm)', qty: t.qty, stock: t.stock ?? 0 })),
    statusCounts,
    lowStock: low,
  });
});

// ------------------------------------------------------------------ site, bank transactions, reconcile, outbox
admin.get('/admin/site', async (c) => c.json(await getSite(c.env)));
admin.patch('/admin/site', async (c) => {
  const body = await readJson<Record<string, unknown>>(c.req.raw);
  if (!body || typeof body !== 'object') throw bad('Invalid payload');
  try {
    return c.json(await updateSite(c.env, body));
  } catch (e) {
    throw bad(e instanceof Error ? e.message : 'Invalid payload');
  }
});

admin.post('/admin/bank-transactions', async (c) => {
  const parsed = z.object({ bank: z.string().max(40).default('TIMO'), amount: z.number().int().positive(), content: z.string().min(1).max(500), occurredAt: z.string().optional() }).safeParse(await readJson(c.req.raw));
  if (!parsed.success) throw bad();
  const id = newId();
  const occurred = parsed.data.occurredAt && !Number.isNaN(Date.parse(parsed.data.occurredAt)) ? new Date(parsed.data.occurredAt).toISOString() : null;
  await stmt(c.env, 'INSERT INTO bank_transactions (id, bank, amount, content, occurred_at) VALUES (?, ?, ?, ?, ?)', id, parsed.data.bank, parsed.data.amount, parsed.data.content, occurred).run();
  return c.json({ id });
});

admin.post('/admin/reconcile', async (c) => c.json(await reconcileBatch(c.env, 50)));

admin.get('/admin/email-outbox', async (c) => c.json(await all(c.env, 'SELECT id, to_email, subject, status, last_error, created_at FROM email_outbox ORDER BY id DESC LIMIT 100')));

// ------------------------------------------------------------------ images (were written to public/uploads)
const MAX_BYTES = 1_900_000;
function sniff(b: Uint8Array): { type: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: 'image/png', ext: 'png' };
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

admin.post('/upload', async (c) => {
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('file');
  if (!file || typeof file === 'string') throw bad('Missing file');
  const bytes = new Uint8Array(await (file as File).arrayBuffer());
  if (bytes.length > MAX_BYTES) throw bad('Ảnh quá lớn (tối đa 1,9MB)');
  // Real type from magic bytes: SVG/HTML disguised as images are rejected (the old route trusted Content-Type).
  const kind = bytes.length ? sniff(bytes) : null;
  if (!kind) throw bad('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP');
  const path = `products/product_${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${kind.ext}`;
  await stmt(c.env, 'INSERT INTO files (path, content_type, size_bytes, sha256, data, created_by) VALUES (?, ?, ?, ?, ?, ?)', path, kind.type, bytes.length, await sha256Hex(bytes), bytes, c.get('user').id).run();
  return c.json({ url: `/api/files/${path}` });
});
