# Product backlog & User stories

| ID | User story | Ưu tiên | Tiêu chí chấp nhận | Trạng thái |
|---|---|---|---|---|
| US-01 | Là khách, tôi muốn tìm và lọc sản phẩm để chọn nhanh | Must | Tìm theo từ khoá, lọc danh mục, sắp xếp; chỉ hiện sản phẩm đang bán | Done (E2E-01) |
| US-02 | Là khách, tôi muốn thấy giá sỉ áp dụng đúng như trang công bố | Must | Giỏ và đơn tính cùng một quy tắc; máy chủ tính lại | Done (DEF-T01) |
| US-03 | Là khách, tôi muốn biết phí ship trước khi đặt | Must | Phí theo cân nặng + vùng; không tính dư do tên tỉnh có tiền tố | Done (DEF-T03) |
| US-04 | Là khách, tôi muốn thanh toán bằng QR và được xác nhận tự động | Must | QR đúng số tiền/nội dung; tự duyệt khi email Timo khớp | Done (INT) |
| US-05 | Là khách, tôi muốn xem tiến độ đơn | Must | Timeline đúng thời điểm từng bước | Done (DEF-T04) |
| US-06 | Là khách, tôi muốn tài khoản an toàn | Must | Đổi mật khẩu đăng xuất thiết bị khác; link reset dùng một lần | Done (DEF-T05/T06) |
| US-07 | Là chủ shop, tôi muốn thấy cả đơn khách đã báo chuyển khoản | Must | Tab "chờ" gồm CHO_DUYET_* | Done (DEF-T02) |
| US-08 | Là chủ shop, tôi muốn duyệt đơn mà không bán quá tồn | Must | Trừ kho nguyên tử, một lần | Done (INT, D1 P5) |
| US-09 | Là chủ shop, tôi muốn đăng ảnh từ điện thoại mà không cần thu nhỏ | Should | Ảnh lớn tự thu nhỏ; chỉ nhận JPG/PNG/WebP thật | Done (E2E-07) |
| US-10 | Là chủ shop, tôi muốn sửa nội dung trang mà không cần lập trình | Should | Lưu trong D1, kiểm tra URL | Done |
| US-11 | Là chủ shop, tôi muốn báo cáo doanh thu đúng ngày Việt Nam | Should | Ranh giới ngày UTC+7 | Done (DEF-T12) |
| US-12 | Là chủ shop, tôi muốn chuyển dữ liệu cũ sang hệ thống mới mà không mất đơn nào | Must | Đối soát theo dòng + tiền khớp 100% | Công cụ Done; dữ liệu thật NOT RUN (chưa có file dev.db thật) |
| US-13 | Là khách dùng điện thoại/bàn phím/trình đọc màn hình, tôi muốn dùng được mọi trang | Must | axe 0 vi phạm, 44 px, không tràn ngang | Done (26 trang đã quét) |
| US-14 | Là chủ shop, tôi muốn website chạy trên Cloudflare | Must | Worker + D1 hoạt động | D1 Done; Worker deploy BLOCKED (mạng sandbox) |
