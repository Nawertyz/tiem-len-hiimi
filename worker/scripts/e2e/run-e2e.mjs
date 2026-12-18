#!/usr/bin/env node
/**
 * E2E trên Chrome thật: khách xem hàng → giỏ → thanh toán (COD) → trang QR; admin duyệt → làm hàng → giao → hoàn tất;
 * chụp màn hình desktop 1366 + điện thoại 390, kiểm tra lỗi console/5xx/tràn ngang. Địa giới hành chính
 * (provinces.open-api.vn) được giả lập trong trình duyệt vì môi trường kiểm thử không có Internet.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const a11y = [];
async function axe(page, label) {
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') })));
  a11y.push({ page: label, violations: r });
  return r;
}
import { chromium } from 'playwright-core';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base ?? 'http://127.0.0.1:8787';
const OUT = args.out ?? 'e2e-shots';
mkdirSync(OUT, { recursive: true });
const ADMIN = { email: process.env.HIIMI_EMAIL, password: process.env.HIIMI_PASSWORD };
const CUSTOMER = { email: process.env.HIIMI_CUSTOMER ?? 'khachhang.e2e@gmail.com', password: process.env.HIIMI_CUSTOMER_PASSWORD ?? 'Khach2026x' };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = [];
const problems = [];

async function ctxFor(viewport) {
  const mobile = viewport.width < 500;
  const ctx = await browser.newContext({ viewport, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, bypassCSP: true }); // bypassCSP only so axe-core can be injected; CSP itself is verified separately
  await ctx.route('**/api/locations**', async (route) => {
    const u = new URL(route.request().url());
    const level = u.searchParams.get('level');
    const data = level === 'province' ? [{ code: '1', name: 'Thành phố Hà Nội' }, { code: '79', name: 'Thành phố Hồ Chí Minh' }] : level === 'district' ? [{ code: '5', name: 'Quận Đống Đa' }] : [{ code: '9', name: 'Phường Láng' }];
    await route.fulfill({ json: data });
  });
  await ctx.route(/img\.vietqr\.io/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#fff" stroke="#999"/><text x="150" y="155" font-family="sans-serif" font-size="16" text-anchor="middle" fill="#444">QR mô phỏng (E2E)</text></svg>' }));
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|404)/.test(m.text())) problems.push(`[console ${viewport.width}] ${page.url()} ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`[pageerror ${viewport.width}] ${page.url()} ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 500) problems.push(`[HTTP ${r.status()}] ${r.url()}`); });
  return { ctx, page };
}
async function step(name, fn) {
  try { await fn(); results.push({ name, status: 'PASS' }); } catch (e) { results.push({ name, status: 'FAIL', error: String(e.message ?? e).split('\n')[0] }); }
}
async function noOverflow(page, label) {
  const w = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, ...[...document.querySelectorAll('body *')].map((e) => e.getBoundingClientRect().right)) - window.innerWidth);
  if (w > 1) problems.push(`[overflow] ${label}: ${w}px`);
}
async function login(page, who) {
  await page.goto(`${BASE}/login`);
  await page.locator('input[type=email], input[name=email]').first().fill(who.email);
  await page.locator('input[type=password]').first().fill(who.password);
  await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
}
const PUBLIC = [['home', '/'], ['products', '/products'], ['product', '/products/gau-bong-moc-len-teddy'], ['about', '/about'], ['contact', '/contact'], ['login', '/login'], ['register', '/register']];
let orderCode = '';

