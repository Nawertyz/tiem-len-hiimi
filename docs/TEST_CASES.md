# Test cases

## Integration API (D1 thật, `worker/tests/integration/flows.test.ts`) – 21 ca
| ID | Ca kiểm thử | Yêu cầu |
|---|---|---|
| IT-01 | Đăng ký với OTP qua email, chỉ @gmail.com, rồi đăng nhập | FR-05, BR-15 |
| IT-02 | Sai mật khẩu: một thông báo chung, khoá tạm sau nhiều lần | NFR-04 |
| IT-03 | Hash bcrypt từ Prisma đăng nhập được và được nâng cấp | NFR-06 |
| IT-04 | Link reset dùng một lần, hết hạn, huỷ phiên cũ, token giả bị từ chối | FR-05, DEF-T05 |
| IT-05 | Quên mật khẩu không lộ tài khoản admin | DEF-T26 |
| IT-06 | Đổi mật khẩu/email đăng xuất thiết bị khác | FR-06, DEF-T06 |
| IT-07 | Chặn ghi cross-site (Origin) và truy cập ẩn danh | NFR-04 |
| IT-08 | Hồ sơ giữ trường không gửi, địa chỉ phải đủ 3 cấp | FR-06 |
| IT-09 | COD cọc 30% làm tròn 1.000đ; CK 100%; giá và phí ship tính ở máy chủ | BR-01/02/04/05 |
| IT-10 | Quy tắc sỉ công bố được áp dụng và lưu đơn giá thực | BR-03, DEF-T01 |
| IT-11 | Kiểm tra tồn, cân nặng, tên/SĐT, địa chỉ | BR-07/08 |
| IT-12 | Chỉ chủ đơn xem được đơn (không IDOR) | BR-16 |
| IT-13 | Vòng đời: báo CK → duyệt (trừ kho 1 lần) → làm → giao → xong; admin thấy đơn đã báo | BR-12/14, DEF-T02 |
| IT-14 | Hai lượt duyệt tranh chiếc cuối: chỉ một thành công | BR-12 |
| IT-15 | Từ chối không đụng kho; huỷ gửi email cho khách | BR-13 |
| IT-16 | Đối soát email Timo: đúng mã + đúng số tiền, cửa sổ 10 phút, giới hạn 10 s | BR-10/11, DEF-T08/T27 |
| IT-17 | Đặt lại đơn trả dữ liệu sản phẩm hiện tại | FR-09 |
| IT-18 | Quyền ADMIN đọc từ database | NFR-04 |
| IT-19 | CRUD sản phẩm, kiểm tra slug/ảnh; trang công khai | FR-12 |
| IT-20 | Chỉ nhận ảnh thật và phục vụ được | DEF-T07 |
| IT-21 | Nội dung trang trong D1 có kiểm tra; báo cáo theo giờ VN | FR-13/14, DEF-T12/T13 |

## Unit API (`worker/tests/unit/pure.test.ts`) – 26 ca
extractAmount ×5 (vừa tăng / tăng / số dư / lớn nhất / không có) · feeByBracket ×8 mốc + phụ phí > 2 kg + cân nặng âm/NaN + ước tính · detectScope (tiền tố "Thành phố", đặc biệt HN–HCM–ĐN, cùng tỉnh, không rõ ⇒ liên miền) · normVN · getUnitPrice ×5 · getLineTotal · roundToThousand.

## Giao diện (`tests/frontend.test.tsx`) – 16 ca
safeRedirect ×9 (đường dẫn hợp lệ, `//`, `/\`, `https:`, `javascript:`, rỗng, null) · giỏ hàng ×3 (JSON hỏng, dòng sai, giữ giỏ qua tải lại + giới hạn tồn) · timeline ×2 · nhãn trạng thái phủ đủ CHECK của DB · định dạng VND.

## E2E (`worker/scripts/e2e/run-e2e.mjs`) – 10 bước
| ID | Bước |
|---|---|
| E2E-P1/P2 | 7 trang công khai × desktop 1366 + mobile 390: hiển thị, không tràn ngang, axe, ảnh chụp |
| E2E-01 | Tìm "móc khóa" lọc đúng |
| E2E-02 | Thêm giỏ → đăng nhập khách → thanh toán COD (hồ sơ trả chậm 1,5 s không ghi đè tên đã gõ) → trang QR |
| E2E-03 | Đơn của tôi → chi tiết |
| E2E-04 | Khách gọi API admin ⇒ 403 |
| E2E-05 | Admin duyệt cọc → làm hàng → giao → hoàn tất (kiểm tra trạng thái qua API) |
| E2E-07 | Admin thêm sản phẩm qua form có nhãn, ảnh 16,7 MB được thu nhỏ còn 0,91 MB |
| E2E-06 | Admin sản phẩm, báo cáo, nội dung trang |
| A11Y | 26 lượt quét axe: 0 vi phạm |

## Migration – 21 bước (`run-migration-test.sh`), D1 remote – 8 probe + diễn tập (xem MIGRATION_REPORT).
