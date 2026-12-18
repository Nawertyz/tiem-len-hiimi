#!/usr/bin/env node
/**
 * Row-by-row reconciliation between the legacy Prisma SQLite file and the imported D1 database.
 *   node scripts/migration/reconcile.mjs --legacy prisma/dev.db --d1 <path to the D1 .sqlite file>
 *     (local D1: .wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite, or a file downloaded with
 *      `wrangler d1 export tiem-len --remote --output dump.sql` and loaded with `sqlite3 d1.sqlite < dump.sql`)
 *   node scripts/migration/reconcile.mjs --legacy prisma/dev.db --print-remote-sql
 *     prints aggregate queries + expected values to run against remote D1 when only SQL access is available.
 * Exit code 0 only when every table matches.
 */
import { createHash } from 'node:crypto';
import { bool01, openReadOnly, tableExists, toIso } from './common.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const legacy = openReadOnly(args.legacy);
const L = (t) => (tableExists(legacy, t) ? legacy.prepare(`SELECT * FROM "${t}"`).all() : []);
const lcols = (t) => new Set(legacy.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name));
const oc = lcols('Order');

// table → [legacy rows mapped to canonical tuples, target SQL producing the same tuples]
const SPEC = {
  users: [L('User').map((u) => [u.id, String(u.email).trim().toLowerCase(), u.name ?? null, u.passwordHash, String(u.role).toUpperCase(), u.phone ?? null, u.provinceId ?? null, u.districtId ?? null, u.wardId ?? null, u.street ?? null, u.addressNote ?? null, toIso(u.createdAt)]),
    'SELECT id, email, name, password_hash, role, phone, province_id, district_id, ward_id, street, address_note, created_at FROM users'],
  products: [L('Product').map((p) => [p.id, p.name, p.slug, p.price, p.quantity ?? 0, p.description, p.category, p.imagesJson, bool01(p.isActive), p.wholesalePrice ?? null, p.wholesaleQty ?? null, p.weightGram ?? 0, toIso(p.createdAt), toIso(p.updatedAt ?? p.createdAt)]),
    'SELECT id, name, slug, price, quantity, description, category, images_json, is_active, wholesale_price, wholesale_qty, weight_gram, created_at, updated_at FROM products'],
  orders: [L('Order').map((o) => [o.id, o.code, o.status, o.userId, oc.has('itemsTotal') ? o.itemsTotal : o.total, oc.has('shippingFee') ? o.shippingFee ?? 0 : 0, o.total, o.depositAmount, o.remainingAmount, o.paymentMethod ?? 'COD', o.depositChannel ?? 'TIMO', o.shippingName, o.shippingPhone, o.shippingAddress, o.note ?? null, o.payerName ?? null, o.depositProofUrl ?? null, ...['depositDeclaredAt', 'depositApprovedAt', 'stockDeductedAt', 'makingStartedAt', 'shippedAt', 'completedAt', 'createdAt'].map((k) => toIso(o[k])), toIso(o.updatedAt ?? o.createdAt)]),
    'SELECT id, code, status, user_id, items_total, shipping_fee, total, deposit_amount, remaining_amount, payment_method, deposit_channel, shipping_name, shipping_phone, shipping_address, note, payer_name, deposit_proof_url, deposit_declared_at, deposit_approved_at, stock_deducted_at, making_started_at, shipped_at, completed_at, created_at, updated_at FROM orders'],
  order_items: [L('OrderItem').map((i) => [i.id, i.orderId, i.productId, i.nameSnapshot, i.priceSnapshot, i.quantity, i.imageSnapshot ?? '']),
    'SELECT id, order_id, product_id, name_snapshot, price_snapshot, quantity, image_snapshot FROM order_items'],
  order_events: [L('OrderEvent').map((e) => [e.id, e.orderId, e.type, e.note ?? null, toIso(e.createdAt)]), 'SELECT id, order_id, type, note, created_at FROM order_events'],
  bank_transactions: [L('BankTransaction').map((t) => [t.id, t.bank, t.amount, t.content, toIso(t.occurredAt), toIso(t.createdAt), t.matchedOrderId ?? null]),
    'SELECT id, bank, amount, content, occurred_at, created_at, matched_order_id FROM bank_transactions'],
};
const norm = (v) => (typeof v === 'bigint' ? Number(v) : v === undefined ? null : v);
const key = (r) => JSON.stringify(r.map(norm));
const digest = (rows) => createHash('sha256').update(rows.map(key).sort().join('\n')).digest('hex');

