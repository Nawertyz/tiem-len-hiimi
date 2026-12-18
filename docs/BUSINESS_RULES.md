# Quy tắc nghiệp vụ – Tiệm Len Hiimi

| Mã | Quy tắc | Nơi thực thi | Kiểm thử |
|---|---|---|---|
| BR-01 | Đơn COD: cọc 30% tổng đơn, làm tròn tới 1.000đ; còn lại thu khi nhận hàng | API `POST /orders` | INT "COD: 30% deposit…" |
| BR-02 | Chuyển khoản: thanh toán 100% trước | API | INT cùng test |
| BR-03 | Giá sỉ: nếu sản phẩm có `wholesalePrice` + `wholesaleQty` và mua ≥ wholesaleQty ⇒ dùng giá sỉ; nếu không, từ 30 sản phẩm trở lên ⇒ giảm 10.000đ/sản phẩm; không âm | `src/lib/pricing.ts` dùng chung UI + API | UNIT getUnitPrice ×7, INT "wholesale rule" |
| BR-04 | Giá, tồn kho, cân nặng luôn lấy từ database tại thời điểm đặt; đơn giá thực tính lưu vào `price_snapshot` | API | INT |
| BR-05 | Phí ship theo bảng ViettelPost của shop: theo tổng cân nặng (≤250, ≤500, ≤1000, ≤1500, ≤2000 g, sau đó mỗi 500 g cộng thêm) và vùng: cùng tỉnh = LIEN_CUM; cùng miền = NOI_MIEN; HN/HCM/ĐN với nhau = LIEN_MIEN_DAC_BIET; còn lại/không xác định = LIEN_MIEN | `services/shipping.ts` | UNIT feeByBracket ×12, detectScope ×3 |
| BR-06 | Chưa cấu hình tỉnh shop ⇒ 25.000đ đến 1 kg, +5.000đ mỗi 500 g | shipping | UNIT |
| BR-07 | Mỗi sản phẩm phải có cân nặng ≥ 1 g mới bán được | admin + đặt hàng | INT "validates stock, weight…" |
| BR-08 | Tên người nhận chỉ gồm chữ (có dấu) và khoảng trắng; SĐT 10 số bắt đầu 0; địa chỉ đủ 3 cấp + số nhà | API + form | INT |
| BR-09 | Mã đơn `HIIMI` + 6 chữ số, duy nhất | API | INT |
| BR-10 | Giữ đơn chờ thanh toán 10 phút; quá hạn ẩn QR, chuyển sang tab "quá hạn" ở admin | trang QR + admin | INT reconcile window, E2E |
| BR-11 | Đối soát tự động: email Timo chứa mã đơn và số tiền đúng bằng số phải trả ⇒ duyệt | cron + gmail | INT "automatic reconciliation" |
| BR-12 | Trừ kho đúng một lần khi duyệt thanh toán; không duyệt được nếu thiếu tồn; hai lượt duyệt cạnh tranh chỉ một thành công | `approvePayment` batch + `_assert` | INT "two approvals competing", D1 remote P5 |
| BR-13 | Từ chối không đụng kho; huỷ cần lý do, hoàn kho nếu đã trừ, gửi email cho khách | admin | INT "reject never touches stock…" |
| BR-14 | Trạng thái tiến tuần tự: đã thanh toán → đang làm → đang giao → hoàn tất | API | INT lifecycle, E2E-05 |
| BR-15 | Đăng ký chỉ email @gmail.com, xác minh OTP 6 số (10 phút, 5 lần) | auth | INT register |
| BR-16 | Khách chỉ xem đơn của mình; admin xem tất cả | API | INT "owner-only access" |
| BR-17 | Báo cáo doanh thu tính theo ngày giờ Việt Nam (UTC+7) | admin reports | INT "reports in Vietnam time" |
