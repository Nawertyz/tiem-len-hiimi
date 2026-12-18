# Hồ sơ nghiệm thu – Tiệm Len Hiimi 2.0

**Ngày:** 2026-12-16 · **Phiên bản:** 2.0.0 · **Commit gốc:** `5f9a3f4` (mã nguồn nhận được, sha256 zip `63f68670…`)

## Kết luận: **CHẤP NHẬN CÓ ĐIỀU KIỆN (CONDITIONALLY ACCEPTED)** – chưa đủ điều kiện chuyển production

Mã nguồn, database D1 và công cụ chuyển dữ liệu đã hoàn thành và được kiểm chứng. **Chưa** tuyên bố triển khai thành công vì Worker chưa được deploy và dữ liệu thật chưa được chuyển.

## Đã hoàn thành và có bằng chứng
| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| Kiến trúc Cloudflare Workers + D1, một database `tiem-len` | Xong | `docs/ARCHITECTURE.md`, `worker/wrangler.jsonc` |
| D1 remote đã tạo và áp schema 0001 | Xong | `docs/evidence/remote/d1_remote_evidence.json` |
| Ràng buộc dữ liệu trên D1 remote (8 probe) | 8/8 PASS | như trên |
| Diễn tập chuyển dữ liệu remote, SHA-256 6/6 bảng khớp, đã dọn sạch | PASS | như trên |
| Diễn tập chuyển dữ liệu cục bộ 21 bước (400 đơn, 54 ảnh) | 21/21 PASS | `docs/evidence/migration/` |
| Test API (D1 thật) | 47/47 PASS, coverage dòng 81,56% | `docs/evidence/worker-*.txt` |
| Test giao diện | 16/16 PASS | `docs/evidence/frontend-tests.txt` |
| E2E Chrome thật (khách + admin) | 10/10 PASS | `docs/screenshots/after/e2e-result.json` |
| WCAG 2.1 AA (axe-core) | 0 vi phạm / 26 lượt quét | như trên |
| Lỗ hổng phụ thuộc | 0 (production và dev, cả hai gói) | `npm audit` |
| Lỗi tìm thấy | 29 (28 Fixed, 1 Open chờ chủ shop) | `docs/DEFECT_REPORT.md` |
| Thiết kế lại giao diện (không gradient, không tím/xanh) | Xong, ảnh trước/sau | `docs/UI_UX_DESIGN.md`, `docs/screenshots/` |
| Tài liệu SDLC + CI/CD | Xong | `docs/*.md`, `.github/workflows/` |

## Điều kiện còn lại trước khi chuyển chính thức
| # | Hạng mục | Trạng thái | Cần gì |
|---|---|---|---|
| C1 | Deploy Worker + giao diện | **BLOCKED** | Máy kiểm thử bị chặn `workers.cloudflare.com`. Chủ dự án chạy `npm run deploy` trên máy mình, hoặc thêm secret `CLOUDFLARE_API_TOKEN` cho workflow Deploy, hoặc cho phép host này trong cài đặt mạng. |
| C2 | Chuyển dữ liệu thật | **NOT RUN** | File database Prisma thật, thư mục `public/uploads` và `data/site.json` đang dùng. |
| C3 | Bí mật vận hành (SMTP, tài khoản ngân hàng, Gmail OAuth) | NOT RUN | Chủ shop tự nhập bằng `wrangler secret put` – không gửi qua chat. |
| C4 | Smoke test trên edge + đo CPU đăng nhập bcrypt cũ | Chờ C1 | Theo `docs/DEPLOYMENT.md` §3, §5. |
| C5 | Ảnh bản quyền trong `public/` (DEF-T22) | Open | Chủ shop thay bằng ảnh sản phẩm thật rồi xoá. |
| C5b | Tài khoản mật khẩu mặc định từ seed cũ (DEF-T29) | Chờ C2 | Xem `defaultCredentialAccounts` trong báo cáo export; đổi mật khẩu hoặc xoá. |
| C6 | Chủ shop đồng ý chuyển tên miền | Chờ | Hệ thống cũ giữ nguyên tới khi đồng ý. |

## Không thay đổi nghiệp vụ
Toàn bộ chức năng bản cũ có mặt (xem `docs/TRACEABILITY_MATRIX.md`). Thay đổi hành vi đều là sửa lỗi có ghi trong DEFECT_REPORT – đáng chú ý: **giá sỉ mặc định nay được áp dụng ở máy chủ đúng như trang web công bố (DEF-T01)** và **phí ship không còn bị tính theo vùng liên miền cho mọi đơn (DEF-T03)**; cả hai làm số tiền khách trả thấp hơn bản cũ trong các trường hợp đó. Chủ shop cần xác nhận đây là quy tắc mong muốn.

## Ký nghiệm thu
| Vai trò | Họ tên | Ngày | Chữ ký |
|---|---|---|---|
| Chủ shop | | | |
| Kỹ thuật | | | |

> Cập nhật 17/12/2026: connector Cloudflare có thể tải lên Worker (đã dùng cho NawDownloader edge), nhưng chỉ nhận mã gõ trực tiếp trong lệnh, không đọc được tệp; giao diện của dự án này là 2,1 MB tệp nhị phân/tĩnh (54 tệp) nên không chuyển được qua kênh đó một cách tin cậy. Cách mở khóa không đổi.
