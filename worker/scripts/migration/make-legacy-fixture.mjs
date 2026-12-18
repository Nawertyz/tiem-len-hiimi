#!/usr/bin/env node
/**
 * TEST FIXTURE ONLY: builds a legacy Prisma SQLite database by applying the 9 original Prisma migrations in order,
 * then fills it with synthetic but realistic data (mixed date encodings, accents, quotes, every order status,
 * cancelled orders with reasons, matched bank transactions, /uploads image references).
 *   node make-legacy-fixture.mjs --out /tmp/legacy.db --password <pw for every user> [--orders 400]
 */
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const bcrypt = require('bcryptjs');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const N = Number(args.orders ?? 400);
rmSync(args.out, { force: true });
const db = new DatabaseSync(args.out);
const dir = path.join(import.meta.dirname, 'legacy-prisma', 'migrations');
for (const m of readdirSync(dir).filter((d) => /^\d+_/.test(d)).sort()) db.exec(readFileSync(path.join(dir, m, 'migration.sql'), 'utf8'));

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
const cuid = (p, i) => `c${p}${String(i).padStart(6, '0')}legacy`;
const hash = bcrypt.hashSync(args.password, 10);
const base = Date.UTC(2026, 0, 20, 2, 0, 0);
const ms = (d) => base + d * 3_600_000;

