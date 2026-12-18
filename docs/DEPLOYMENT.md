# Triển khai – Tiệm Len Hiimi 2.0

## 1. Hạ tầng (Cloudflare Free)

| Tài nguyên | Tên | Trạng thái |
|---|---|---|
| D1 | `tiem-len` – `480c8474-1f0b-47eb-a81f-29348c060985` | **Đã tạo, đã áp `0001_initial_schema.sql`**, bảng `d1_migrations` ghi nhận 0001; đang trống (dữ liệu diễn tập đã xoá) |
| Worker | `tiem-len-hiimi` (API + giao diện tĩnh, cron `*/2 * * * *`) | **Chưa triển khai** – máy kiểm thử bị chặn `workers.cloudflare.com`/tải mã; cần chạy `npm run deploy` từ máy của chủ dự án hoặc GitHub Actions |
| Không dùng | R2, KV, Queues, Durable Objects | Không phát sinh chi phí |

Giới hạn gói Free cần biết: 100.000 request/ngày, 10 ms CPU/request, D1 500 MB/database, 5 triệu dòng đọc/ngày, 100.000 dòng ghi/ngày. Ước tính cho một shop nhỏ (vài trăm lượt xem, vài chục đơn/ngày) nằm xa dưới các mức này; xem `PERFORMANCE_REPORT.md` và rủi ro CPU ở mục 5.

## 2. Bí mật (không đưa vào mã nguồn)

```bash
cd worker
npx wrangler secret put APP_URL               # https://<tên miền hoặc *.workers.dev>
npx wrangler secret put SMTP_USER             # Gmail gửi thư
npx wrangler secret put SMTP_PASS             # App Password của Gmail (KHÔNG dùng mật khẩu đăng nhập)
npx wrangler secret put ADMIN_NOTIFY_EMAIL    # email nhận thông báo đơn đã thanh toán
npx wrangler secret put CONTACT_EMAIL_TO      # email nhận form Liên hệ
npx wrangler secret put BANK_ACCOUNT_NUMBER   # số tài khoản Timo hiển thị trên trang QR
npx wrangler secret put BANK_ACCOUNT_NAME
# Đối soát tự động từ email Timo (tuỳ chọn – không có thì shop duyệt tay):
npx wrangler secret put GMAIL_USER
npx wrangler secret put GMAIL_CLIENT_ID
npx wrangler secret put GMAIL_CLIENT_SECRET
npx wrangler secret put GMAIL_REFRESH_TOKEN   # OAuth, quyền gmail.readonly
```

Biến không bí mật nằm trong `worker/wrangler.jsonc` (`SHOP_PROVINCE_CODE`, `VIETQR_BANK_CODE`, `PASSWORD_ITERATIONS`, `ALLOW_LEGACY_BCRYPT`, OTP…).

## 3. Các bước triển khai lần đầu

```bash
npm ci && npm --prefix worker ci
npm test && npm --prefix worker test && npm run typecheck
cd worker && npx wrangler login
npx wrangler d1 migrations apply tiem-len --remote      # báo "No migrations to apply" vì 0001 đã áp
cd .. && npm run deploy                                  # build giao diện + wrangler deploy
```

Tạo tài khoản quản trị (mật khẩu chỉ nhập trong terminal, không gửi qua chat):

```bash
read -s HIIMI_PASSWORD && export HIIMI_PASSWORD
node worker/scripts/create-user.mjs --email <email-admin> --role ADMIN > /tmp/admin.sql
(cd worker && npx wrangler d1 execute tiem-len --remote --file /tmp/admin.sql) && rm /tmp/admin.sql
```

Kiểm tra sau triển khai (smoke test): `GET /api/health` → `{"ok":true}`; mở trang chủ, đăng nhập admin, tạo 1 sản phẩm thử, đặt 1 đơn thử bằng tài khoản khách, huỷ đơn thử.

## 4. CI/CD

- `.github/workflows/ci.yml`: mỗi push/PR chạy typecheck, test giao diện, test API (D1 cục bộ), build, `npm audit --omit=dev`.
- `.github/workflows/deploy.yml`: chạy tay (`workflow_dispatch`) – áp migration D1 remote rồi `wrangler deploy`. Cần secret GitHub `CLOUDFLARE_API_TOKEN` (quyền Workers Scripts:Edit, D1:Edit) và `CLOUDFLARE_ACCOUNT_ID`.

## 5. Rủi ro vận hành đã biết

| Rủi ro | Ảnh hưởng | Biện pháp |
|---|---|---|
| Đăng nhập lần đầu bằng **hash bcrypt cũ** tốn CPU (bcryptjs, cost 10) – có thể vượt 10 ms CPU của gói Free | Người dùng cũ có thể gặp lỗi ở lần đăng nhập đầu tiên | Sau lần đăng nhập thành công hash được nâng cấp lên PBKDF2 (đo cục bộ p95 19 ms thời gian thực). Nếu lỗi: dùng "Quên mật khẩu" (đặt mật khẩu mới = PBKDF2). Không tự nâng gói trả phí. |
| D1 Free giới hạn 500 MB/database, ảnh lưu trong D1 | Hết dung lượng nếu tải nhiều ảnh lớn | Ảnh thu nhỏ trên trình duyệt (≤1600 px, JPEG 0.82), tối đa 1,9 MB/ảnh. Theo dõi `file_size` trong dashboard; nếu > 350 MB hãy cân nhắc R2 (cần thêm phương thức thanh toán – phải được chủ shop đồng ý). |
| `provinces.open-api.vn` (tên tỉnh để tính phí ship) không phản hồi | Không xác định được vùng | Phí tính theo vùng "liên miền" (không bao giờ tính thiếu); nếu chưa cấu hình tỉnh shop dùng bảng ước tính 25.000đ + 5.000đ/500 g. |
| Gmail OAuth hết hạn | Không tự duyệt cọc | Shop duyệt tay ở trang Admin; khách vẫn thấy trạng thái chờ. |

## 6. Rollback

Hệ thống cũ (Next.js + Prisma) **được giữ nguyên** cho tới khi chủ shop xác nhận chuyển đổi. Rollback = trỏ tên miền về hệ thống cũ. Không có thao tác xoá dữ liệu cũ trong bất kỳ script nào; `export-prisma.mjs` mở database cũ ở chế độ chỉ đọc.
