# Defect report – Tiệm Len Hiimi

Mức: C = Critical, H = High, M = Medium, L = Low. "Bản cũ" = commit `5f9a3f4`.

| ID | Mức | Mô tả | Ảnh hưởng | Xử lý | Kiểm chứng | Trạng thái |
|---|---|---|---|---|---|---|
| DEF-T01 | H | Máy chủ bỏ qua quy tắc sỉ mặc định (≥30 sp: −10.000đ) mà giỏ hàng, trang sản phẩm, trang giới thiệu công bố; `priceSnapshot` lưu giá lẻ | Thu tiền cao hơn giá đã công bố | Một hàm `getUnitPrice` dùng chung UI + API | UNIT ×7, INT "wholesale rule" | Fixed |
| DEF-T02 | H | Tab admin không hiển thị đơn `CHO_DUYET_*` (khách đã báo chuyển khoản) | Đơn đã trả tiền bị bỏ sót | Tab "chờ/quá hạn" gồm cả CHO_DUYET_* | INT lifecycle | Fixed |
| DEF-T03 | H | Nhận diện vùng không khớp tên có tiền tố "Thành phố/Tỉnh" ⇒ mọi đơn tính LIEN_MIEN | Tính dư phí ship (vd HN→HP 112.000đ thay vì 74.000đ) | `bareName` bỏ tiền tố | UNIT detectScope | Fixed |
| DEF-T04 | M | Timeline đơn hiển thị "bây giờ" do đọc sai loại sự kiện | Khách thấy sai thời điểm | Thời điểm lấy từ cột/sự kiện đúng | UNIT timeline, E2E-03 | Fixed |
| DEF-T05 | C | Bí mật reset mật khẩu có giá trị mặc định cứng "hiimi-reset-secret"; token reset dùng lại được | Giả mạo link đặt lại mật khẩu | Bảng `password_resets`, token ngẫu nhiên, lưu SHA-256, dùng một lần, hết hạn 30 phút | INT reset (gồm token giả mạo) | Fixed |
| DEF-T06 | H | JWT NextAuth không thu hồi khi đổi mật khẩu/email; vai trò không kiểm tra lại | Phiên bị lộ dùng mãi; admin bị hạ quyền vẫn vào được | Phiên D1 + `session_version`; role đọc từ D1 | INT "changing the password…", "requires the ADMIN role" | Fixed |
| DEF-T07 | C | Upload tin `Content-Type`, mọi người đăng nhập đều upload được (SVG/HTML ⇒ XSS lưu trữ) | XSS | Chỉ admin; kiểm tra magic bytes JPEG/PNG/WebP; phục vụ với `nosniff` + CSP sandbox | INT "uploads only real images" | Fixed |
| DEF-T08 | M | `/api/reconcile` công khai không giới hạn | Lạm dụng Gmail API | 1 lần/10 s/mã, dùng chung với trang QR và nút kiểm tra | INT reconcile | Fixed |
| DEF-T09 | M | Liên hệ/OTP giới hạn bằng Map trong bộ nhớ (mất khi khởi động lại, không chia sẻ) | Spam email | Bảng `rate_limits` | INT register/reset 429 | Fixed |
| DEF-T10 | M | Mã đơn 4 chữ số (9.000 mã) | Trùng/đoán mã | 6 chữ số + thử lại khi trùng UNIQUE | INT | Fixed |
| DEF-T11 | H | Tương phản nút 3,92:1; ô nhập chỉ placeholder; viền ô 1,47:1 | Không đạt WCAG AA | Bảng màu mới, nhãn hiển thị | axe 0 vi phạm | Fixed |
| DEF-T12 | M | Báo cáo theo múi giờ máy chủ | Doanh thu lệch ngày | Ranh giới ngày UTC+7 | INT reports | Fixed |
| DEF-T13 | M | `site.json` nhận khoá tuỳ ý và URL `javascript:` | XSS qua liên kết mạng xã hội | Chỉ khoá đã biết, URL http(s) | INT site | Fixed |
| DEF-T14 | M | Open redirect qua `callbackUrl` khi đăng nhập (kể cả biến thể `/\evil`) | Lừa đảo | `safeRedirect` | FE test ×9 | Fixed |
| DEF-T15 | M | Dữ liệu mẫu thiếu `weightGram` ⇒ không đặt được hàng | Demo hỏng | seed-demo có cân nặng; admin bắt buộc ≥ 1 g | E2E | Fixed |
| DEF-T16 | H | Lưu `site.json`, ảnh trên ổ đĩa máy chủ – mất khi triển khai lại/nhiều instance | Mất dữ liệu | D1 `site_settings`, `files` | INT, migration bước 17–20 | Fixed |
| DEF-T17 | M | Giỏ hàng: xoá trống ô số lượng ⇒ sản phẩm bị xoá; localStorage hỏng ⇒ trắng trang | Mất giỏ | Bỏ qua ô trống; `readStoredCart` an toàn | FE test cart ×3 | Fixed |
| DEF-T18 | L | `<button>` lồng trong `<a>` | HTML không hợp lệ, focus đôi | `ButtonLink` | E2E-02 dùng role link | Fixed |
| DEF-T19 | M | Thanh toán: hồ sơ tải chậm ghi đè tên khách đã gõ (closure cũ) – phát hiện khi E2E thất bại ngẫu nhiên | Đơn bị từ chối vì tên có số / sai người nhận | Đọc giá trị hiện tại qua ref; chỉ điền ô trống | E2E-02 giả lập hồ sơ chậm 1,5 s | Fixed |
| DEF-T20 | L | Menu điện thoại tràn ngang 21 px **do chính đợt thiết kế lại gây ra** (phát hiện bởi E2E so với ảnh "trước") | Cuộn ngang | "Đăng ký" vào ngăn kéo ở < 640 px | E2E overflow | Fixed |
| DEF-T21 | L | Đồng hồ đè tiêu đề QR; lộ "(chưa cấu hình env)" | Khó đọc | Bố cục lại, thông báo thân thiện | Ảnh after | Fixed |
| DEF-T22 | M | `public/hero.jpg`, `img1–7.jpg` là ảnh nhân vật hoạt hình có bản quyền | Rủi ro pháp lý | Giao diện mới không dùng; dữ liệu mẫu dùng ảnh tự vẽ. **Tệp gốc vẫn giữ** vì có thể đang được sản phẩm thật tham chiếu – chủ shop quyết định thay ảnh thật rồi xoá | – | Open (chờ chủ shop) |
| DEF-T23 | H | zod < 4.6.6 (GHSA-mrhx-c7xc-m3w5, cạn bộ nhớ) trong API; công cụ dev có 8 cảnh báo | DoS | zod 4.6.7; bỏ zod không dùng ở giao diện; vitest 4, postcss mới | `npm audit` 0/0 | Fixed |
| DEF-T24 | L | Form sửa sản phẩm: các nút "Xoá ảnh" giống hệt nhau, không xem trước | Xoá nhầm ảnh | Ảnh thu nhỏ + "Xoá ảnh n" | Thủ công + axe | Fixed |
| DEF-T25 | L | Bản cũ không qua được type-check: `order.cancelReason` không có trong model Prisma | Build CI hỏng | API trả `cancelReason` từ sự kiện CANCELED | tsc PASS | Fixed |
| DEF-T26 | M | Quên mật khẩu trả lời khác cho tài khoản admin ⇒ lộ email nào là admin | Dò tài khoản quản trị | Trả lời chung, không gửi mail | INT "does not reveal administrator" | Fixed |
| DEF-T27 | M | Trang QR gọi đối soát Gmail ở **mỗi** lần thăm dò | Vượt hạn mức Gmail, tốn CPU | Tối đa 1 lần/10 s/đơn, chỉ khi đơn đang chờ | INT reconcile | Fixed |
| DEF-T29 | H | `prisma/seed.js` bản cũ tạo `admin@hiimi.local / Admin@123` và `user@gmail.com / User@123` – mật khẩu công khai trong repo; nếu DB production từng chạy seed thì ai cũng đăng nhập admin được | Chiếm quyền quản trị | Export kiểm tra mọi ADMIN + 2 email seed và liệt kê trong `defaultCredentialAccounts`; chủ shop đổi mật khẩu/xoá trước khi go-live. Bản mới không có seed mật khẩu cố định (create-user đọc mật khẩu từ biến môi trường) | migration bước "DEF-T29" | Fixed (công cụ) – cần chủ shop xử lý tài khoản nếu có |
| DEF-T28 | M | Ảnh điện thoại 3–8 MB lưu vào D1 (500 MB Free) | Hết dung lượng | Thu nhỏ trên trình duyệt (≤1600 px, JPEG 0.82); ảnh nhiễu 16,7 MB → 0,91 MB | E2E-07 | Fixed |

## Rủi ro còn lại (không phải lỗi mã)
- R-T1: đăng nhập lần đầu bằng hash bcrypt cũ có thể vượt 10 ms CPU gói Free (chưa đo được trên edge vì chưa deploy). Giảm thiểu: quên mật khẩu.
- R-T2: chưa có dữ liệu thật để chuyển; chưa deploy Worker.
