# Đánh giá chuyển đổi · Tiệm len Hiimi

**Tiệm len Hiimi · 15/12/2026 · qa/cloudflare-readiness**

[Nguồn main](https://github.com/Nawertyz/tiem-len-hiimi/commit/282efde90213d15716e39c0f6f9662e8922723f3) `282efde90213d15716e39c0f6f9662e8922723f3`
[Mã được kiểm tra](https://github.com/Nawertyz/tiem-len-hiimi/commit/604544feb09a5c76e0c04284f5e6cec96372bc89) `604544feb09a5c76e0c04284f5e6cec96372bc89`

[GitHub Actions](https://github.com/Nawertyz/tiem-len-hiimi/actions/runs/49457595471) — success

## Kiến trúc

Next.js 14, React, Prisma SQLite, NextAuth. Trang quản trị đọc lý do hủy từ sự kiện CANCELED. Các trang đăng nhập, tài khoản và đặt lại mật khẩu đọc tham số URL.

## Phạm vi thử nghiệm

Đã tạo schema thử nghiệm từ 9 migration. Runtime vẫn dùng Prisma SQLite. Cần chuyển truy vấn, phiên đăng nhập, gửi thư, tệp và xác nhận đơn trước khi chuyển Workers. Chưa xác minh bcrypt, Gmail hoặc Viettel Post trên Workers.

Dùng Node 24 và npm. Cài bằng `npm ci`. Đặt DATABASE_URL trỏ tới SQLite thử nghiệm mới (ví dụ file:qa.db), NEXTAUTH_URL đúng origin và NEXTAUTH_SECRET từ kho bí mật. Xem .env.example cho tích hợp ngoài. Không đưa secret vào Git.

Chạy `npx prisma generate`, `npx prisma migrate deploy`, `npm run build` và `npm start`. Để phát triển dùng `npm run dev`. Không chạy seed lên dữ liệu có sẵn.

Kiểm tra D1 bằng `npm ci --prefix cloudflare --ignore-scripts` rồi `node cloudflare/check.mjs`. Cấu trúc trong cloudflare/schema.sql chỉ dành cho cơ sở dữ liệu trống.

## Điều kiện còn thiếu

Xác minh OTP, đối soát thanh toán, tồn kho, quyền người dùng và email trên staging. Lint riêng chưa cấu hình. npm audit production từ 13 xuống 12 mục, còn 1 Critical, 6 High, 5 Moderate. Chặn phát hành.

Chưa chuyển production. Xem [đối soát](DATA_RECONCILIATION.md) và [phục hồi](ROLLBACK_GUIDE.md).