for (const [label, viewport] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const { ctx, page } = await ctxFor(viewport);
  await step(`E2E ${label}: trang công khai hiển thị, không tràn ngang`, async () => {
    for (const [name, path] of PUBLIC) {
      await page.goto(`${BASE}${path}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      await noOverflow(page, `${label} ${name}`);
      await axe(page, `${label} ${path}`);
      await page.screenshot({ path: `${OUT}/${label}-${name}.png`, fullPage: true });
    }
    await page.goto(`${BASE}/products`);
    await page.getByText('Gấu bông móc len Teddy').first().waitFor();
  });
  await ctx.close();
}

{
  const { ctx, page } = await ctxFor({ width: 1366, height: 860 });
  await step('E2E-01 Tìm kiếm & lọc sản phẩm', async () => {
    await page.goto(`${BASE}/products`);
    await page.getByLabel('Tìm sản phẩm').fill('móc khóa');
    await Promise.all([page.waitForResponse((r) => r.url().includes('/api/products?') && r.url().includes('q=')), page.getByRole('button', { name: 'Lọc' }).click()]);
    await page.waitForTimeout(300);
    await page.getByText('Móc khóa len hình mèo').first().waitFor();
    await axe(page, 'desktop products-search'); await page.screenshot({ path: `${OUT}/desktop-products-search.png`, fullPage: true });
    if (await page.getByText('Túi xách len mini').count()) throw new Error('filter not applied');
  });
  await step('E2E-02 Thêm vào giỏ, đăng nhập khách, thanh toán COD, tới trang QR', async () => {
    await page.goto(`${BASE}/products/gau-bong-moc-len-teddy`);
    await page.getByRole('button', { name: /Thêm vào giỏ/ }).first().click();
    await login(page, CUSTOMER);
    await page.goto(`${BASE}/cart`);
    await page.waitForLoadState('networkidle');
    await axe(page, 'desktop cart'); await page.screenshot({ path: `${OUT}/desktop-cart.png`, fullPage: true });
    // Regression DEF-T19: a slow profile response must not overwrite what the customer already typed.
    await page.route('**/api/account/profile', async (r) => { await new Promise((res) => setTimeout(res, 1500)); await r.continue(); });
    await page.getByRole('link', { name: /Đặt hàng \(1 sản phẩm\)/ }).click();
    await page.waitForURL(/\/checkout/);
    await page.getByLabel('Họ tên người nhận *').fill('Nguyen Thi Hoa');
    await page.getByLabel('Số điện thoại *').fill('0912345678');
    await page.getByLabel('Chọn Tỉnh/TP').selectOption('1');
    await page.getByLabel('Chọn Quận/Huyện').selectOption('5');
    await page.getByLabel('Chọn Phường/Xã').selectOption('9');
    await page.getByLabel('Số nhà + tên đường *').fill('12 Láng');
    await page.waitForResponse((r) => r.url().includes('/api/account/profile')).catch(() => undefined);
    await page.waitForTimeout(300);
    const typedName = await page.getByLabel('Họ tên người nhận *').inputValue();
    if (typedName !== 'Nguyen Thi Hoa') throw new Error(`prefill overwrote typed name: ${typedName}`);
    await page.getByRole('button', { name: 'COD (cọc 30%)' }).click();
    await page.getByRole('button', { name: /Tạo đơn & lấy QR cọc/ }).waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll('button')].some((b) => /Tạo đơn/.test(b.textContent || '') && b.disabled), null, { timeout: 15000 });
    await axe(page, 'desktop checkout'); await page.screenshot({ path: `${OUT}/desktop-checkout.png`, fullPage: true });
    await page.getByRole('button', { name: /Tạo đơn & lấy QR cọc/ }).click();
    await page.waitForURL(/\/checkout\/deposit\/HIIMI\d+/, { timeout: 15000 });
    orderCode = page.url().split('/').pop();
    await page.getByText(orderCode).first().waitFor();
    await page.waitForFunction(() => !document.body.innerText.includes('Đang tải'));
    await axe(page, 'desktop deposit'); await page.screenshot({ path: `${OUT}/desktop-deposit.png`, fullPage: true });
  });
  await step('E2E-03 Khách xem "Đơn của tôi" và chi tiết đơn', async () => {
    await page.goto(`${BASE}/orders`);
    await page.getByText(orderCode).first().click();
    await page.waitForURL(new RegExp(`/orders/${orderCode}$`));
    await page.getByText('Tóm tắt').waitFor();
    await axe(page, 'desktop order'); await page.screenshot({ path: `${OUT}/desktop-order.png`, fullPage: true });
  });
  await step('E2E-04 Khách không vào được trang admin (API 403)', async () => {
    const r = await page.request.get(`${BASE}/api/admin/orders`);
    const detail = await page.request.get(`${BASE}/api/admin/orders/${orderCode}`);
    if (detail.status() !== 403) throw new Error('Chi tiết đơn qua API quản trị trả ' + detail.status());
    if (r.status() !== 403) throw new Error(`status ${r.status()}`);
  });
  await ctx.close();
}

{
  const { ctx, page } = await ctxFor({ width: 1366, height: 860 });
  page.on('dialog', (d) => d.accept('Khách hủy'));
  await step('E2E-05 Admin duyệt cọc → làm hàng → giao → hoàn tất', async () => {
    await login(page, ADMIN);
    await page.goto(`${BASE}/admin/orders?tab=waiting`);
    await page.getByText(orderCode).first().waitFor();
    await axe(page, 'desktop admin-orders'); await page.screenshot({ path: `${OUT}/desktop-admin-orders.png`, fullPage: true });
    await page.goto(`${BASE}/admin/orders/${orderCode}`);
    await page.waitForLoadState('networkidle');
    await axe(page, 'desktop admin-order'); await page.screenshot({ path: `${OUT}/desktop-admin-order.png`, fullPage: true });
    for (const [name, next] of [[/Xác nhận đã cọc/, 'DA_XAC_NHAN_GIAO_DICH'], [/Bắt đầu làm hàng/, 'DANG_LAM_HANG'], [/Chuyển đang giao/, 'DANG_GIAO'], [/^Hoàn tất$/, 'HOAN_TAT']]) {
      await page.getByRole('button', { name }).first().click();
      await page.waitForFunction(async ([code, st]) => (await (await fetch(`/api/admin/orders/${code}`)).json()).status === st, [orderCode, next], { timeout: 10000 });
    }
    await page.screenshot({ path: `${OUT}/desktop-admin-order-done.png`, fullPage: true });
    const s = await page.request.get(`${BASE}/api/admin/orders/${orderCode}`);
    const j = await s.json();
    if (j.status !== 'HOAN_TAT') throw new Error(`status ${j.status}`);
  });
  await step('E2E-07 Admin thêm sản phẩm qua giao diện, ảnh lớn được thu nhỏ trước khi lưu vào D1', async () => {
    await page.goto(`${BASE}/admin/products/new`);
    await page.getByLabel('Tên sản phẩm *').fill('Khăn len cổ lọ E2E');
    await page.getByLabel('Đường dẫn (slug) *').fill('khan-len-co-lo-e2e');
    await page.getByLabel('Giá bán lẻ (VND) *').fill('259000');
    await page.getByLabel('Số lượng tồn *').fill('7');
    await page.getByLabel('Cân nặng 1 sản phẩm (gram) *').fill('300');
    await page.getByLabel('Danh mục *').selectOption({ index: 1 });
    await page.getByLabel('Mô tả *').fill('Khăn len móc tay, ấm và mềm.');
    const [upload] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/upload') && r.request().method() === 'POST'),
      page.getByLabel(/Ảnh sản phẩm \*/).setInputFiles(process.env.BIG_IMAGE),
    ]);
    const sentBytes = upload.request().postDataBuffer()?.length ?? 0;
    if (!upload.ok()) throw new Error(`upload ${upload.status()}`);
    await page.getByText('Đã chọn: 1 ảnh').waitFor();
    await axe(page, 'desktop admin-product-new-filled'); await page.screenshot({ path: `${OUT}/desktop-admin-product-new-filled.png`, fullPage: true });
    await page.getByRole('button', { name: 'Tạo sản phẩm' }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/new'), { timeout: 15000 });
    const j = await (await page.request.get(`${BASE}/api/products/khan-len-co-lo-e2e`)).json();
    const img = await page.request.get(`${BASE}${(j.product ?? j).images[0]}`);
    const stored = (await img.body()).length;
    const original = (await import('node:fs')).statSync(process.env.BIG_IMAGE).size;
    results.push({ name: '  ↳ kích thước ảnh', status: 'INFO', detail: { originalBytes: original, uploadedBytes: sentBytes, storedBytes: stored } });
    // worst case (pure noise does not compress): must still fit the 1.9 MB server limit; real photos end far smaller
    if (!(stored < 1_900_000 && stored < original / 10)) throw new Error(`image not shrunk: ${original} → ${stored}`);
  });
  await step('E2E-06 Admin trang sản phẩm, báo cáo, nội dung trang', async () => {
    for (const [name, path] of [['admin-products', '/admin/products'], ['admin-reports', '/admin/reports'], ['admin-site', '/admin/site'], ['admin-product-edit', '/admin/products/new']]) {
      await page.goto(`${BASE}${path}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      await noOverflow(page, name);
      await axe(page, `desktop ${path}`);
      await page.screenshot({ path: `${OUT}/desktop-${name}.png`, fullPage: true });
    }
  });
  await ctx.close();
}

await step('A11Y axe-core WCAG 2.1 A/AA: 0 vi phạm trên mọi trang đã quét', async () => {
  const bad = a11y.filter((x) => x.violations.length);
  if (bad.length) throw new Error(bad.map((x) => `${x.page}: ${x.violations.map((v) => `${v.id}×${v.nodes}`).join(',')}`).join(' | '));
});
await browser.close();
const summary = { pass: results.filter((r) => r.status === 'PASS').length, info: results.filter((r) => r.status === 'INFO').map((r) => r.detail), fail: results.filter((r) => r.status === 'FAIL').length, results, problems, a11y };
writeFileSync(`${OUT}/e2e-result.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 1));
process.exit(summary.fail || problems.length ? 1 : 0);
