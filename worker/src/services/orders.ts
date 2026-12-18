/**
 * Order workflow (ports of src/app/api/orders/*, admin/orders/*, lib/stock.ts and lib/reconcile.ts).
 *
 * Statuses: CHO_COC | CHO_XAC_NHAN_GIAO_DICH → (khách báo đã chuyển) CHO_DUYET_COC | CHO_DUYET_GIAO_DICH
 *   → (đối soát / admin duyệt, trừ kho) DA_XAC_NHAN_GIAO_DICH → DANG_LAM_HANG → DANG_GIAO → HOAN_TAT; HUY at any time.
 * Stock is deducted exactly once, when payment is confirmed, in the same atomic D1 batch that changes the
 * status (UPDATE … WHERE quantity >= ? + _assert), so concurrent approvals cannot oversell.
 */
import type { Env } from '../env';
import { all, expectOneChange, first, isAssertFailure, stmt } from '../lib/db';
import { HttpError, newId, nowIso } from '../lib/http';
import { adminPaidMail, customerCanceledMail, sendMail, type MailOrder } from './email';
import { findTimoEmailMatches } from './gmail';

export const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
export const WAITING = ['CHO_COC', 'CHO_DUYET_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_GIAO_DICH'] as const;
export const PAID = ['DA_COC', 'DA_XAC_NHAN_GIAO_DICH'] as const;

