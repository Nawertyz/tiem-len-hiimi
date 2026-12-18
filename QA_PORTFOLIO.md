# Tiệm Len Hiimi | Hồ sơ kiểm thử

## Giới hạn quyền xem đơn của khách

**Điều kiện** — Chạy bản demo với dữ liệu thử riêng theo [README](README.md). Dùng Chromium và D1 cục bộ.

**Thực hiện** — Tạo đơn COD bằng tài khoản khách. Xem đơn trong mục Đơn của tôi. Dùng chính phiên khách gọi cả danh sách và chi tiết đơn qua API quản trị.

**Tiêu chí chấp nhận** — Khách xem được đơn cá nhân. Hai yêu cầu qua API quản trị đều trả HTTP 403, kể cả khi khách biết mã đơn.

**Đối chiếu** — E2E-03, E2E-04 trong [mã tự động](worker/scripts/e2e/run-e2e.mjs) và [kết quả E2E](docs/qa-20261217/e2e.json). [Ảnh giao diện](docs/qa-20261217/desktop-admin-order-done.png).

Đợt kiểm tra ngày 17/12/2026 đạt 16 kiểm thử giao diện, 47 API, 10 E2E. Kết quả phản ánh môi trường cục bộ. Chưa xác minh thanh toán, gửi thư hoặc chuyển dữ liệu khách hàng thật trên máy chủ.

## Chạy lại

Sau khi cài các phụ thuộc trong README, chạy từ thư mục gốc bằng Bash với Chrome đã cài. Bộ E2E tạo dữ liệu thử riêng.

```bash
OUT="$(mktemp -d)" bash worker/scripts/e2e/run-local.sh
```

## Từ yêu cầu đến nghiệm thu

1. [Yêu cầu](docs/SRS.md) · [User story](docs/PRODUCT_BACKLOG.md) · [Use case](docs/USE_CASES.md)
2. [Kiến trúc](docs/ARCHITECTURE.md) · [Cơ sở dữ liệu](docs/DATABASE_SCHEMA.md) · [API](docs/API_DOCUMENTATION.md)
3. [Kế hoạch](docs/TEST_PLAN.md) · [Ca kiểm thử](docs/TEST_CASES.md) · [Ma trận truy vết](docs/TRACEABILITY_MATRIX.md)
4. [Lỗi đã ghi nhận](docs/DEFECT_REPORT.md) · [Báo cáo gốc](docs/TEST_REPORT.md) · [Cấu hình CI](.github/workflows/ci.yml) · [Triển khai](docs/DEPLOYMENT.md)

[Số liệu Vitest](docs/qa-20261217/tests.txt) · [Kết quả chuyển dữ liệu mẫu](docs/qa-20261217/migration.txt)