const users = [];
db.exec('BEGIN');
const insU = db.prepare('INSERT INTO "User" (id, email, name, passwordHash, role, phone, provinceId, districtId, wardId, street, addressNote, createdAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
insU.run(cuid('u', 0), 'Admin.Hiimi@Gmail.com', 'Chủ shop', hash, 'ADMIN', '0916846860', 1, 5, 9, '850 Láng', null, ms(0));
users.push(cuid('u', 0));
for (let i = 1; i <= 60; i++) {
  const id = cuid('u', i);
  // half the rows use Prisma's integer-ms encoding, the rest the CURRENT_TIMESTAMP text default
  const created = i % 2 ? ms(i) : new Date(ms(i)).toISOString().replace('T', ' ').slice(0, 19);
  insU.run(id, `khach${i}@gmail.com`, pick(['Nguyễn Thị Hoa', "O'Neil Trần", 'Lê Văn "Bin"', 'Phạm Mai']), hash, 'USER', `09${String(10000000 + i * 7919).slice(0, 8)}`, pick([1, 79, 31, null]), i % 3 ? 5 : null, i % 3 ? 9 : null, i % 4 ? `${i} Ngõ Láng` : null, i % 5 ? null : 'Gọi trước khi giao', created);
  users.push(id);
}
const products = [];
const insP = db.prepare('INSERT INTO "Product" (id, name, slug, price, quantity, description, category, imagesJson, isActive, wholesalePrice, wholesaleQty, weightGram, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
for (let i = 1; i <= 40; i++) {
  const id = cuid('p', i);
  const price = 39000 + (i % 9) * 10000;
  const imgs = JSON.stringify(i % 3 ? [`/uploads/p${i}-a.jpg`, `/uploads/p${i}-b.png`] : [`/img${(i % 7) + 1}.jpg`]);
  insP.run(id, `Sản phẩm len số ${i} – "đặc biệt"`, `san-pham-len-${i}`, price, i % 11 ? 5 + (i % 20) : 0, `Mô tả có dấu nháy ' và xuống dòng\nDòng ${i}`, pick(['Gấu bông', 'Móc khóa', 'Hoa len', 'Túi len']), imgs, i % 13 ? 1 : 0, i % 4 ? null : price - 5000, i % 4 ? null : 20, i % 6 ? 50 + i * 10 : 0, ms(i), ms(i + 100));
  products.push({ id, price, name: `Sản phẩm len số ${i}`, imgs: JSON.parse(imgs) });
}
const STATUSES = ['CHO_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_COC', 'CHO_DUYET_GIAO_DICH', 'DA_COC', 'DA_XAC_NHAN_GIAO_DICH', 'DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT', 'HUY'];
const insO = db.prepare('INSERT INTO "Order" (id, code, status, userId, itemsTotal, shippingFee, total, depositAmount, remainingAmount, paymentMethod, depositChannel, shippingName, shippingPhone, shippingAddress, note, payerName, depositProofUrl, depositDeclaredAt, depositApprovedAt, makingStartedAt, shippedAt, completedAt, createdAt, updatedAt, stockDeductedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
const insI = db.prepare('INSERT INTO "OrderItem" (id, orderId, productId, nameSnapshot, priceSnapshot, quantity, imageSnapshot) VALUES (?,?,?,?,?,?,?)');
const insE = db.prepare('INSERT INTO "OrderEvent" (id, orderId, type, note, createdAt) VALUES (?,?,?,?,?)');
const insT = db.prepare('INSERT INTO "BankTransaction" (id, bank, amount, content, occurredAt, createdAt, matchedOrderId) VALUES (?,?,?,?,?,?,?)');
let itemN = 0, evN = 0, txN = 0;
for (let i = 1; i <= N; i++) {
  const id = cuid('o', i);
  const status = STATUSES[i % STATUSES.length];
  const pay = i % 3 ? 'COD' : 'BANK_TRANSFER';
  const lines = Array.from({ length: 1 + (i % 4) }, () => ({ p: pick(products), q: 1 + Math.floor(rnd() * (i % 17 ? 3 : 35)) }));
  const itemsTotal = lines.reduce((s, l) => s + l.p.price * l.q, 0);
  const ship = pick([0, 17000, 31000, 43000, 56000]);
  const total = itemsTotal + ship;
  const deposit = pay === 'COD' ? Math.round((total * 0.3) / 1000) * 1000 : total;
  const t0 = 200 + i * 2;
  const paid = ['DA_COC', 'DA_XAC_NHAN_GIAO_DICH', 'DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT'].includes(status);
  insO.run(id, `HIIMI${String(1000 + i)}`, status, pick(users.slice(1)), itemsTotal, ship, total, deposit, total - deposit, pay, 'TIMO', pick(['Nguyễn Thị Hoa', "D'Angelo"]), '0912345678', `${i} Láng, Phường Láng, Quận Đống Đa, Thành phố Hà Nội`, i % 5 ? null : 'Gói quà giúp em 🎁', paid ? 'NGUYEN THI HOA' : null, null, null, paid ? ms(t0 + 1) : null, ['DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT'].includes(status) ? ms(t0 + 5) : null, ['DANG_GIAO', 'HOAN_TAT'].includes(status) ? ms(t0 + 30) : null, status === 'HOAN_TAT' ? ms(t0 + 80) : null, i % 2 ? ms(t0) : new Date(ms(t0)).toISOString().replace('T', ' ').slice(0, 19), ms(t0 + 81), paid ? ms(t0 + 1) : null);
  for (const l of lines) insI.run(`ci${++itemN}`, id, l.p.id, l.p.name, l.p.price, l.q, l.p.imgs[0]);
  insE.run(`ce${++evN}`, id, 'PLACED', null, ms(t0));
  if (paid) insE.run(`ce${++evN}`, id, 'DEPOSIT_APPROVED', 'Đối soát tự động', ms(t0 + 1));
  if (status === 'HUY') insE.run(`ce${++evN}`, id, 'CANCELED', 'Khách đổi ý – "hủy giúp"', ms(t0 + 2));
  if (paid) insT.run(`ct${++txN}`, 'TIMO', deposit, `HIIMI${1000 + i} chuyen khoan`, ms(t0 + 1), ms(t0 + 1), id);
}
insT.run(`ct${++txN}`, 'TIMO', 123000, 'giao dich khong khop', null, ms(5), null);
db.prepare('INSERT INTO "EmailOtp" (email, name, passwordHash, codeHash, attempts, expiresAt, updatedAt) VALUES (?,?,?,?,?,?,?)').run('pending@gmail.com', 'P', hash, 'x', 0, ms(999), ms(998));
db.exec('COMMIT');
console.log(JSON.stringify({ users: users.length, products: products.length, orders: N, items: itemN, events: evN, bankTx: txN }));
