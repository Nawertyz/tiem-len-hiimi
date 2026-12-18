# Báo cáo bảo mật – Tiệm Len Hiimi 2.0

Phạm vi: mã nguồn API (`worker/`), giao diện (`src/`), cấu hình Cloudflare. Phương pháp: rà soát mã theo OWASP Top 10 2021 / ASVS L1, test tự động cho từng biện pháp, `npm audit`, kiểm tra CSP thực tế trong trình duyệt (E2E bị CSP chặn script inline – bằng chứng CSP hoạt động).

| OWASP | Rủi ro ở bản cũ | Biện pháp bản 2.0 | Test |
|---|---|---|---|
| A01 Broken Access Control | Ai đăng nhập cũng upload được; role trong JWT | Role ADMIN đọc từ D1 mỗi request; đơn chỉ chủ sở hữu xem (404 cho người khác) | INT "owner-only (no IDOR)", "requires the ADMIN role", E2E-04 |
| A01 CSRF | Dựa vào NextAuth | Cookie SameSite=Lax + bắt buộc `Origin` khớp cho mọi request ghi | INT "blocks cross-site writes" |
| A02 Cryptographic Failures | Bí mật reset mặc định cứng | Token ngẫu nhiên 256 bit, lưu SHA-256; mật khẩu PBKDF2-SHA256 20.000 vòng, salt 16 byte; phiên lưu SHA-256 | INT reset, passwords 100% coverage |
| A03 Injection | – | 100% truy vấn tham số hoá; LIKE escape `% _ \` | review + INT tìm kiếm |
| A03 XSS | Upload SVG; URL `javascript:` trong site.json | Magic bytes; `nosniff`; CSP `script-src 'self'`; URL http(s) | INT upload/site, E2E (CSP chặn inline) |
| A04 Insecure Design | Bán quá tồn khi duyệt đồng thời | Batch nguyên tử + `_assert` | INT "two approvals competing", D1 remote P5 |
| A05 Misconfiguration | – | `_headers`: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`; lỗi trả thông báo chung | review |
| A06 Vulnerable Components | zod < 4.6.6 (high) | zod 4.6.7; `npm audit` production: **0** (giao diện) / **0** (API); dev: 0 | evidence |
| A07 Auth Failures | JWT không thu hồi; không giới hạn đăng nhập sai | Phiên thu hồi khi đổi mật khẩu/email; 8 lần sai/15 phút; thông báo chung; OTP 5 lần; reset 1 lần/2 phút; quên mật khẩu không lộ email/admin | INT ×5 |
| A08 Integrity | – | CI chạy test + audit trước deploy; deploy thủ công có environment | workflows |
| A09 Logging | – | Workers observability bật; lỗi email lưu `email_outbox` | config |
| A10 SSRF | – | Chỉ gọi host cố định (provinces.open-api.vn, Gmail API, SMTP) | review |

**Bí mật:** không có bí mật nào trong mã/tài liệu; tất cả qua `wrangler secret`. Không yêu cầu chủ shop gửi mật khẩu/token qua chat; mật khẩu admin nhập bằng `read -s`.

**Còn lại:** chưa có kiểm thử xâm nhập trên môi trường thật (chưa deploy); khuyến nghị bật Cloudflare Turnstile cho đăng ký/liên hệ nếu bị spam (miễn phí) – chưa làm vì cần site key của chủ shop.
