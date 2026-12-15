# Test cases và truy vết · Tiệm len Hiimi

Các mục là tiêu chí kỹ thuật suy ra từ mã và phạm vi kiểm tra. Mã yêu cầu chỉ dùng trong hồ sơ này. Minh chứng tại [Test Report](TEST_REPORT.md).

| ID | Chức năng | Nguồn | Ca | Thao tác | Kỳ vọng | Thực tế | Trạng thái | Lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R2-1 | Build | src/app | T2-1 | npm run build sau migration | Render đủ 40 trang | 40/40 | PASS | — |
| R2-2 | Ẩn danh | src/app/api/admin/orders/[code]/route.ts | T2-2 | GET /api/admin/orders/QA không cookie, có cấu hình NextAuth | 403 | 403 | PASS | — |
| R2-3 | Điều hướng | src/app | T2-3 | GET /, /login, /account, /reset-password | HTTP 200 | 4 HTTP 200 | PASS | — |
| R2-4 | D1 | cloudflare/check.mjs | T2-4 | node cloudflare/check.mjs | 7 bảng, rollback khi email trùng | Đạt trên Miniflare | PASS | — |
| R2-5 | Đơn hàng | prisma/schema.prisma | T2-5 | E2E trên D1 remote | Đúng quyền và tồn kho | Thiếu adapter | BLOCKED | — |
