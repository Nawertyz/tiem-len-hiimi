# Ma trận truy vết yêu cầu (RTM)

| Yêu cầu | Chức năng bản cũ | Màn hình / API bản 2.0 | Kiểm thử | Trạng thái |
|---|---|---|---|---|
| FR-01 Trang chủ | app/page.tsx | `/`, GET /site, /products?ids= | E2E-P1/P2 | ✔ |
| FR-02 Danh sách, tìm, lọc | app/products | `/products`, GET /products | E2E-01 | ✔ |
| FR-03 Chi tiết sản phẩm | products/[slug] | `/products/:slug` | E2E-02, IT-19 | ✔ |
| FR-04 Giỏ hàng | CartContext, cart | `/cart` | FE cart ×3, E2E-02 | ✔ |
| FR-05 Đăng ký OTP / đăng nhập / quên mật khẩu | api/auth/* + NextAuth | /auth/* | IT-01…05 | ✔ |
| FR-06 Hồ sơ, đổi mật khẩu/email | api/account/* | `/account`, /account/* | IT-06, IT-08 | ✔ |
| FR-07 Thanh toán COD/CK, phí ship | checkout, api/orders, api/shipping/quote | `/checkout`, POST /orders, /shipping/quote | IT-09…11, E2E-02 | ✔ |
| FR-08 Trang QR, báo đã CK | checkout/deposit | `/checkout/deposit/:code`, /orders/:code, declare-deposit | IT-13, IT-16, E2E-02 | ✔ |
| FR-09 Đơn của tôi, đặt lại | orders, api/orders/[code]/reorder | `/orders`, `/orders/:code` | IT-12, IT-17, E2E-03 | ✔ |
| FR-10 Liên hệ | api/contact | `/contact`, POST /contact | E2E-P1, review | ✔ (email thật NOT RUN) |
| FR-11 Admin đơn hàng | admin/orders, api/admin/orders/* | `/admin/orders`, /admin/orders/* | IT-13…15, E2E-05 | ✔ |
| FR-12 Admin sản phẩm + ảnh | admin/products, api/upload | `/admin/products`, /admin/products, /upload | IT-19/20, E2E-07 | ✔ |
| FR-13 Nội dung trang | admin/site, data/site.json | `/admin/site`, /admin/site | IT-21, E2E-06 | ✔ |
| FR-14 Báo cáo | admin/reports | `/admin/reports` | IT-21, E2E-06 | ✔ |
| FR-15 Đối soát Timo | lib/gmailReconcile, api/reconcile | cron, /reconcile, check-payment, /admin/reconcile | IT-16 | ✔ (Gmail thật NOT RUN) |
| FR-16 Email | lib/*Email, otp | services/email + email_outbox | IT-01/04/15 (giả lập) | ✔ (SMTP thật NOT RUN) |
| — Nhập giao dịch ngân hàng tay | 2 route trùng (không có giao diện) | POST /api/admin/bank-transactions | review | ✔ |
| NFR-01 Cloudflare Free, 1 DB | – | wrangler.jsonc, D1 tiem-len | D1 remote | ✔ D1 / ✘ Worker BLOCKED |
| NFR-02 Hiệu năng | – | – | bench | ✔ cục bộ |
| NFR-03 WCAG AA | – | – | axe 26 lượt | ✔ |
| NFR-04 Bảo mật | – | – | IT-02…07,12,18,20 | ✔ |
| NFR-05 Toàn vẹn dữ liệu | – | CHECK/FK/_assert | IT-14, D1 P1–P8 | ✔ |
| NFR-06 Chuyển dữ liệu | Prisma | scripts/migration | 21 bước + remote | ✔ công cụ / NOT RUN dữ liệu thật |
| NFR-07 Tiếng Việt, giờ VN | – | – | IT-21 | ✔ |
