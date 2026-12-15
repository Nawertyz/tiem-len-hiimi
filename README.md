# Tiệm len Hiimi

Next.js 14, React, Prisma SQLite, NextAuth. Trang quản trị đọc lý do hủy từ sự kiện CANCELED. Các trang đăng nhập, tài khoản và đặt lại mật khẩu đọc tham số URL.

## Kiểm tra kỹ thuật

Dùng Node 24 và npm. Cài bằng `npm ci`. Đặt DATABASE_URL trỏ tới SQLite thử nghiệm mới (ví dụ file:qa.db), NEXTAUTH_URL đúng origin và NEXTAUTH_SECRET từ kho bí mật. Xem .env.example cho tích hợp ngoài. Không đưa secret vào Git.

Chạy `npx prisma generate`, `npx prisma migrate deploy`, `npm run build` và `npm start`. Để phát triển dùng `npm run dev`. Không chạy seed lên dữ liệu có sẵn.

Kiểm tra D1 bằng `npm ci --prefix cloudflare --ignore-scripts` rồi `node cloudflare/check.mjs`. Cấu trúc trong cloudflare/schema.sql chỉ dành cho cơ sở dữ liệu trống.

Xác minh OTP, đối soát thanh toán, tồn kho, quyền người dùng và email trên staging. Lint riêng chưa cấu hình. npm audit production từ 13 xuống 12 mục, còn 1 Critical, 6 High, 5 Moderate. Chặn phát hành.

[Hồ sơ nghiệm thu](docs/ACCEPTANCE_REPORT.md) · [Chuyển đổi](docs/MIGRATION_REPORT.md)
