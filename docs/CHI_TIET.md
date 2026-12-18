# Tiệm Len Hiimi 2.0 – Website bán đồ móc len thủ công

[![CI](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/ci.yml/badge.svg)](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/ci.yml)
[![Deploy](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/deploy.yml/badge.svg)](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/deploy.yml)
[![Production check](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/prod-check.yml/badge.svg)](https://github.com/Nawertyz1405/tiem-len-hiimi/actions/workflows/prod-check.yml)

Khách xem sản phẩm, đặt hàng (chuyển khoản 100% hoặc cọc 30% + COD), quét VietQR; shop duyệt cọc (tự động qua email Timo hoặc thủ công), theo dõi làm hàng – giao – hoàn tất, quản lý sản phẩm, nội dung trang và báo cáo doanh thu.

## Demo trực tuyến

**https://tiem-len-hiimi.pages.dev** — Cloudflare Workers + D1, gói Free, dữ liệu mẫu.

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Quản trị (ADMIN) | `admin@hiimi.demo` | mật khẩu demo ghi trong CV / liên hệ tác giả |
| Khách hàng (USER) | `khachdemo.hiimi@gmail.com` | như trên |

> **Thanh toán trên bản demo là giả lập** (`DEMO_MODE=1`): trang thanh toán ghi rõ "DEMO – Thanh toán giả lập", không hiển thị số tài khoản hay mã QR ngân hàng thật. Quản trị viên duyệt cọc thủ công để thử quy trình.

| Trang chủ (máy tính) | Chi tiết sản phẩm (điện thoại) |
|---|---|
| ![Trang chủ](evidence/production/2026-12-17/desktop-home.png) | <img src="evidence/production/2026-12-17/mobile-product-detail.png" width="260" alt="Chi tiết sản phẩm trên điện thoại"> |

## Kết quả kiểm thử (17/12/2026)

| Hạng mục | Kết quả | Minh chứng |
|---|---|---|
| Giao diện (Vitest + jsdom) | 16/16 | `npm test`, CI |
| API unit + integration trên D1 cục bộ thật | 47/47 | `npm --prefix worker test` |
| E2E Chrome thật + quét WCAG (axe-core) | 10/10 | [docs/qa-20261217/e2e.json](qa-20261217/e2e.json) |
| Diễn tập chuyển dữ liệu Prisma → D1 | 400 đơn mẫu, 21/21 bước | `worker/scripts/migration/run-migration-test.sh` |
| Đối soát D1 remote | 6/6 | [ACCEPTANCE_REPORT.md](../ACCEPTANCE_REPORT.md) |
| Production, Chromium desktop + mobile, đăng nhập admin thật | 20/20 trang (gồm bước xác nhận đăng nhập), 0 lỗi console/server, 0 tràn ngang | [docs/evidence/production/](evidence/production/) |

Hồ sơ QA: [QA_PORTFOLIO.md](../QA_PORTFOLIO.md).
**Giới hạn:** chưa đối soát dữ liệu Prisma và ảnh thực tế của cửa hàng (bản demo chỉ chứa dữ liệu mẫu).

## Kiến trúc

Bản 2.0 chuyển toàn bộ hệ thống từ **Next.js 14 + Prisma SQLite + thư mục `public/uploads` + `data/site.json`** sang **Cloudflare Workers + D1** với **một database chính thức duy nhất** (`tiem-len`).

| Thành phần | Bản cũ | Bản 2.0 |
|---|---|---|
| Giao diện | Next.js 14 (SSR + client) | React 18 + Vite 7 (SPA), phục vụ bởi Workers Static Assets |
| API | Next.js API routes | Hono 5 trên Cloudflare Workers (`worker/`) |
| Database | Prisma + file SQLite trên ổ đĩa máy chủ | Cloudflare D1 `tiem-len` (duy nhất) |
| Đăng nhập | NextAuth JWT (không thu hồi được) | Phiên cookie HttpOnly, lưu SHA-256 trong D1, thu hồi khi đổi mật khẩu/email |
| Mật khẩu | bcrypt | PBKDF2-SHA256 (WebCrypto); hash bcrypt cũ vẫn đăng nhập được và tự nâng cấp |
| Ảnh sản phẩm | ghi vào `public/uploads` | bảng `files` trong D1 (ảnh lớn tự thu nhỏ trên trình duyệt) |
| Nội dung trang | `data/site.json` | bảng `site_settings` |
| Đối soát Timo | gọi khi khách mở trang | cron mỗi 2 phút + nút "Kiểm tra" |
| Email | nodemailer | worker-mailer (SMTP) + hàng đợi `email_outbox` khi gửi lỗi |

Chi phí: chỉ dùng gói **Cloudflare Free** (Workers, D1, Static Assets, Cron). Không dùng R2/KV/Queues.

## Cấu trúc

```
src/                 giao diện React (trang trong src/app/*, thành phần trong src/components/*)
public/              ảnh tĩnh, _headers (CSP)
worker/              API Cloudflare Worker
  src/routes/        auth, account, public, orders, admin, files
  src/services/      orders (duyệt cọc, trừ kho nguyên tử), shipping, gmail, email, site
  migrations/        0001_initial_schema.sql – schema D1 duy nhất
  tests/             unit + integration (chạy trên D1 cục bộ thật qua Miniflare)
  scripts/           create-user, seed-demo, bench, e2e/, migration/
docs/                tài liệu dự án, minh chứng kiểm thử, ảnh chụp trước/sau
```

## Chạy trên máy

Yêu cầu: Node.js ≥ 22.5 (dùng `node:sqlite` cho công cụ chuyển dữ liệu).

```bash
npm ci && npm --prefix worker ci
npm run db:migrate:local                       # tạo D1 cục bộ
HIIMI_PASSWORD='mật-khẩu-mạnh' node worker/scripts/create-user.mjs --email admin@example.com --role ADMIN > /tmp/admin.sql
(cd worker && npx wrangler d1 execute tiem-len --local --file /tmp/admin.sql)
npm run build && npm run dev:api               # API + giao diện đã build: http://127.0.0.1:8787
# hoặc phát triển giao diện có hot reload: npm run dev (Vite, proxy /api → 8787)
```

Dữ liệu mẫu (tuỳ chọn): `HIIMI_EMAIL=admin@example.com HIIMI_PASSWORD=… node worker/scripts/seed-demo.mjs --api http://127.0.0.1:8787`.

## Kiểm thử

Sau khi cài thư viện ở thư mục gốc và worker, dùng Chrome, Python và Pillow để chạy `CHROME=/usr/bin/google-chrome OUT=/tmp/hiimi-ui bash worker/scripts/e2e/run-local.sh`. Chạy `bash worker/scripts/migration/run-migration-test.sh` để thử chuyển 400 đơn giả lập sang D1 cục bộ. Hai lệnh sử dụng cơ sở dữ liệu thử riêng.

```bash
npm test                                       # 16 test giao diện (Vitest + jsdom)
npm --prefix worker test                       # 47 test API: unit + integration trên D1 cục bộ
npm run typecheck && npm run build
bash worker/scripts/e2e/run-local.sh           # E2E Chrome thật + quét WCAG axe-core + ảnh chụp
bash worker/scripts/migration/run-migration-test.sh   # diễn tập chuyển dữ liệu Prisma → D1 (21 bước)
```

Kết quả gần nhất: xem `docs/TEST_REPORT.md` và `ACCEPTANCE_REPORT.md`.

## Triển khai lên Cloudflare

Tự động bằng GitHub Actions (`.github/workflows/deploy.yml`) khi push lên `main`: kiểm thử → migration D1 → `wrangler deploy`
→ tạo tài khoản demo và nạp dữ liệu mẫu nếu database trống → smoke test. Sau đó `prod-check.yml` kiểm tra trang thật bằng
Chromium (desktop + mobile) và lưu ảnh chụp vào `docs/evidence/production/`.

| Thành phần | Giá trị |
|---|---|
| Địa chỉ công khai | `https://tiem-len-hiimi.pages.dev` (Pages chỉ chuyển tiếp tới Worker; `workers.dev` tắt) |
| Database | D1 `tiem-len`, id `480c8474-1f0b-47eb-a81f-29348c060985` |
| Secret GitHub | `CLOUDFLARE_API_TOKEN`, `DEMO_PASSWORD` |
| Secret Worker (chỉ bản thật) | `SMTP_USER`, `SMTP_PASS`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`, `GMAIL_*` (xem `worker/wrangler.jsonc`) |

Triển khai thủ công và rollback: [docs/DEPLOYMENT.md](DEPLOYMENT.md). Bản thật cho shop cần bỏ `DEMO_MODE` và đặt các secret ngân hàng/email.

## Chuyển dữ liệu từ bản cũ

Xem `docs/MIGRATION_REPORT.md`. Hệ thống cũ **không bị xoá**; chỉ chuyển chính thức khi dữ liệu đã đối soát khớp và chủ shop đồng ý.

## Tác giả

Nawertyz1405 — dự án cá nhân dùng trong hồ sơ xin việc (phát triển + QA).
