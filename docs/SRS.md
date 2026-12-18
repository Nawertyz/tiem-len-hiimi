# Đặc tả yêu cầu phần mềm (SRS) – Tiệm Len Hiimi 2.0

## 1. Giới thiệu
Tài liệu mô tả yêu cầu của website bán đồ móc len thủ công sau khi chuyển sang Cloudflare. Yêu cầu chức năng được rút ra từ mã nguồn bản cũ (Next.js) – mọi chức năng cũ đều được giữ – và bổ sung yêu cầu phi chức năng theo Master Prompt.

## 2. Tác nhân
Khách vãng lai · Khách đã đăng ký · Quản trị viên (chủ shop) · Hệ thống (cron đối soát, email).

## 3. Yêu cầu chức năng
| Mã | Yêu cầu |
|---|---|
| FR-01 | Xem trang chủ: tiêu đề, mô tả, sản phẩm nổi bật (do admin chọn, nếu trống lấy mới nhất) |
| FR-02 | Danh sách sản phẩm: tìm theo tên/mô tả, lọc danh mục, sắp xếp mới nhất/giá tăng/giảm |
| FR-03 | Chi tiết sản phẩm: ảnh, giá lẻ, giá sỉ, tồn kho, chọn số lượng (không vượt tồn), thêm vào giỏ |
| FR-04 | Giỏ hàng lưu trên trình duyệt: chọn sản phẩm để thanh toán hoặc xoá, sửa số lượng, hiển thị giá sỉ khi đạt ngưỡng |
| FR-05 | Đăng ký bằng Gmail + OTP; đăng nhập; đăng xuất; quên/đặt lại mật khẩu |
| FR-06 | Hồ sơ: tên, SĐT, địa chỉ mặc định 3 cấp; đổi mật khẩu; đổi email |
| FR-07 | Thanh toán: chọn COD (cọc 30%) hoặc chuyển khoản 100%, nhập người nhận/địa chỉ (tự điền từ hồ sơ, không ghi đè khi khách đã gõ), xem phí ship trước khi đặt |
| FR-08 | Trang QR: số tiền, nội dung CK = mã đơn, VietQR, đếm ngược 10 phút, nút sao chép, tự cập nhật trạng thái, báo "tôi đã chuyển khoản" |
| FR-09 | Đơn của tôi: danh sách, chi tiết, timeline, đặt lại đơn |
| FR-10 | Liên hệ: gửi tên/SĐT/lời nhắn tới email shop |
| FR-11 | Admin đơn hàng: tab chờ/quá hạn/đã cọc/đã CK/đang làm/đang giao/hoàn tất/huỷ; duyệt, từ chối, huỷ có lý do, chuyển trạng thái |
| FR-12 | Admin sản phẩm: thêm/sửa/xoá, ảnh (tải lên, xem trước, xoá), giá sỉ, cân nặng, ẩn/hiện |
| FR-13 | Admin nội dung trang: tiêu đề, giới thiệu, hotline, địa chỉ, mạng xã hội, sản phẩm nổi bật |
| FR-14 | Admin báo cáo: doanh thu, số đơn theo khoảng ngày |
| FR-15 | Đối soát chuyển khoản tự động qua email Timo (cron 2 phút) và thủ công |
| FR-16 | Email: OTP, đặt lại mật khẩu, báo admin khi đơn đã thanh toán, báo khách khi đơn bị huỷ; lỗi gửi được lưu lại |

## 4. Yêu cầu phi chức năng
| Mã | Yêu cầu | Cách kiểm chứng |
|---|---|---|
| NFR-01 | Chạy hoàn toàn trên Cloudflare Free, một database D1 | wrangler.jsonc, DEPLOYMENT |
| NFR-02 | API p95 < 50 ms cục bộ cho trang đọc; JS chính < 100 KB gzip | PERFORMANCE_REPORT |
| NFR-03 | WCAG 2.1 AA: tương phản ≥ 4.5:1, nhãn cho mọi ô nhập, vùng chạm ≥ 44 px, không tràn ngang ở 390 px | axe-core trong E2E, ảnh chụp |
| NFR-04 | OWASP: phiên thu hồi được, chống CSRF, chống IDOR, giới hạn tần suất, CSP, kiểm tra file tải lên, không lộ lỗi nội bộ | SECURITY_REPORT, test |
| NFR-05 | Toàn vẹn dữ liệu bằng ràng buộc database (CHECK, FK, UNIQUE) và thao tác kho nguyên tử | test + probe D1 remote |
| NFR-06 | Chuyển dữ liệu không mất mát, đối soát theo dòng và theo tổng tiền, có thể chạy lại | MIGRATION_REPORT |
| NFR-07 | Giao diện tiếng Việt, ngày giờ Việt Nam | test báo cáo |
