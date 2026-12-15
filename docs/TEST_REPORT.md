# Kết quả kiểm tra · Tiệm len Hiimi

**Tiệm len Hiimi · 15/12/2026 · qa/cloudflare-readiness**

[Nguồn main](https://github.com/Nawertyz/tiem-len-hiimi/commit/282efde90213d15716e39c0f6f9662e8922723f3) `282efde90213d15716e39c0f6f9662e8922723f3`
[Mã được kiểm tra](https://github.com/Nawertyz/tiem-len-hiimi/commit/604544feb09a5c76e0c04284f5e6cec96372bc89) `604544feb09a5c76e0c04284f5e6cec96372bc89`

[GitHub Actions](https://github.com/Nawertyz/tiem-len-hiimi/actions/runs/49457595471) — success

Linux x64. Công cụ áp dụng theo dự án gồm Node 24.24.0, Python 3.12.16, .NET 8, PostgreSQL 17.12 và Miniflare 5.20261208.1. Mẫu riêng, không truy cập dữ liệu production.

5 nhóm kiểm tra có mã, 4 PASS, 0 FAIL, 1 BLOCKED. Tỷ lệ đạt trong nhóm đã chạy 100.0%. Tỷ lệ thực thi nhóm 80.0%. Không dùng các tỷ lệ này để suy ra độ bao phủ hệ thống.

## Chiến lược

Dùng Node 24 và npm. Cài bằng `npm ci`. Đặt DATABASE_URL trỏ tới SQLite thử nghiệm mới (ví dụ file:qa.db), NEXTAUTH_URL đúng origin và NEXTAUTH_SECRET từ kho bí mật. Xem .env.example cho tích hợp ngoài. Không đưa secret vào Git.

Chạy `npx prisma generate`, `npx prisma migrate deploy`, `npm run build` và `npm start`. Để phát triển dùng `npm run dev`. Không chạy seed lên dữ liệu có sẵn.

Kiểm tra D1 bằng `npm ci --prefix cloudflare --ignore-scripts` rồi `node cloudflare/check.mjs`. Cấu trúc trong cloudflare/schema.sql chỉ dành cho cơ sở dữ liệu trống.

Ưu tiên các ca trong [ma trận](TRACEABILITY_MATRIX.md). Chặn phát hành nếu còn ca bắt buộc chưa đạt hoặc thiếu bằng chứng thực tế. Chưa có mutation score hay phép đo p95 production. Coverage chỉ áp dụng khi log có ghi.

## Trích log đã lọc

```text
▲ Next.js 14.2.35
 ✓ Compiled successfully
 ✓ Generating static pages (40/40)
/ 200
/login 200
/account 200
/reset-password 200
/api/admin/orders/QA 403
7 tables, email uniqueness, batch rollback, default role, Unicode, FK check OK
```

Xác minh OTP, đối soát thanh toán, tồn kho, quyền người dùng và email trên staging. Lint riêng chưa cấu hình. npm audit production từ 13 xuống 12 mục, còn 1 Critical, 6 High, 5 Moderate. Chặn phát hành.
