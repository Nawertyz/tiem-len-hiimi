# Báo cáo chuyển đổi – Prisma SQLite → Cloudflare D1

## 1. Hiện trạng nguồn
- Database cũ: file SQLite của Prisma trên ổ đĩa máy chủ Next.js (`DATABASE_URL`), 9 migration (`worker/scripts/migration/legacy-prisma/`).
- Nội dung trang: `data/site.json`. Ảnh: `public/uploads/*` do `/api/upload` cũ ghi.
- **Gói mã nguồn nhận được không kèm file database thật và không kèm thư mục `public/uploads`** ⇒ việc chuyển dữ liệu thật **NOT RUN**; toàn bộ công cụ đã được diễn tập trên dữ liệu giả lập được dựng bằng chính 9 migration gốc.

## 2. Công cụ (`worker/scripts/migration/`)
| Script | Việc |
|---|---|
| `export-prisma.mjs` | Mở DB cũ **chỉ đọc**, chuẩn hoá (email chữ thường, DateTime ms/text → ISO UTC, Boolean → 0/1), kiểm tra mọi ràng buộc mới; có lỗi ⇒ **dừng, không tạo SQL**, in danh sách để chủ shop quyết định (không tự sửa dữ liệu). Xuất `*.sql` + `*.report.json` (số dòng, tổng tiền, tồn kho, danh sách ảnh `/uploads`). OTP đang chờ không chuyển (hết hạn 10 phút). |
| `reconcile.mjs` | So từng dòng của 6 bảng (khoá chính + mọi cột nghiệp vụ) giữa DB cũ và D1, cộng 6 tổng kiểm soát tiền/tồn; in SHA-256 theo bảng. `--print-remote-sql` in truy vấn đối soát cho D1 remote. |
| `upload-legacy-images.mjs` | Tải ảnh `/uploads/*` lên D1 qua API admin (kiểm tra loại/dung lượng như upload thường) và sinh SQL đổi đường dẫn trong `products.images_json`, `order_items.image_snapshot`. |
| `make-legacy-fixture.mjs` | Chỉ để kiểm thử: dựng DB Prisma từ 9 migration gốc + dữ liệu giả lập có dấu tiếng Việt, nháy đơn/kép, emoji, đủ 10 trạng thái đơn, hai kiểu lưu DateTime. |
| `run-migration-test.sh` | Diễn tập đầu-cuối 21 bước (bên dưới). |

## 3. Kết quả diễn tập cục bộ (D1 Miniflare) – `evidence/migration/`
Dữ liệu: 61 người dùng, 40 sản phẩm, 400 đơn, 1.000 dòng hàng, 640 sự kiện, 201 giao dịch, 54 ảnh.

| # | Bước | Kết quả |
|---|---|---|
| 1 | Dựng DB cũ từ 9 migration Prisma | PASS |
| 2 | Export → 2.343 lệnh INSERT | PASS |
| 3–4 | Schema 0001 trên D1 mới, import | PASS |
| 5 | Đối soát từng dòng 6 bảng + 6 tổng tiền/tồn | **PASS – 0 thiếu, 0 thừa, 0 khác** |
| 6 | Sửa 1 trường của 1 đơn trên bản sao ⇒ đối soát phát hiện `different: 1` | PASS |
| 7 | DB cũ có email trùng khi chuẩn hoá + đơn sai tổng ⇒ export từ chối, không ghi SQL | PASS |
| 8–10 | Admin cũ đăng nhập bằng mật khẩu bcrypt cũ (email viết hoa/thường), hash nâng cấp PBKDF2, đăng nhập lại được | PASS |
| 11–12 | Admin thấy 40 đơn huỷ; lý do huỷ lấy từ sự kiện | PASS |
| 13–16 | Báo cáo, khách cũ đăng nhập, xem đơn của mình, danh sách sản phẩm (ẩn sản phẩm ngừng bán) | PASS |
| 16b | DB có tài khoản seed `admin@hiimi.local / Admin@123` ⇒ export liệt kê trong `defaultCredentialAccounts` (DEF-T29) | PASS |
| 17–20 | 54 ảnh `/uploads` → D1, đổi đường dẫn, không còn tham chiếu `/uploads`, ảnh phục vụ từ D1 | PASS |

Tổng tiền đối soát: tổng đơn 246.382.000đ, cọc 131.086.000đ, còn lại 115.296.000đ, dòng hàng 234.891.000đ, tồn 539, giao dịch 64.649.000đ – khớp tuyệt đối.

## 4. Diễn tập trên D1 remote `tiem-len` – `evidence/remote/d1_remote_evidence.json`
Bộ dữ liệu nhỏ (61/40/30/75/48/16 dòng) import qua Cloudflare API trong 603 ms; SHA-256 theo bảng **trùng khớp 6/6** với DB cũ; tổng tiền và tồn khớp; sau đó **đã xoá toàn bộ dữ liệu giả lập** (D1 remote hiện trống, chỉ có schema).

## 5. Quy trình chuyển thật (khi chủ shop cung cấp file DB và thư mục uploads)
1. Sao lưu file DB cũ + `public/uploads` + `data/site.json` (giữ nguyên hệ thống cũ chạy).
2. `node worker/scripts/migration/export-prisma.mjs --db dev.db --site data/site.json --out migration.sql` – xử lý mọi vấn đề được báo (nếu có) cùng chủ shop; nếu `defaultCredentialAccounts` không rỗng, đổi mật khẩu/xoá các tài khoản đó ngay sau import.
3. `npx wrangler d1 execute tiem-len --remote --file migration.sql`.
4. `npx wrangler d1 export tiem-len --remote --output d1.sql && sqlite3 d1.sqlite < d1.sql` rồi `node worker/scripts/migration/reconcile.mjs --legacy dev.db --d1 d1.sqlite` – phải `ok: true`.
5. Triển khai Worker, chạy `upload-legacy-images.mjs`, áp SQL đổi đường dẫn, đối soát lại.
6. Chủ shop kiểm tra (đăng nhập, đơn, báo cáo) và **đồng ý chuyển** ⇒ trỏ tên miền. Đơn phát sinh trên hệ thống cũ trong lúc chuyển: đóng băng đặt hàng cũ (bảo trì 15 phút) trước bước 2.
7. Hệ thống cũ giữ chỉ-đọc ít nhất 30 ngày; chỉ gỡ khi chủ shop xác nhận bằng văn bản.

## 6. Rủi ro
- Dữ liệu thật có thể có lỗi mà dữ liệu giả lập không có (ví dụ email trùng chữ hoa/thường, đơn trước khi có cột `itemsTotal`) – export sẽ dừng và liệt kê, không im lặng sửa.
- Lần đăng nhập đầu của người dùng cũ dùng bcrypt (CPU) – xem DEPLOYMENT §5.
- Migration Prisma `20260113131624_add_weight_gram` thêm cột NOT NULL không mặc định: nếu DB thật được tạo bằng `db push` thay vì migrate, cột có thể thiếu – export xử lý (`items_total = total`, `shipping_fee = 0`) và kiểm tra tổng.
