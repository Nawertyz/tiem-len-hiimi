#!/usr/bin/env node
/**
 * Exports the legacy Prisma SQLite database (+ data/site.json) to a D1 SQL script.
 *   node scripts/migration/export-prisma.mjs --db prisma/dev.db --site data/site.json --out migration.sql
 * The source is opened read-only. Nothing is "fixed" silently: rows that would violate the new constraints are
 * listed in the report and the export stops (exit 1) so the owner can decide. The report (stdout, JSON) contains
 * the counts and money totals that reconcile.mjs checks after the import.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { bool01, columns, insert, openReadOnly, tableExists, toIso } from './common.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
if (!args.db || !args.out) {
  console.error('usage: export-prisma.mjs --db <dev.db> [--site data/site.json] --out <file.sql>');
  process.exit(2);
}
const db = openReadOnly(args.db);
const problems = [];
const out = ['-- Tiệm Len: dữ liệu chuyển từ Prisma SQLite. Chạy SAU migrations/0001 trên một database D1 trống.'];
const report = { source: args.db, generatedAt: new Date().toISOString(), tables: {}, totals: {} };
const ALLOWED_STATUS = new Set(['CHO_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_COC', 'CHO_DUYET_GIAO_DICH', 'DA_COC', 'DA_XAC_NHAN_GIAO_DICH', 'DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT', 'HUY']);
const rows = (table, order = 'rowid') => (tableExists(db, table) ? db.prepare(`SELECT rowid AS _rowid, * FROM "${table}" ORDER BY ${order}`).all() : []);
const has = (table, col) => tableExists(db, table) && columns(db, table).has(col);

// ---- users
const seenEmail = new Map();
const users = rows('User');
for (const u of users) {
  const email = String(u.email ?? '').trim().toLowerCase();
  if (!email) problems.push(`User ${u.id}: email rỗng`);
  if (seenEmail.has(email)) problems.push(`User ${u.id} và ${seenEmail.get(email)}: trùng email sau khi chuẩn hoá chữ thường (${email})`);
  seenEmail.set(email, u.id);
  const role = String(u.role ?? 'USER').trim().toUpperCase();
  if (!['USER', 'ADMIN'].includes(role)) problems.push(`User ${u.id}: role không hợp lệ ${u.role}`);
  if (!/^\$2[aby]\$\d{2}\$/.test(String(u.passwordHash ?? ''))) problems.push(`User ${u.id}: passwordHash không phải bcrypt`);
  out.push(insert('users', {
    id: u.id, email, name: u.name ?? null, password_hash: u.passwordHash, role, phone: u.phone ?? null,
    province_id: u.provinceId ?? null, district_id: u.districtId ?? null, ward_id: u.wardId ?? null,
    street: u.street ?? null, address_note: u.addressNote ?? null, created_at: toIso(u.createdAt),
  }));
}
report.tables.users = users.length;
// The old prisma/seed.js created admin@hiimi.local / Admin@123 and user@gmail.com / User@123 (public in the repo).
// Such accounts are migrated but reported, so the owner can change the password or remove them before go-live.
{
  const bcrypt = createRequire(import.meta.url)('bcryptjs');
  const DEFAULTS = ['Admin@123', 'User@123'];
  report.defaultCredentialAccounts = users
    // checked: every ADMIN plus the two seed e-mails (bcrypt is slow; checking all customers is not needed)
    .filter((u) => String(u.role).toUpperCase() === 'ADMIN' || ['admin@hiimi.local', 'user@gmail.com'].includes(String(u.email).toLowerCase()))
    .filter((u) => /^\$2[aby]\$/.test(String(u.passwordHash)) && DEFAULTS.some((pw) => bcrypt.compareSync(pw, u.passwordHash)))
    .map((u) => ({ id: u.id, email: String(u.email).toLowerCase(), role: u.role }));
}

// ---- products
const products = rows('Product');
let stock = 0;
for (const p of products) {
  let images = String(p.imagesJson ?? '[]');
  try {
    const v = JSON.parse(images);
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new Error('not string[]');
  } catch {
    problems.push(`Product ${p.id}: imagesJson không phải mảng JSON chuỗi (${images.slice(0, 60)})`);
  }
  for (const [k, ok] of [['price', p.price >= 0], ['quantity', (p.quantity ?? 0) >= 0], ['weightGram', (p.weightGram ?? 0) >= 0], ['wholesaleQty', p.wholesaleQty == null || p.wholesaleQty >= 1], ['wholesalePrice', p.wholesalePrice == null || p.wholesalePrice >= 0]])
    if (!ok) problems.push(`Product ${p.id}: ${k} không hợp lệ`);
  stock += Number(p.quantity ?? 0);
  out.push(insert('products', {
    id: p.id, name: p.name, slug: p.slug, price: p.price, quantity: p.quantity ?? 0, description: p.description, category: p.category,
    images_json: images, is_active: bool01(p.isActive), wholesale_price: p.wholesalePrice ?? null, wholesale_qty: p.wholesaleQty ?? null,
    weight_gram: p.weightGram ?? 0, created_at: toIso(p.createdAt), updated_at: toIso(p.updatedAt ?? p.createdAt),
  }));
}
report.tables.products = products.length;
report.totals.productStock = stock;
report.totals.productsZeroWeight = products.filter((p) => !p.weightGram).length;

// ---- orders
const orders = rows('Order');
const userIds = new Set(users.map((u) => u.id));
const money = { total: 0, itemsTotal: 0, shippingFee: 0, deposit: 0, remaining: 0 };
for (const o of orders) {
  const itemsTotal = has('Order', 'itemsTotal') ? o.itemsTotal : o.total;
  const shippingFee = has('Order', 'shippingFee') ? (o.shippingFee ?? 0) : 0;
  if (!ALLOWED_STATUS.has(o.status)) problems.push(`Order ${o.code}: trạng thái lạ ${o.status}`);
  if (!userIds.has(o.userId)) problems.push(`Order ${o.code}: userId ${o.userId} không tồn tại`);
  if (itemsTotal + shippingFee !== o.total) problems.push(`Order ${o.code}: itemsTotal + shippingFee (${itemsTotal}+${shippingFee}) ≠ total ${o.total}`);
  if (o.depositAmount + o.remainingAmount !== o.total) problems.push(`Order ${o.code}: cọc + còn lại ≠ tổng`);
  if (!['COD', 'BANK_TRANSFER'].includes(o.paymentMethod ?? 'COD')) problems.push(`Order ${o.code}: paymentMethod lạ ${o.paymentMethod}`);
  for (const [k, v] of Object.entries({ total: o.total, itemsTotal, shippingFee, deposit: o.depositAmount, remaining: o.remainingAmount })) money[k] += Number(v);
  out.push(insert('orders', {
    id: o.id, code: o.code, status: o.status, user_id: o.userId, items_total: itemsTotal, shipping_fee: shippingFee, total: o.total,
    deposit_amount: o.depositAmount, remaining_amount: o.remainingAmount, payment_method: o.paymentMethod ?? 'COD', deposit_channel: o.depositChannel ?? 'TIMO',
    shipping_name: o.shippingName, shipping_phone: o.shippingPhone, shipping_address: o.shippingAddress, note: o.note ?? null, payer_name: o.payerName ?? null,
    deposit_proof_url: o.depositProofUrl ?? null, deposit_declared_at: toIso(o.depositDeclaredAt), deposit_approved_at: toIso(o.depositApprovedAt),
    stock_deducted_at: toIso(o.stockDeductedAt), making_started_at: toIso(o.makingStartedAt), shipped_at: toIso(o.shippedAt), completed_at: toIso(o.completedAt),
    created_at: toIso(o.createdAt), updated_at: toIso(o.updatedAt ?? o.createdAt),
  }));
}
report.tables.orders = orders.length;
report.totals.orders = money;
report.totals.ordersByStatus = Object.fromEntries([...orders.reduce((m, o) => m.set(o.status, (m.get(o.status) ?? 0) + 1), new Map())].sort());

// ---- order items (position keeps the original insertion order)
const orderIds = new Set(orders.map((o) => o.id));
const items = rows('OrderItem', 'orderId, rowid');
let qty = 0, lineSum = 0, pos = 0, last = null;
for (const it of items) {
  if (!orderIds.has(it.orderId)) problems.push(`OrderItem ${it.id}: orderId không tồn tại`);
  if (!(it.quantity > 0) || !(it.priceSnapshot >= 0)) problems.push(`OrderItem ${it.id}: số lượng/giá không hợp lệ`);
  pos = it.orderId === last ? pos + 1 : 0;
  last = it.orderId;
  qty += it.quantity;
  lineSum += it.quantity * it.priceSnapshot;
  out.push(insert('order_items', { id: it.id, order_id: it.orderId, product_id: it.productId, name_snapshot: it.nameSnapshot, price_snapshot: it.priceSnapshot, quantity: it.quantity, image_snapshot: it.imageSnapshot ?? '', position: pos }));
}
report.tables.order_items = items.length;
report.totals.orderItems = { quantity: qty, lineSum };

// ---- events
const events = rows('OrderEvent');
for (const e of events) {
  if (!orderIds.has(e.orderId)) problems.push(`OrderEvent ${e.id}: orderId không tồn tại`);
  out.push(insert('order_events', { id: e.id, order_id: e.orderId, type: e.type, note: e.note ?? null, created_at: toIso(e.createdAt) }));
}
report.tables.order_events = events.length;

// ---- bank transactions
const txs = rows('BankTransaction');
let txSum = 0;
for (const t of txs) {
  if (!(t.amount > 0)) problems.push(`BankTransaction ${t.id}: số tiền ≤ 0`);
  if (t.matchedOrderId && !orderIds.has(t.matchedOrderId)) problems.push(`BankTransaction ${t.id}: matchedOrderId không tồn tại`);
  txSum += Number(t.amount);
  out.push(insert('bank_transactions', { id: t.id, bank: t.bank, amount: t.amount, content: t.content, occurred_at: toIso(t.occurredAt), created_at: toIso(t.createdAt), matched_order_id: t.matchedOrderId ?? null }));
}
report.tables.bank_transactions = txs.length;
report.totals.bankTransactions = txSum;

// Pending OTP registrations are short-lived (10 minutes) and are deliberately not migrated.
report.skipped = { EmailOtp: tableExists(db, 'EmailOtp') ? db.prepare('SELECT COUNT(*) AS n FROM "EmailOtp"').get().n : 0 };

// ---- site content (data/site.json → site_settings)
if (args.site) {
  const raw = JSON.parse(readFileSync(args.site, 'utf8'));
  const KEYS = ['heroTitle', 'heroSubtitle', 'aboutTitle', 'aboutBody', 'hotline', 'address', 'facebookUrl', 'instagramUrl', 'zaloUrl'];
  const site = {};
  for (const k of KEYS) if (typeof raw[k] === 'string') site[k] = raw[k];
  for (const k of ['facebookUrl', 'instagramUrl', 'zaloUrl']) if (site[k] && !/^https?:\/\//i.test(site[k])) problems.push(`site.json: ${k} không phải http(s) URL`);
  const productIds = new Set(products.map((p) => p.id));
  site.featuredProductIds = (Array.isArray(raw.featuredProductIds) ? raw.featuredProductIds.map(String) : []).filter((id) => productIds.has(id));
  const dropped = Object.keys(raw).filter((k) => !KEYS.includes(k) && k !== 'featuredProductIds');
  if (dropped.length) report.siteDroppedKeys = dropped;
  out.push(insert('site_settings', { key: 'site', value_json: JSON.stringify(site), updated_at: new Date().toISOString() }));
  report.tables.site_settings = 1;
}

// Every /uploads/... reference must be shipped (static asset) or re-uploaded (upload-legacy-images.mjs).
const uploads = new Set();
for (const p of products) for (const m of String(p.imagesJson).matchAll(/\/uploads\/[^"\s]+/g)) uploads.add(m[0]);
for (const it of items) if (String(it.imageSnapshot).startsWith('/uploads/')) uploads.add(it.imageSnapshot);
report.legacyUploadRefs = [...uploads].sort();

report.problems = problems;
if (problems.length) {
  console.log(JSON.stringify(report, null, 2));
  console.error(`\n${problems.length} vấn đề dữ liệu — chưa tạo file SQL. Hãy xử lý với chủ shop rồi chạy lại.`);
  process.exit(1);
}
writeFileSync(args.out, out.join('\n') + '\n');
writeFileSync(args.out.replace(/\.sql$/, '') + '.report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