export interface OrderRow {
  id: string;
  code: string;
  status: string;
  user_id: string;
  items_total: number;
  shipping_fee: number;
  total: number;
  deposit_amount: number;
  remaining_amount: number;
  payment_method: 'COD' | 'BANK_TRANSFER';
  deposit_channel: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  note: string | null;
  payer_name: string | null;
  deposit_proof_url: string | null;
  deposit_declared_at: string | null;
  deposit_approved_at: string | null;
  stock_deducted_at: string | null;
  making_started_at: string | null;
  shipped_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemRow {
  id: string;
  product_id: string;
  name_snapshot: string;
  price_snapshot: number;
  quantity: number;
  image_snapshot: string;
}

export const isWaiting = (s: string): boolean => (WAITING as readonly string[]).includes(s);
export const isExpired = (o: Pick<OrderRow, 'status' | 'created_at' | 'deposit_approved_at'>): boolean =>
  isWaiting(o.status) && !o.deposit_approved_at && Date.now() - Date.parse(o.created_at) > PAYMENT_WINDOW_MS;
export const needToPay = (o: Pick<OrderRow, 'payment_method' | 'total' | 'deposit_amount'>): number =>
  o.payment_method === 'BANK_TRANSFER' ? o.total : o.deposit_amount;

export async function loadOrder(env: Env, code: string): Promise<OrderRow | null> {
  return first<OrderRow>(env, 'SELECT * FROM orders WHERE code = ?', code.trim().toUpperCase());
}

export async function loadItems(env: Env, orderId: string): Promise<ItemRow[]> {
  return all<ItemRow>(env, 'SELECT * FROM order_items WHERE order_id = ? ORDER BY position, rowid', orderId);
}

const event = (env: Env, orderId: string, type: string, note: string | null = null) =>
  stmt(env, 'INSERT INTO order_events (id, order_id, type, note, created_at) VALUES (?, ?, ?, ?, ?)', newId(), orderId, type, note, nowIso());

/** HIIMI + 6 digits (the old 4-digit code allowed only 9.000 orders in total and collided more and more). */
export const makeCode = (): string => `HIIMI${100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)}`;

/**
 * Confirms payment: deducts stock once (if not yet), sets DA_XAC_NHAN_GIAO_DICH and logs DEPOSIT_APPROVED,
 * all in one batch guarded on the order still waiting. Throws OUT_OF_STOCK / NOT_ALLOWED.
 */
export async function approvePayment(env: Env, code: string, note: string, payerName?: string | null, enforceWindow = false): Promise<boolean> {
  const o = await loadOrder(env, code);
  if (!o) throw new HttpError(404, 'Not found');
  if (!isWaiting(o.status)) throw new HttpError(400, 'Không ở trạng thái chờ duyệt');
  if (enforceWindow && isExpired(o)) return false; // quá hạn -> không tự duyệt nữa
  const items = await loadItems(env, o.id);
  const now = nowIso();
  const batch: D1PreparedStatement[] = [];
  if (!o.stock_deducted_at) {
    const byProduct = new Map<string, number>();
    for (const it of items) byProduct.set(it.product_id, (byProduct.get(it.product_id) ?? 0) + it.quantity);
    for (const [pid, qty] of byProduct) {
      const p = await first<{ quantity: number }>(env, 'SELECT quantity FROM products WHERE id = ?', pid);
      if (!p || p.quantity < qty) throw new HttpError(400, 'Vượt số lượng tồn kho. Không thể duyệt.', { reason: 'OUT_OF_STOCK' });
      batch.push(stmt(env, 'UPDATE products SET quantity = quantity - ?, updated_at = ? WHERE id = ? AND quantity >= ?', qty, now, pid, qty), expectOneChange(env));
    }
  }
  batch.push(
    stmt(
      env,
      `UPDATE orders SET status = 'DA_XAC_NHAN_GIAO_DICH', deposit_approved_at = ?, payer_name = COALESCE(?, payer_name),
         stock_deducted_at = COALESCE(stock_deducted_at, ?), updated_at = ?
       WHERE id = ? AND status IN ('CHO_COC', 'CHO_DUYET_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_GIAO_DICH')`,
      now, payerName ?? null, now, now, o.id,
    ),
    expectOneChange(env),
    event(env, o.id, 'DEPOSIT_APPROVED', note),
    stmt(env, 'DELETE FROM _assert'),
  );
  try {
    await env.DB.batch(batch);
  } catch (e) {
    if (isAssertFailure(e)) {
      // Stock or status changed concurrently: report the current reason.
      const fresh = await loadOrder(env, code);
      if (fresh && !isWaiting(fresh.status)) throw new HttpError(400, 'Không ở trạng thái chờ duyệt');
      throw new HttpError(400, 'Vượt số lượng tồn kho. Không thể duyệt.', { reason: 'OUT_OF_STOCK' });
    }
    throw e;
  }
  return true;
}

export async function mailOrder(env: Env, o: OrderRow): Promise<MailOrder> {
  return { ...o, items: await loadItems(env, o.id) };
}

/** Admin notification, sent once per order (event ADMIN_NOTIFIED_PAID, as before). */
export async function notifyAdminPaid(env: Env, code: string, reason: 'AUTO' | 'MANUAL'): Promise<void> {
  const to = env.ADMIN_NOTIFY_EMAIL || env.CONTACT_EMAIL_TO || env.SMTP_USER;
  const o = await loadOrder(env, code);
  if (!to || !o) return;
  if (await first(env, "SELECT 1 AS x FROM order_events WHERE order_id = ? AND type = 'ADMIN_NOTIFIED_PAID'", o.id)) return;
  await env.DB.batch([event(env, o.id, 'ADMIN_NOTIFIED_PAID')]);
  await sendMail(env, adminPaidMail(to, await mailOrder(env, o), reason, (env.APP_URL ?? '').replace(/\/$/, '')));
}

export async function cancelOrder(env: Env, code: string, reason: string): Promise<OrderRow | null> {
  const o = await loadOrder(env, code);
  if (!o) throw new HttpError(404, 'Not found');
  if (o.status === 'HUY') return null;
  const items = await loadItems(env, o.id);
  const now = nowIso();
  const batch: D1PreparedStatement[] = [
    stmt(env, "UPDATE orders SET status = 'HUY', updated_at = ? WHERE id = ? AND status <> 'HUY' AND COALESCE(stock_deducted_at, '') = ?", now, o.id, o.stock_deducted_at ?? ''),
    expectOneChange(env),
  ];
  // Stock deducted at approval is restored on cancel.
  if (o.stock_deducted_at) {
    for (const it of items) batch.push(stmt(env, 'UPDATE products SET quantity = quantity + ?, updated_at = ? WHERE id = ?', it.quantity, now, it.product_id));
  }
  batch.push(event(env, o.id, 'CANCELED', reason), stmt(env, 'DELETE FROM _assert'));
  try {
    await env.DB.batch(batch);
  } catch (e) {
    if (isAssertFailure(e)) return null; // cancelled or approved concurrently – caller reloads
    throw e;
  }
  return o;
}

export async function sendCanceledEmail(env: Env, o: OrderRow, reason: string): Promise<void> {
  const user = await first<{ email: string }>(env, 'SELECT email FROM users WHERE id = ?', o.user_id);
  if (user?.email) await sendMail(env, customerCanceledMail(user.email, await mailOrder(env, o), reason, (env.APP_URL ?? '').replace(/\/$/, '')));
}

/** lib/reconcile.ts: matches a Timo email (order code + exact amount) inside the 10-minute window. */
export async function reconcileOne(env: Env, code: string): Promise<{ matched: boolean; reason?: string; status?: string }> {
  const o = await loadOrder(env, code);
  if (!o) return { matched: false, reason: 'ORDER_NOT_FOUND' };
  if (!isWaiting(o.status)) return { matched: false, reason: 'NOT_WAITING', status: o.status };
  if (isExpired(o)) return { matched: false, reason: 'EXPIRED' };
  if (o.deposit_channel !== 'TIMO') return { matched: false, reason: 'CHANNEL_NOT_SUPPORTED' };
  const matches = await findTimoEmailMatches(env, { orderCode: o.code, amount: needToPay(o) });
  if (!matches.length) return { matched: false, reason: 'NO_MATCH' };
  const tx = [...matches].sort((a, b) => (b.receivedAt?.getTime() ?? 0) - (a.receivedAt?.getTime() ?? 0))[0];
  try {
    const done = await approvePayment(env, o.code, `AUTO_GMAIL:${tx.messageId}`, tx.from ?? null, true);
    if (!done) return { matched: false, reason: 'EXPIRED' };
  } catch (e) {
    if (e instanceof HttpError && e.extra.reason === 'OUT_OF_STOCK') return { matched: false, reason: 'OUT_OF_STOCK' };
    if (e instanceof HttpError && e.status === 400) return { matched: false, reason: 'NOT_WAITING' };
    throw e;
  }
  await notifyAdminPaid(env, o.code, 'AUTO').catch(() => undefined);
  return { matched: true, status: 'DA_XAC_NHAN_GIAO_DICH' };
}

/** Cron: reconcile every order still inside its payment window (the old version relied on open browser tabs). */
export async function reconcileBatch(env: Env, limit = 50): Promise<{ scanned: number; matched: number }> {
  const since = new Date(Date.now() - PAYMENT_WINDOW_MS).toISOString();
  const rows = await all<{ code: string }>(
    env,
    `SELECT code FROM orders WHERE status IN ('CHO_COC', 'CHO_DUYET_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_GIAO_DICH')
       AND deposit_channel = 'TIMO' AND created_at >= ? ORDER BY created_at DESC LIMIT ?`,
    since,
    limit,
  );
  let matched = 0;
  for (const r of rows) if ((await reconcileOne(env, r.code).catch(() => ({ matched: false }))).matched) matched++;
  return { scanned: rows.length, matched };
}
