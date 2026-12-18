# Báo cáo hiệu năng

**Môi trường đo:** `wrangler dev --local` (workerd + D1 SQLite cục bộ) trên máy kiểm thử 2 nhân, tuần tự, 200 request/điểm cuối, dữ liệu mẫu 10 sản phẩm. Đây là số đo **cục bộ**, không phải SLA trên edge (Worker chưa được deploy). Nguồn: `evidence/bench-local.txt`, script `worker/scripts/bench.mjs`.

| Điểm cuối | p50 (ms) | p95 (ms) | max (ms) | Lỗi |
|---|---|---|---|---|
| GET /api/products | 6,9 | 11,8 | 18,4 | 0 |
| GET /api/products?q=len | 6,0 | 9,3 | 13,0 | 0 |
| GET /api/products/:slug | 6,1 | 9,0 | 11,0 | 0 |
| GET /api/site | 6,3 | 11,3 | 16,2 | 0 |
| GET /api/admin/orders | 9,3 | 16,3 | 29,5 | 0 |
| GET /api/admin/reports | 8,7 | 14,9 | 26,5 | 0 |
| GET / (SPA, tài nguyên tĩnh) | 4,5 | 8,9 | 21,5 | 0 |
| POST /api/auth/login (PBKDF2 20k) | 14,3 | 19,1 | 19,1 | 0 (20 lần) |

**Bundle giao diện:** JS chính 266 KB (86,6 KB gzip) + các trang tách lazy; CSS 24 KB. Ảnh sản phẩm phục vụ với `Cache-Control: immutable` + ETag (304).

**Diễn tập chuyển dữ liệu:** 2.343 lệnh INSERT import vào D1 cục bộ ~5,8 s; 30 đơn (≈400 dòng) vào D1 remote 603 ms.

**Ngân sách gói Free (ước tính shop 300 lượt xem/ngày, 20 đơn/ngày):** ~3.000 request/ngày (giới hạn 100.000); đọc D1 ~50.000 dòng/ngày (giới hạn 5 triệu); ghi ~2.000 dòng/ngày gồm cron + rate limit (giới hạn 100.000); cron 720 lần/ngày, mỗi lần chỉ đọc đơn đang chờ.

**Rủi ro CPU 10 ms:** PBKDF2 dùng WebCrypto native (thời gian thực cục bộ 14 ms gồm cả I/O; CPU thực tế trên edge cần đo sau deploy). bcryptjs cho hash cũ tốn CPU hơn – chỉ ở lần đăng nhập đầu mỗi người dùng cũ. Nếu đo sau deploy vượt ngưỡng: giảm `PASSWORD_ITERATIONS` không được khuyến nghị; dùng luồng quên mật khẩu cho người dùng cũ.
