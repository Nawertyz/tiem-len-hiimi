# Tiệm Len Hiimi | Hồ sơ kiểm thử

Báo cáo ngày 17/12/2026 ghi nhận kết quả của bản thử nghiệm 2.0 sử dụng Worker, D1 cục bộ và Chromium. Nhánh này giữ mã ứng dụng gốc và bổ sung hồ sơ QA. Kết quả dưới đây chỉ áp dụng cho bản 2.0 trong gói bàn giao riêng.

## Phạm vi

Đạt 16 bài giao diện, 47 bài API và 10 kịch bản E2E. Chưa kiểm tra giao dịch thật và đồng bộ ảnh cửa hàng.

## Tình huống kiểm thử

Đăng nhập tài khoản khách và xem đơn hàng của mình. Với cùng phiên đăng nhập, kiểm tra danh sách đơn và chi tiết đơn qua API quản trị. Cả hai thao tác phải trả HTTP 403.

## Xác minh

[Xem kết quả từng kịch bản](qa/e2e.json). Chạy lệnh sau bằng Node.js 22 trở lên tại thư mục gốc.

```sh
node --test qa/verify.test.mjs
```

Lệnh kiểm tra tính đầy đủ của báo cáo và minh họa điều kiện nghiệp vụ bằng dữ liệu giả lập. Để chạy lại toàn bộ E2E cần bản 2.0 và cơ sở dữ liệu thử riêng.
