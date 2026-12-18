# Tiệm Len Hiimi

Website bán đồ móc len thủ công: khách đặt hàng và thanh toán cọc qua VietQR, shop quản lý đơn, sản phẩm và doanh thu (React + Cloudflare Workers + D1).

**Demo:** https://tiem-len-hiimi.pages.dev — tài khoản `admin@hiimi.demo` (quản trị), `khachdemo.hiimi@gmail.com` (khách); mật khẩu demo ghi trong CV. Thanh toán trên bản demo là giả lập.

## Dự án dùng để làm gì

Shop đồ len thủ công bán qua mạng xã hội thường nhận đơn qua tin nhắn, kiểm tra chuyển khoản bằng tay và dễ sót đơn. Tiệm Len Hiimi đưa việc đó lên một website riêng:

- Khách tự xem sản phẩm, đặt hàng, chọn trả đủ hoặc cọc 30% và quét mã VietQR.
- Shop được báo đơn mới; cọc được đối soát tự động qua email ngân hàng hoặc duyệt tay.
- Theo dõi đơn theo từng bước: làm hàng, giao hàng, hoàn tất.
- Shop tự sửa sản phẩm, nội dung trang và xem doanh thu mà không cần lập trình viên.

## Cài và chạy

Cần Node.js 22.5 trở lên.

```bash
npm ci && npm --prefix worker ci
npm run db:migrate:local
HIIMI_PASSWORD='mat-khau-manh' node worker/scripts/create-user.mjs --email admin@example.com --role ADMIN > /tmp/admin.sql
(cd worker && npx wrangler d1 execute tiem-len --local --file /tmp/admin.sql)
npm run build && npm run dev:api
```

Mở http://127.0.0.1:8787.

## Cách dùng

- **Khách:** xem sản phẩm → thêm vào giỏ → đặt hàng (chuyển khoản 100% hoặc cọc 30% + COD) → quét QR → theo dõi đơn.
- **Shop (admin):** vào `/admin` → duyệt cọc → cập nhật trạng thái làm hàng, giao hàng → quản lý sản phẩm, nội dung trang → xem báo cáo doanh thu.

## Kiểm thử

`npm test` (giao diện) · `npm --prefix worker test` (API trên D1 cục bộ)

Tài liệu chi tiết: [docs/CHI_TIET.md](docs/CHI_TIET.md) · [QA_PORTFOLIO.md](QA_PORTFOLIO.md)