if (args['print-remote-sql']) {
  for (const [t, [rows]] of Object.entries(SPEC)) console.log(`-- ${t}: expect count=${rows.length}\nSELECT '${t}' AS t, COUNT(*) AS n FROM ${t};`);
  const o = SPEC.orders[0];
  console.log(`-- orders money: expect total=${o.reduce((s, r) => s + r[6], 0)} deposit=${o.reduce((s, r) => s + r[7], 0)} remaining=${o.reduce((s, r) => s + r[8], 0)}`);
  console.log('SELECT SUM(total) AS total, SUM(deposit_amount) AS deposit, SUM(remaining_amount) AS remaining FROM orders;');
  console.log(`-- products stock: expect ${SPEC.products[0].reduce((s, r) => s + r[4], 0)}\nSELECT SUM(quantity) FROM products;`);
  process.exit(0);
}

const target = openReadOnly(args.d1);
const results = [];
for (const [t, [lrows, sql]] of Object.entries(SPEC)) {
  const trows = target.prepare(sql).all().map((r) => Object.values(r));
  const lmap = new Map(lrows.map((r) => [r[0], key(r)]));
  const tmap = new Map(trows.map((r) => [r[0], key(r)]));
  const missing = [...lmap.keys()].filter((k) => !tmap.has(k));
  const extra = [...tmap.keys()].filter((k) => !lmap.has(k));
  const diff = [...lmap.keys()].filter((k) => tmap.has(k) && tmap.get(k) !== lmap.get(k));
  results.push({ table: t, legacy: lrows.length, d1: trows.length, missing: missing.length, extra: extra.length, different: diff.length, sample: diff.slice(0, 3).map((k) => ({ id: k, legacy: lmap.get(k), d1: tmap.get(k) })), legacySha256: digest(lrows), d1Sha256: digest(trows), status: !missing.length && !extra.length && !diff.length ? 'MATCH' : 'MISMATCH' });
}
const sum = (rows, i) => rows.reduce((s, r) => s + Number(r[i]), 0);
const totals = [
  ['orders.total', sum(SPEC.orders[0], 6), target.prepare('SELECT COALESCE(SUM(total),0) AS v FROM orders').get().v],
  ['orders.deposit_amount', sum(SPEC.orders[0], 7), target.prepare('SELECT COALESCE(SUM(deposit_amount),0) AS v FROM orders').get().v],
  ['orders.remaining_amount', sum(SPEC.orders[0], 8), target.prepare('SELECT COALESCE(SUM(remaining_amount),0) AS v FROM orders').get().v],
  ['order_items.qty×price', SPEC.order_items[0].reduce((s, r) => s + r[4] * r[5], 0), target.prepare('SELECT COALESCE(SUM(quantity*price_snapshot),0) AS v FROM order_items').get().v],
  ['products.quantity', sum(SPEC.products[0], 4), target.prepare('SELECT COALESCE(SUM(quantity),0) AS v FROM products').get().v],
  ['bank_transactions.amount', sum(SPEC.bank_transactions[0], 2), target.prepare('SELECT COALESCE(SUM(amount),0) AS v FROM bank_transactions').get().v],
].map(([name, a, b]) => ({ name, legacy: a, d1: Number(b), status: a === Number(b) ? 'MATCH' : 'MISMATCH' }));
const ok = results.every((r) => r.status === 'MATCH') && totals.every((r) => r.status === 'MATCH');
console.log(JSON.stringify({ ok, tables: results, totals }, null, 2));
process.exit(ok ? 0 : 1);
