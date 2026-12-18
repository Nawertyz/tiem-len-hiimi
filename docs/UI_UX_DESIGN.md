# UI/UX – audit và thiết kế lại

## 1. Audit bản cũ (ảnh: `screenshots/before/`)
Ảnh "trước" được chụp từ commit gốc `5f9a3f4` chạy `next dev`; vì Prisma engine không tải được trong môi trường kiểm thử, lớp dữ liệu được thay bằng danh mục giả lập trong bộ nhớ (chỉ để chụp ảnh, không thuộc sản phẩm bàn giao); ảnh minh hoạ dùng cùng bộ ảnh trung tính như bản mới để so sánh giao diện chứ không so ảnh.

| Vấn đề | Bằng chứng | Mức |
|---|---|---|
| Màu thương hiệu hồng #e93393 với chữ trắng trên nút: **3,92:1** (< 4,5:1 WCAG AA) | tailwind.config.ts cũ | Nghiêm trọng |
| Viền ô nhập gray-300 **1,47:1** (< 3:1 cho thành phần không phải chữ) | Input.tsx cũ | Nghiêm trọng |
| Nhiều ô nhập chỉ có placeholder, không có nhãn (thanh toán, sản phẩm admin, nội dung trang) | axe-core "label" | Nghiêm trọng |
| Hero dùng nền gradient trang trí hồng → trắng | page.tsx cũ dòng 24 | Theo yêu cầu: bỏ |
| Ảnh sản phẩm/hero mặc định là nhân vật hoạt hình có bản quyền | public/img1-7.jpg, hero.jpg | Rủi ro pháp lý (DEF-T22) |
| Nút đặt hàng là `<button>` lồng trong `<a>` (HTML không hợp lệ, hai điểm focus) | cart, trang chủ | Trung bình |
| Vùng chạm nút +/− số lượng ~28 px | cart, AddToCart | Trung bình |
| Đồng hồ đếm ngược đè lên tiêu đề QR; thông báo kỹ thuật "(chưa cấu hình env)" hiện cho khách | trang QR | Trung bình |
| Liên kết trong đoạn văn chỉ phân biệt bằng màu | login/register | Trung bình |

## 2. Định hướng thiết kế
Tiệm đồ len thủ công → cảm giác ấm, mộc, tin cậy; tránh "AI style" (tím/xanh, gradient, glassmorphism). Màu lấy từ sợi len nhuộm: đất nung, kem, xám đá; nhấn phụ xanh rêu cho trạng thái thành công.

### Design tokens (tailwind.config.ts)
| Token | Giá trị | Dùng cho |
|---|---|---|
| hiimi-600 | #9a4430 | nút chính, giá, liên kết đậm |
| hiimi-700 / 800 | #7e3726 / #652d1f | liên kết, hover |
| hiimi-50…200 | #fbf5f0 … #ecccb8 | nền nhấn nhẹ, focus ring |
| cream | #faf6f0 | nền trang |
| line | #8a8580 | viền ô nhập |
| stone-600/900 | #57534e / #1c1917 | chữ phụ / chữ chính |
| emerald-700, amber-900/50, red-700 | | thành công / cảnh báo / lỗi |
Bán kính 8 px (nút, ô nhập), 16 px (thẻ). Chiều cao điều khiển tối thiểu 44 px. Font hệ thống Inter/UI sans.

### Tương phản đã kiểm tra (công thức WCAG 2.1)
| Cặp | Tỷ lệ | Yêu cầu |
|---|---|---|
| Chữ trắng trên hiimi-600 (nút) | 6,47:1 | ≥ 4,5 ✔ |
| hiimi-600 trên nền kem | 6,01:1 | ✔ |
| hiimi-700 (liên kết) trên trắng | 8,53:1 | ✔ |
| stone-600 trên trắng / kem | 7,63 / 7,09:1 | ✔ |
| Viền ô nhập #8a8580 trên trắng | 3,65:1 | ≥ 3 ✔ |
| emerald-700 trên trắng | 5,48:1 | ✔ |
| amber-900 trên amber-50 (đồng hồ) | 8,75:1 | ✔ |
| **Bản cũ:** trắng trên #e93393 | 3,92:1 | ✘ |

## 3. Thay đổi chính
- Thành phần `Field` + prop `label` cho Input/Select/Textarea: nhãn hiển thị luôn, gợi ý (hint) dưới ô; bỏ form chỉ có placeholder ở thanh toán, sản phẩm admin, nội dung trang, báo cáo.
- `ButtonLink` thay cho nút lồng trong liên kết.
- Giỏ hàng: nút +/− 44 px có nhãn đọc màn hình; xoá trống ô số lượng không còn xoá sản phẩm.
- Trang QR: hộp "Thời gian giữ đơn còn lại" trong luồng bố cục, thông báo thân thiện khi shop chưa cấu hình tài khoản.
- Menu điện thoại: nút "Đăng ký" chuyển vào ngăn kéo (hết tràn ngang 21 px phát hiện bởi E2E).
- Form sản phẩm admin: xem trước ảnh, xoá từng ảnh có tên rõ ràng, giải thích cân nặng dùng để tính ship.
- Ảnh hero và ảnh mẫu: minh hoạ cuộn len phẳng tự vẽ (`public/brand-*.jpg`, tạo bằng `scripts/brand/yarn_art.py`), không dùng ảnh bản quyền.

## 4. Kiểm chứng
- axe-core WCAG 2.1 A/AA: **0 vi phạm trên 26 lượt quét** (7 trang công khai × desktop + mobile = 14; tìm kiếm, giỏ, thanh toán, QR, chi tiết đơn; admin: danh sách đơn, chi tiết đơn, thêm sản phẩm, danh sách sản phẩm, báo cáo, nội dung trang, sửa sản phẩm) – `screenshots/after/e2e-result.json`.
- Không tràn ngang ở 390 px và 1366 px trên mọi trang đã quét.
- Ảnh trước/sau: `screenshots/before/*.png`, `screenshots/after/*.png`.
