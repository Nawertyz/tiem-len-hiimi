# Project Charter – Tiệm Len Hiimi 2.0

**Mục tiêu:** đưa website bán hàng móc len của Tiệm Len Hiimi lên Cloudflare (Workers + D1, gói Free) với một database chính thức duy nhất, giữ nguyên toàn bộ nghiệp vụ, sửa các lỗi giá/phí ship/bảo mật đã phát hiện, và làm lại giao diện chuyên nghiệp, phù hợp một tiệm đồ thủ công.

**Phạm vi trong:** giao diện khách (sản phẩm, giỏ, thanh toán VietQR, đơn của tôi, tài khoản, đăng ký OTP, quên mật khẩu, liên hệ); quản trị (đơn hàng, sản phẩm, ảnh, nội dung trang, báo cáo, đối soát Timo); API; schema D1; công cụ chuyển dữ liệu Prisma → D1 + đối soát; kiểm thử nhiều mức; tài liệu; CI/CD.

**Ngoài phạm vi:** cổng thanh toán trực tuyến (MoMo/VNPay), tích hợp API tạo vận đơn ViettelPost, ứng dụng di động, đa ngôn ngữ.

**Ràng buộc (từ chủ dự án):** chỉ Cloudflare Free, không tự phát sinh chi phí; một database production; không cắt chức năng để ép chuyển đổi; không gradient trang trí / không màu tím-xanh mặc định; không xoá hệ thống cũ trước khi đối soát và được đồng ý; không yêu cầu gửi mật khẩu/token qua chat; chỉ ghi BLOCKED khi thực sự thiếu quyền.

**Bên liên quan:** chủ shop (người duyệt nghiệm thu, quản trị viên), khách hàng mua lẻ/sỉ, người vận hành kỹ thuật.

**Tiêu chí thành công:** 100% chức năng bản cũ có mặt ở bản mới (RTM); test tự động và E2E đạt; dữ liệu diễn tập đối soát khớp 100% theo dòng và theo tiền; WCAG 2.1 AA không vi phạm trên các trang đã quét; không còn lỗ hổng phụ thuộc production; tài liệu và bằng chứng đầy đủ.

**Rủi ro chính:** CPU 10 ms của gói Free với hash bcrypt cũ; dung lượng D1 500 MB khi lưu ảnh; phụ thuộc API tỉnh/thành bên ngoài; chưa có dữ liệu thật để chuyển. Xem `DEPLOYMENT.md` §5.
