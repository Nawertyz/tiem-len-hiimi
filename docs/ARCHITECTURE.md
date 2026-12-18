# Kiến trúc – Tiệm Len Hiimi 2.0

## 1. Tổng quan

```
Trình duyệt (React SPA)
   │  HTTPS, cookie hiimi_session (HttpOnly, SameSite=Lax, Secure)
   ▼
Cloudflare Worker "tiem-len-hiimi"
   ├─ /api/*  → Hono router (run_worker_first)
   │     auth · account · public · orders · admin · files
   │     middleware: Origin check cho mọi request ghi, requireUser / requireAdmin (đọc role từ D1)
   │     services: orders (đặt hàng, duyệt cọc, trừ kho nguyên tử), shipping, gmail, email, site
   ├─ cron */2 phút → reconcileBatch (đối soát Timo cho đơn còn trong cửa sổ 10 phút)
   └─ còn lại → Static Assets (dist/, SPA fallback index.html, public/_headers: CSP…)
   │
   ▼
D1 "tiem-len"  (nguồn dữ liệu duy nhất: người dùng, phiên, sản phẩm, đơn, sự kiện, giao dịch, ảnh, nội dung trang, email chờ gửi)

Dịch vụ ngoài (không bắt buộc cho nghiệp vụ lõi):
  provinces.open-api.vn (tên tỉnh/quận/phường) · img.vietqr.io (ảnh QR) · Gmail API (đọc email Timo) · SMTP Gmail (gửi mail)
```

## 2. Quyết định kiến trúc

| # | Quyết định | Lý do | Phương án bị loại |
|---|---|---|---|
| AD-1 | Một Worker phục vụ cả API và giao diện | Một lần deploy, cùng origin (không CORS), gói Free | Pages + Worker riêng (thêm cấu hình CORS/cookie) |
| AD-2 | React SPA (Vite) thay Next.js | Next 14 cần Node runtime/ổ đĩa; SPA tĩnh chạy trên Static Assets miễn phí | OpenNext/vinext (phức tạp, tốn CPU cho SSR, không cần SEO động cho shop nhỏ) |
| AD-3 | D1 là nơi lưu **duy nhất** (kể cả ảnh, nội dung trang) | Yêu cầu một database chính thức; Free; sao lưu/time-travel 30 ngày của D1 | R2 cho ảnh (cần thêm phương thức thanh toán), KV cho site.json (thêm nguồn dữ liệu) |
| AD-4 | Trừ kho nguyên tử bằng D1 batch + bảng `_assert(ok CHECK ok=1)` | D1 không có transaction tương tác; batch là nguyên tử, CHECK lỗi ⇒ rollback cả batch | Đọc-rồi-ghi (race condition bán quá tồn) |
| AD-5 | Phiên lưu trong D1 (chỉ SHA-256 của token) | Thu hồi được khi đổi mật khẩu/email/vai trò (NextAuth JWT cũ không thu hồi được) | JWT không trạng thái |
| AD-6 | PBKDF2 (WebCrypto) + chấp nhận bcrypt cũ rồi nâng cấp | WebCrypto chạy native, ít CPU; người dùng cũ không phải đặt lại mật khẩu | Bắt buộc mọi người reset mật khẩu |
| AD-7 | Một quy tắc giá dùng chung (`src/lib/pricing.ts`) cho giao diện và API | Bản cũ: giỏ hàng hiển thị giá sỉ nhưng máy chủ tính giá lẻ (DEF-T01) | Hai bản sao logic |
| AD-8 | Cron 2 phút cho đối soát | Bản cũ chỉ đối soát khi khách mở trang | Durable Object alarm (không cần) |
| AD-9 | Email lỗi vào `email_outbox` | Email không làm hỏng nghiệp vụ đặt hàng | Bỏ qua lỗi im lặng |

## 3. Luồng chính

**Đặt hàng** (`POST /api/orders`): xác thực → đọc giá/tồn/cân nặng từ D1 (không tin giá từ trình duyệt) → `getUnitPrice` → phí ship theo tổng cân nặng và vùng → cọc 30% (làm tròn 1.000đ) hoặc 100% → tạo mã `HIIMI` + 6 số (thử lại khi trùng UNIQUE) → batch: insert order + items + event `PLACED`.

**Duyệt thanh toán** (`approvePayment`): một batch gồm: đổi trạng thái có điều kiện (`WHERE status IN (chờ…)`), với mỗi sản phẩm `UPDATE … SET quantity = quantity - ? WHERE quantity >= ?` rồi `INSERT INTO _assert SELECT changes() = 1`, ghi `stock_deducted_at`, event. Hai admin/cron duyệt cùng lúc chiếc cuối cùng ⇒ chỉ một batch thành công (test integration "two approvals competing").

**Đối soát Timo**: cron lấy đơn chờ trong 10 phút → Gmail API tìm email chứa mã đơn → `extractAmount` → khớp đúng số tiền ⇒ `approvePayment`. Lưu `bank_transactions`.

## 4. Bảo mật theo lớp

Xem `SECURITY_REPORT.md`. Tóm tắt: CSP `script-src 'self'`; cookie HttpOnly/SameSite=Lax/Secure; kiểm tra Origin cho POST/PATCH/DELETE; role đọc lại từ D1 mỗi request admin; giới hạn tần suất (đăng nhập, OTP, quên mật khẩu, liên hệ, đối soát công khai) lưu trong D1; upload kiểm tra magic bytes; mọi SQL dùng tham số.
