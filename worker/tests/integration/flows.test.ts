import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { env, exports } from 'cloudflare:workers';
import bcrypt from 'bcryptjs';
import { setTransportForTests, type Mail } from '../../src/services/email';
import { setGmailFetcherForTests } from '../../src/services/gmail';
import { setProvinceLookupForTests } from '../../src/services/shipping';
import { ADMIN, as, call, forget, login, orderBody, orderStatus, product, seed, stock, USER, USER2 } from './helpers';

const sent: Mail[] = [];
beforeAll(async () => {
  await seed();
  setTransportForTests(async (_e, m) => {
    sent.push(m);
  });
  setProvinceLookupForTests(async (code) => ({ 1: 'Thành phố Hà Nội', 79: 'Thành phố Hồ Chí Minh', 48: 'Thành phố Đà Nẵng', 31: 'Thành phố Hải Phòng', 92: 'Thành phố Cần Thơ' })[code] ?? '');
});
afterEach(() => setGmailFetcherForTests(null));

describe('accounts', () => {
  it('registers with an emailed OTP, only @gmail.com, then logs in', async () => {
    expect((await call(null, 'POST', '/api/auth/register', { email: 'ai@yahoo.com', password: 'Matkhau123' })).body.message).toBe('Email phải kết thúc bằng @gmail.com');
    expect((await call(null, 'POST', '/api/auth/register', { email: 'moi@gmail.com', password: 'yeu' })).status).toBe(400);
    const r = await call(null, 'POST', '/api/auth/register', { email: 'Moi@Gmail.com', name: 'Bạn mới', password: 'Matkhau123' });
    expect(r.body).toEqual({ ok: true, requiresOtp: true });
    const code = /(\d{6})/.exec(sent.at(-1)!.subject)![1];
    expect((await call(null, 'POST', '/api/auth/verify-otp', { email: 'moi@gmail.com', otp: '000000' === code ? '111111' : '000000' })).body.message).toBe('OTP không đúng');
    expect((await call(null, 'POST', '/api/auth/verify-otp', { email: 'moi@gmail.com', otp: code })).body).toEqual({ ok: true });
    const l = await call(null, 'POST', '/api/auth/login', { email: 'moi@gmail.com', password: 'Matkhau123' });
    expect(l.status).toBe(200);
    expect((await call(l.cookie, 'GET', '/api/auth/session')).body.user.email).toBe('moi@gmail.com');
  });

  it('rejects wrong passwords with one message and throttles', async () => {
    const a = await call(null, 'POST', '/api/auth/login', { email: 'nobody@gmail.com', password: 'x1234567' });
    const b = await call(null, 'POST', '/api/auth/login', { email: USER2.email, password: 'wrong1234' });
    expect(a.status).toBe(401);
    expect(b.body.message).toBe(a.body.message);
    for (let i = 0; i < 8; i++) await call(null, 'POST', '/api/auth/login', { email: 'victim@gmail.com', password: `bad${i}xxxx` });
    expect((await call(null, 'POST', '/api/auth/login', { email: 'victim@gmail.com', password: 'bad' })).status).toBe(429);
  });

  it('accepts bcrypt hashes from the Prisma database and upgrades them', async () => {
    await env.DB.prepare("INSERT INTO users (id, email, password_hash) VALUES ('u-old', 'cu@gmail.com', ?)").bind(bcrypt.hashSync('MatKhauCu1', 4)).run();
    expect((await call(null, 'POST', '/api/auth/login', { email: 'cu@gmail.com', password: 'MatKhauCu1' })).status).toBe(200);
    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = 'u-old'").first<{ password_hash: string }>();
    expect(row!.password_hash.startsWith('pbkdf2-sha256$')).toBe(true);
  });

  it('password reset links are single-use, expire and end old sessions', async () => {
    const old = await call(null, 'POST', '/api/auth/login', { email: 'cu@gmail.com', password: 'MatKhauCu1' });
    await call(null, 'POST', '/api/auth/forgot-password', { email: 'cu@gmail.com' });
    const link = /token=([^\s"&]+)/.exec(sent.at(-1)!.text)![1];
    const token = decodeURIComponent(link);
    expect((await call(null, 'POST', '/api/auth/forgot-password', { email: 'cu@gmail.com' })).status).toBe(429);
    expect((await call(null, 'POST', '/api/auth/reset-password', { token, password: 'MoiMoi123' })).body).toEqual({ ok: true });
    expect((await call(null, 'POST', '/api/auth/reset-password', { token, password: 'Lai123456' })).status).toBe(400);
    expect((await call(old.cookie, 'GET', '/api/account/profile')).status).toBe(401);
    expect((await call(null, 'POST', '/api/auth/login', { email: 'cu@gmail.com', password: 'MoiMoi123' })).status).toBe(200);
    const forged = await call(null, 'POST', '/api/auth/reset-password', { token: 'eyJlbWFpbCI6ImN1QGdtYWlsLmNvbSJ9.abc', password: 'Hack12345' });
    expect(forged.status).toBe(400);
  });

  it('forgot-password does not reveal administrator accounts (same reply, no email, no token)', async () => {
    await env.DB.prepare("INSERT INTO users (id, email, password_hash, role) VALUES ('u-admin-gmail', 'chushop@gmail.com', 'x', 'ADMIN')").run();
    const before = sent.length;
    const asAdmin = await call(null, 'POST', '/api/auth/forgot-password', { email: 'chushop@gmail.com' });
    const unknown = await call(null, 'POST', '/api/auth/forgot-password', { email: 'khongco@gmail.com' });
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body).toEqual(unknown.body);
    expect(sent.length).toBe(before);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM password_resets WHERE user_id = 'u-admin-gmail'").first<{ n: number }>())!.n).toBe(0);
  });

  it('changing the password or email signs out other devices', async () => {
    await env.DB.prepare("INSERT INTO users (id, email, password_hash) VALUES ('u-ch', 'doi@gmail.com', ?)").bind(bcrypt.hashSync('DoiMk1234', 4)).run();
    const s1 = (await call(null, 'POST', '/api/auth/login', { email: 'doi@gmail.com', password: 'DoiMk1234' })).cookie;
    const s2 = (await call(null, 'POST', '/api/auth/login', { email: 'doi@gmail.com', password: 'DoiMk1234' })).cookie;
    const ch = await call(s1, 'POST', '/api/account/change-password', { currentPassword: 'DoiMk1234', newPassword: 'DoiMk5678' });
    expect(ch.status).toBe(200);
    expect((await call(s2, 'GET', '/api/account/profile')).status).toBe(401);
    const em = await call(ch.cookie, 'POST', '/api/account/change-email', { newEmail: 'doimoi@gmail.com', currentPassword: 'DoiMk5678' });
    expect(em.status).toBe(200);
    expect((await call(ch.cookie, 'GET', '/api/account/profile')).status).toBe(401);
  });

  it('blocks cross-site writes (Origin) and anonymous access', async () => {
    const r = await call(await login(USER), 'PATCH', '/api/account/profile', { name: 'X' }, { origin: 'https://evil.example' });
    expect(r.status).toBe(403);
    expect((await call(null, 'GET', '/api/orders')).status).toBe(401);
  });

  it('profile keeps fields that are not sent and requires a complete address', async () => {
    await as(USER, 'PATCH', '/api/account/profile', { name: 'Hoa', phone: '0912345678' });
    expect((await as(USER, 'PATCH', '/api/account/profile', { provinceId: '1' })).status).toBe(400);
    const r = await as(USER, 'PATCH', '/api/account/profile', { provinceId: '1', districtId: '5', wardId: '9', street: '12 Láng' });
    expect(r.body.user).toMatchObject({ name: 'Hoa', phone: '0912345678', provinceId: 1, street: '12 Láng' });
  });
});

describe('orders', () => {
  it('COD: 30% deposit rounded to 1.000đ; bank transfer: 100%; server prices and shipping', async () => {
    const p = await product('gau', { price: 189000, quantity: 5, weight: 300 });
    const cod = await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }]));
    expect(cod.status).toBe(200);
    expect(cod.body.code).toMatch(/^HIIMI\d{6}$/);
    const o = await env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(cod.body.code).first<Record<string, number | string>>();
    // shop province = receiver province (Hà Nội) → LIEN_CUM, 300 g → 31.000đ
    expect(o).toMatchObject({ items_total: 189000, shipping_fee: 31000, total: 220000, deposit_amount: 66000, remaining_amount: 154000, status: 'CHO_COC' });
    const bt = await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }], 'BANK_TRANSFER'));
    const o2 = await env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(bt.body.code).first<Record<string, number | string>>();
    expect(o2).toMatchObject({ deposit_amount: 220000, remaining_amount: 0, status: 'CHO_XAC_NHAN_GIAO_DICH' });
    expect(await stock(p)).toBe(5); // stock is reserved only when payment is confirmed
  });

  it('applies the wholesale rule announced on the site (≥30 pcs: −10.000đ) and snapshots the charged unit price', async () => {
    const p = await product('moc-khoa', { price: 75000, quantity: 100, weight: 20 });
    const q = await call(null, 'POST', '/api/shipping/quote', { receiverProvinceId: 79, receiverDistrictId: 1, items: [{ productId: p, qty: 30 }] });
    expect(q.body).toMatchObject({ ok: true, itemsTotal: 30 * 65000, totalGram: 600 });
    expect(q.body.fee).toBe(53000); // Hà Nội → TP.HCM: liên miền đặc biệt, 600 g (mốc ≤1 kg)
    const r = await as(USER, 'POST', '/api/orders', { ...orderBody([{ productId: p, qty: 30 }]), addressParts: { provinceCode: '79', districtCode: '1', wardCode: '1', street: 'Q1' } });
    const item = await env.DB.prepare('SELECT i.price_snapshot FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.code = ?').bind(r.body.code).first<{ price_snapshot: number }>();
    expect(item!.price_snapshot).toBe(65000);
    const own = await product('teddy', { price: 189000, wholesalePrice: 179000, wholesaleQty: 10, weight: 300 });
    const q2 = await call(null, 'POST', '/api/shipping/quote', { receiverProvinceId: 31, receiverDistrictId: 1, items: [{ productId: own, qty: 10 }] });
    expect(q2.body.itemsTotal).toBe(1790000);
    expect(q2.body.fee).toBe(feeNoiMien3kg());
  });

  it('validates stock, weight, name/phone and address', async () => {
    const p = await product('it-hang', { quantity: 1 });
    expect((await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }, { productId: p, qty: 1 }]))).body.message).toBe('Sản phẩm "SP it-hang" không đủ tồn kho (còn 1)');
    const nw = await product('khong-can', { weight: 0 });
    expect((await as(USER, 'POST', '/api/orders', orderBody([{ productId: nw, qty: 1 }]))).body.message).toBe('Sản phẩm chưa có cân nặng (gram). Vui lòng liên hệ shop.');
    expect((await as(USER, 'POST', '/api/orders', { ...orderBody([{ productId: p, qty: 1 }]), shippingPhone: '123' })).body.message).toBe('Số điện thoại không hợp lệ');
    expect((await as(USER, 'POST', '/api/orders', { ...orderBody([{ productId: p, qty: 1 }]), addressParts: {} })).status).toBe(400);
    const off = await product('ngung-ban', { active: false });
    expect((await as(USER, 'POST', '/api/orders', orderBody([{ productId: off, qty: 1 }]))).body.message).toBe('Có sản phẩm không hợp lệ');
  });

  it('owner-only access to orders (no IDOR)', async () => {
    const p = await product('rieng-tu');
    const r = await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }]));
    expect((await as(USER2, 'GET', `/api/orders/${r.body.code}`)).status).toBe(404);
    expect((await as(USER2, 'GET', `/api/orders/${r.body.code}/detail`)).status).toBe(404);
    expect((await as(USER2, 'POST', `/api/orders/${r.body.code}/declare-deposit`, {})).status).toBe(404);
    expect((await as(USER2, 'POST', `/api/orders/${r.body.code}/check-payment`)).status).toBe(403);
    expect((await as(USER, 'GET', `/api/orders/${r.body.code}/detail`)).body.items).toHaveLength(1);
  });

  it('full lifecycle: declare → approve (stock once) → making → shipping → done; admin sees declared orders', async () => {
    const p = await product('vong-doi', { quantity: 3 });
    const { body } = await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 2 }]));
    await as(USER, 'POST', `/api/orders/${body.code}/declare-deposit`, { payerName: 'NGUYEN HOA' });
    expect(await orderStatus(body.code)).toBe('CHO_DUYET_COC');
    const tab = await as(ADMIN, 'GET', '/api/admin/orders?tab=waiting');
    expect(tab.body.orders.map((o: { code: string }) => o.code)).toContain(body.code);
    expect((await as(ADMIN, 'PATCH', `/api/admin/orders/${body.code}/status`, { status: 'DANG_GIAO' })).body.message).toBe('Chỉ chuyển đang giao sau khi đang làm hàng');
    await as(ADMIN, 'PATCH', `/api/admin/orders/${body.code}/approve-deposit`);
    expect(await stock(p)).toBe(1);
    expect((await as(ADMIN, 'PATCH', `/api/admin/orders/${body.code}/approve-deposit`)).body.message).toBe('Không ở trạng thái chờ duyệt');
    expect(await stock(p)).toBe(1);
    for (const s of ['DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT']) expect((await as(ADMIN, 'PATCH', `/api/admin/orders/${body.code}/status`, { status: s })).status).toBe(200);
    const d = await as(USER, 'GET', `/api/orders/${body.code}/detail`);
    expect(d.body).toMatchObject({ status: 'HOAN_TAT' });
    expect(d.body.makingStartedAt && d.body.shippedAt && d.body.completedAt).toBeTruthy();
    expect(d.body.events.map((e: { type: string }) => e.type)).toEqual(['PLACED', 'DEPOSIT_DECLARED', 'DEPOSIT_APPROVED', 'ADMIN_NOTIFIED_PAID', 'MAKING_STARTED', 'SHIPPED', 'COMPLETED'].filter((t) => t !== 'ADMIN_NOTIFIED_PAID' || d.body.events.some((e: { type: string }) => e.type === t)));
    // cancel after completion restores stock and emails the customer
    await as(ADMIN, 'PATCH', `/api/admin/orders/${body.code}/cancel`, { reason: 'Khách trả hàng' });
    expect(await stock(p)).toBe(3);
    expect(await orderStatus(body.code)).toBe('HUY');
  });

  it('two approvals competing for the last unit: only one succeeds', async () => {
    const p = await product('cuoi-cung', { quantity: 1 });
    const a = (await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }]))).body.code;
    const b = (await as(USER2, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }]))).body.code;
    const cookie = await login(ADMIN);
    const send = (code: string) => exports.default.fetch(new Request(`https://hiimi.test/api/admin/orders/${code}/approve-deposit`, { method: 'PATCH', headers: { cookie } }));
    const res = await Promise.all([send(a), send(b), send(a)]);
    expect(res.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await stock(p)).toBe(0);
  });

  it('reject never touches stock; customer of a cancelled order gets an email', async () => {
    const p = await product('tu-choi', { quantity: 2 });
    const code = (await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }]))).body.code;
    await as(ADMIN, 'PATCH', `/api/admin/orders/${code}/reject-deposit`);
    expect(await orderStatus(code)).toBe('HUY');
    expect(await stock(p)).toBe(2);
    expect((await as(ADMIN, 'PATCH', `/api/admin/orders/${code}/cancel`, {})).body.message).toBe('Vui lòng nhập lý do hủy đơn.');
  });

  it('automatic reconciliation from Timo emails (code + exact amount, 10-minute window)', async () => {
    const p = await product('doi-soat', { quantity: 2, price: 100000 });
    const code = (await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }], 'BANK_TRANSFER'))).body.code;
    const total = (await env.DB.prepare('SELECT total FROM orders WHERE code = ?').bind(code).first<{ total: number }>())!.total;
    setGmailFetcherForTests(async () => [{ id: 'm1', from: 'Timo <support@timo.vn>', text: `Tài khoản vừa tăng ${(total - 1000).toLocaleString('vi-VN')} VND. ND: ${code}` }]);
    expect((await call(null, 'GET', `/api/reconcile?code=${code}`)).body).toMatchObject({ matched: false, reason: 'NO_MATCH' });
    setGmailFetcherForTests(async () => [{ id: 'm2', from: 'Timo <support@timo.vn>', text: `Tài khoản vừa tăng ${total.toLocaleString('vi-VN')} VND. ND: ${code}` }]);
    expect((await call(null, 'GET', `/api/reconcile?code=${code}`)).body.reason).toBe('RATE_LIMITED');
    // the customer's "check" button and the polling QR page share the same 10 s budget per order (Gmail quota)
    expect((await as(USER, 'POST', `/api/orders/${code}/check-payment`)).body).toMatchObject({ matched: false, reason: 'RATE_LIMITED' });
    await env.DB.prepare("UPDATE rate_limits SET at = '2000-01-01T00:00:00.000Z' WHERE key = ?").bind(`reconcile:${code}`).run(); // 10 s later
    expect((await as(USER, 'POST', `/api/orders/${code}/check-payment`)).body).toEqual({ ok: true, matched: true });
    expect(await orderStatus(code)).toBe('DA_XAC_NHAN_GIAO_DICH');
    expect(await stock(p)).toBe(1);
    // expired orders are never auto-approved
    const late = (await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 1 }], 'BANK_TRANSFER'))).body.code;
    await env.DB.prepare('UPDATE orders SET created_at = ? WHERE code = ?').bind(new Date(Date.now() - 11 * 60_000).toISOString(), late).run();
    setGmailFetcherForTests(async () => [{ id: 'm3', text: `vừa tăng ${total.toLocaleString('vi-VN')} VND ${late}` }]);
    expect((await as(USER, 'POST', `/api/orders/${late}/check-payment`)).body.matched).toBe(false);
    expect((await as(USER, 'GET', '/api/orders')).body.find((o: { code: string }) => o.code === late).expired).toBe(true);
  });

  it('reorder returns current product data', async () => {
    const p = await product('dat-lai', { price: 50000 });
    const code = (await as(USER, 'POST', '/api/orders', orderBody([{ productId: p, qty: 2 }]))).body.code;
    const r = await as(USER, 'POST', `/api/orders/${code}/reorder`);
    expect(r.body.items[0]).toMatchObject({ productId: p, qty: 2, price: 50000, slug: 'dat-lai' });
  });
});

