# Use cases

## UC-01 Đặt hàng COD
**Tác nhân:** khách đã đăng nhập. **Tiền điều kiện:** giỏ có sản phẩm đang bán, đủ tồn, có cân nặng.
1. Khách chọn sản phẩm trong giỏ, bấm "Đặt hàng".
2. Hệ thống điền sẵn tên/SĐT/địa chỉ từ hồ sơ (chỉ ô còn trống).
3. Khách chọn "COD (cọc 30%)", chọn Tỉnh → Quận → Phường, nhập số nhà; hệ thống hiển thị phí ship, tổng, cọc, còn lại.
4. Khách bấm "Tạo đơn & lấy QR cọc"; hệ thống tính lại toàn bộ ở máy chủ, tạo đơn `CHO_COC`.
5. Trang QR hiển thị số tiền cọc, nội dung CK = mã đơn, đếm ngược 10 phút.
**Ngoại lệ:** hết hàng / thiếu cân nặng / tên có số / SĐT sai ⇒ thông báo, không tạo đơn. Hết 10 phút ⇒ ẩn QR, gợi ý đặt lại.

## UC-02 Xác nhận thanh toán tự động
**Tác nhân:** hệ thống (cron 2 phút) hoặc khách bấm "Kiểm tra". Hệ thống tìm email Timo trong Gmail chứa mã đơn, số tiền đúng bằng số phải trả ⇒ duyệt (trừ kho nguyên tử), email cho admin. Không khớp ⇒ giữ trạng thái chờ.

## UC-03 Admin xử lý đơn
Admin mở tab "Chờ thanh toán" → mở đơn → "Xác nhận đã cọc" (hoặc "Từ chối") → "Bắt đầu làm hàng" → "Chuyển đang giao" → "Hoàn tất". Huỷ: bắt buộc nhập lý do; nếu đã trừ kho thì hoàn kho; khách nhận email.

## UC-04 Admin thêm sản phẩm
Nhập tên, slug, giá, tồn, cân nặng, danh mục, mô tả; chọn ảnh (tự thu nhỏ, kiểm tra loại file thật); tuỳ chọn giá sỉ; lưu.

## UC-05 Đăng ký
Nhập tên, Gmail, mật khẩu ≥ 8 ký tự → nhận OTP 6 số → nhập OTP (≤ 5 lần, 10 phút) → tài khoản được tạo, đăng nhập.

## UC-06 Quên mật khẩu
Nhập email → (luôn báo đã gửi) → link một lần, có hạn → đặt mật khẩu mới → mọi phiên cũ bị huỷ.

## UC-07 Chuyển dữ liệu
Người vận hành chạy `export-prisma.mjs` (chỉ đọc DB cũ) → nếu có dữ liệu không hợp lệ: dừng và báo → import vào D1 → `reconcile.mjs` → `upload-legacy-images.mjs` → chủ shop xác nhận → chuyển tên miền.
