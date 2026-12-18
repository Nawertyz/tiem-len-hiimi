#!/usr/bin/env node
/**
 * Dữ liệu mẫu qua API admin (thay prisma/seed.js): 10 sản phẩm (có cân nặng để tính ship), nội dung trang.
 * Chỉ dùng cho demo/kiểm thử. HIIMI_EMAIL / HIIMI_PASSWORD là tài khoản admin.
 */
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const API = String(args.api).replace(/\/$/, '');
let cookie = '';
async function call(method, path, body) {
  const r = await fetch(`${API}/api${path}`, { method, headers: { 'content-type': 'application/json', cookie, origin: API }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${JSON.stringify(j)}`);
  return j;
}
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
await call('POST', '/auth/login', { email: process.env.HIIMI_EMAIL, password: process.env.HIIMI_PASSWORD });
const products = [
  ['Gấu bông móc len Teddy', 189000, 'Gấu bông', 'Gấu Teddy mềm, móc tay thủ công, phù hợp làm quà.', '/brand-product-1.jpg', 320, 179000, 30],
  ['Móc khóa len hình mèo', 59000, 'Móc khóa', 'Móc khóa nhỏ xinh, bền, nhẹ.', '/brand-product-2.jpg', 30],
  ['Hoa tulip móc len', 79000, 'Hoa len', 'Tulip móc len dùng decor hoặc tặng bạn bè.', '/brand-product-3.jpg', 60],
  ['Túi xách len mini', 249000, 'Túi len', 'Túi mini đi chơi, phối đồ xinh.', '/brand-product-4.jpg', 280],
  ['Mũ beanie móc len', 159000, 'Mũ len', 'Mũ beanie ấm áp, form dễ đội.', '/brand-product-5.jpg', 150],
  ['Thỏ mini móc len', 129000, 'Thú mini', 'Thỏ mini đáng yêu, để bàn học.', '/brand-product-6.jpg', 90],
  ['Móc khóa trái tim', 49000, 'Móc khóa', 'Trái tim nhỏ xinh, nhiều màu.', '/brand-product-7.jpg', 25],
  ['Bó hoa cúc len', 99000, 'Hoa len', 'Bó hoa cúc len bền đẹp, không héo.', '/brand-product-1.jpg', 120],
  ['Ốp AirPods móc len', 89000, 'Phụ kiện', 'Ốp AirPods bằng len, bảo vệ và dễ thương.', '/brand-product-2.jpg', 40],
  ['Búp bê len mini', 219000, 'Búp bê', 'Búp bê mini handmade, có thể đặt màu theo yêu cầu.', '/brand-product-3.jpg', 200],
];
const ids = [];
for (const [name, price, category, description, img, weight, wp, wq] of products) {
  const r = await call('POST', '/admin/products', { name, slug: slugify(name), price, quantity: 20, description, category, images: [img], weightGram: weight, wholesalePrice: wp ?? null, wholesaleQty: wq ?? null });
  ids.push(r.id);
}
await call('PATCH', '/admin/site', { featuredProductIds: ids.slice(0, 6) });
console.log(JSON.stringify({ products: ids.length }));