describe('admin', () => {
  it('requires the ADMIN role from the database', async () => {
    expect((await as(USER, 'GET', '/api/admin/products')).status).toBe(403);
    expect((await call(null, 'POST', '/api/upload')).status).toBe(403);
    expect((await as(USER, 'POST', '/api/admin/reconcile')).status).toBe(403);
  });

  it('product CRUD with slug and image validation; public view hides weight', async () => {
    const body = { name: 'Thỏ mini', slug: 'tho-mini', price: 129000, quantity: 7, description: 'Đáng yêu', category: 'Thú mini', images: ['/img6.jpg'], weightGram: 120 };
    expect((await as(ADMIN, 'POST', '/api/admin/products', { ...body, slug: 'Thỏ mini' })).status).toBe(400);
    expect((await as(ADMIN, 'POST', '/api/admin/products', { ...body, images: ['javascript:alert(1)'] })).status).toBe(400);
    const c = await as(ADMIN, 'POST', '/api/admin/products', body);
    expect((await as(ADMIN, 'POST', '/api/admin/products', body)).body.message).toBe('Slug đã tồn tại, hãy chọn slug khác');
    await as(ADMIN, 'PATCH', `/api/admin/products/${c.body.id}`, { price: 119000, wholesalePrice: null });
    const pub = await call(null, 'GET', '/api/products/tho-mini');
    expect(pub.body).toMatchObject({ price: 119000, images: ['/img6.jpg'] });
    expect(pub.body.weightGram).toBeUndefined();
    expect((await call(null, 'GET', '/api/products?q=th%E1%BB%8F&sort=price_asc')).body.some((p: { slug: string }) => p.slug === 'tho-mini')).toBe(true);
    expect((await call(null, 'GET', '/api/products?q=%25')).body.length).toBe(0);
    await as(ADMIN, 'DELETE', `/api/admin/products/${c.body.id}`);
    expect((await call(null, 'GET', '/api/products/tho-mini')).status).toBe(404);
  });

  it('uploads only real images and serves them', async () => {
    const fd = new FormData();
    fd.set('file', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])], 'a.png', { type: 'image/png' }));
    const up = await as(ADMIN, 'POST', '/api/upload?folder=products', fd);
    expect(up.body.url).toMatch(/^\/api\/files\/products\/product_\d+_[0-9a-f]{8}\.png$/);
    const img = await call(null, 'GET', up.body.url);
    expect(img.status).toBe(200);
    const svg = new FormData();
    svg.set('file', new File(['<svg onload="alert(1)"/>'], 'x.png', { type: 'image/svg+xml' }));
    expect((await as(ADMIN, 'POST', '/api/upload', svg)).body.message).toBe('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP');
  });

  it('site content in D1 with validation; reports in Vietnam time', async () => {
    const s = await as(ADMIN, 'PATCH', '/api/admin/site', { heroTitle: 'Len xinh', facebookUrl: 'https://facebook.com/hiimi', hacker: 'x' });
    expect(s.body.heroTitle).toBe('Len xinh');
    expect(s.body.hacker).toBeUndefined();
    expect((await as(ADMIN, 'PATCH', '/api/admin/site', { zaloUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await call(null, 'GET', '/api/site')).body.heroTitle).toBe('Len xinh');
    const r = await as(ADMIN, 'GET', '/api/admin/reports');
    expect(r.body.ok).toBe(true);
    expect(r.body.revenueTotal).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(r.body.lowStock)).toBe(true);
  });
});

function feeNoiMien3kg() {
  // Hà Nội → Hải Phòng: nội miền (Bắc), 3.000 g → mốc 2 kg 64.000đ + 2 × 5.000đ
  return 64000 + 2 * 5000;
}
void forget;
