# Tài liệu API – Tiệm Len Hiimi 2.0

Gốc: `/api`. JSON UTF-8. Lỗi: HTTP 4xx/5xx kèm `{ "ok": false, "message": "…" }` (thông báo tiếng Việt, không lộ chi tiết nội bộ).
Xác thực: cookie `hiimi_session` (HttpOnly, SameSite=Lax, Secure trên HTTPS, 30 ngày). Mọi request **ghi** (POST/PATCH/PUT/DELETE) phải có header `Origin` trùng với máy chủ, nếu không → 403.
Ký hiệu quyền: 🌐 công khai · 👤 đã đăng nhập · 🔑 ADMIN (vai trò đọc lại từ D1 mỗi lần).

## Hệ thống
| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | /health | 🌐 | `{ok:true}` – kiểm tra sau triển khai |

## Xác thực (`auth`)
| Method | Đường dẫn | Quyền | Body / Ghi chú |
|---|---|---|---|
| POST | /auth/register | 🌐 | `{name, email(@gmail.com), password(≥8)}` → gửi OTP 6 số qua email (giới hạn tần suất) |
| POST | /auth/verify-otp | 🌐 | `{email, otp}` → tạo tài khoản; tối đa 5 lần nhập, hết hạn 10 phút |
| POST | /auth/login | 🌐 | `{email, password}` → đặt cookie; sai 8 lần/15 phút ⇒ 429; một thông báo chung cho sai email/mật khẩu |
| POST | /auth/logout | 👤 | xoá phiên |
| GET | /auth/session | 🌐 | `{user|null}` |
| POST | /auth/forgot-password | 🌐 | `{email}` → luôn trả ok (không lộ email tồn tại); link dùng một lần |
| POST | /auth/reset-password | 🌐 | `{token, password}` → đổi mật khẩu, huỷ mọi phiên |

## Tài khoản (`account`) 👤
| Method | Đường dẫn | Body |
|---|---|---|
| GET | /account/profile | – |
| PATCH | /account/profile | `{name?, phone?, provinceId?, districtId?, wardId?, street?, addressNote?}` – trường không gửi được giữ nguyên; địa chỉ phải đủ 3 cấp |
| POST | /account/change-password | `{currentPassword, newPassword}` – các thiết bị khác bị đăng xuất |
| POST | /account/change-email | `{newEmail, currentPassword}` |

## Công khai (`public`) 🌐
| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /products?q=&category=&sort=new\|price_asc\|price_desc&ids= | chỉ sản phẩm đang bán; LIKE đã escape `% _ \` |
| GET | /products/:slug | không trả cân nặng nội bộ khác ngoài phần cần hiển thị |
| GET | /categories | danh mục |
| GET | /site | nội dung trang chủ/giới thiệu/liên hệ |
| GET | /config | thông tin ngân hàng hiển thị trên trang QR, tỷ lệ cọc |
| GET | /locations?level=province\|district\|ward&parent= | proxy có cache tới provinces.open-api.vn |
| POST | /shipping/quote | `{items:[{productId,qty}], provinceCode}` → phí ship (cân nặng lấy từ D1) |
| POST | /contact | `{name, phone, message}` – giới hạn tần suất |
| GET | /files/products/:name | ảnh sản phẩm từ D1, `Cache-Control: immutable`, ETag, `nosniff`, CSP sandbox |

## Đơn hàng (`orders`) 👤 – chỉ chủ đơn (không IDOR)
| Method | Đường dẫn | Body / Ghi chú |
|---|---|---|
| POST | /orders | `{items:[{productId,qty}], shippingName(chỉ chữ), shippingPhone(0 + 9 số), shippingAddress, addressParts?, note?, paymentMethod: COD\|BANK_TRANSFER}` → `{code}`; giá, tồn, cân nặng, phí ship tính lại ở máy chủ |
| GET | /orders | danh sách đơn của tôi |
| GET | /orders/:code, /orders/:code/detail | chi tiết + timeline sự kiện |
| POST | /orders/:code/declare-deposit | `{payerName?}` khách báo đã chuyển khoản |
| POST | /orders/:code/check-payment | kiểm tra email Timo ngay (giới hạn 1 lần/10 s/đơn) |
| POST | /orders/:code/reorder | trả về sản phẩm hiện tại để đặt lại |
| GET | /reconcile?code= | đối soát công khai cho trang QR (giới hạn 1 lần/10 s/mã) |

## Quản trị (`admin`) 🔑
| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /admin/orders?tab=waiting\|overdue\|paidDeposit\|paidFull\|making\|shipping\|done\|canceled | tối đa 500 đơn + số lượng theo trạng thái |
| GET | /admin/orders/:code | đơn + sản phẩm + sự kiện + lý do huỷ |
| PATCH | /admin/orders/:code/approve-deposit | duyệt (trừ kho nguyên tử, chỉ một lần) |
| PATCH | /admin/orders/:code/reject-deposit | từ chối (không đụng kho) |
| PATCH | /admin/orders/:code/status | `{status: DANG_LAM_HANG\|DANG_GIAO\|HOAN_TAT}` theo đúng thứ tự |
| PATCH | /admin/orders/:code/cancel | `{reason}` bắt buộc; hoàn kho nếu đã trừ; email cho khách |
| GET/POST | /admin/products | danh sách / tạo `{name, slug, price, quantity, description, category, images[], weightGram≥1, wholesalePrice?, wholesaleQty?, isActive}` |
| GET/PATCH/DELETE | /admin/products/:id | |
| POST | /upload | multipart `file` – chỉ JPEG/PNG/WebP theo magic bytes, ≤ 1,9 MB → `{url}` |
| GET/PATCH | /admin/site | chỉ khoá đã biết; URL mạng xã hội phải http(s) |
| GET | /admin/reports?from=&to= | doanh thu theo ngày giờ Việt Nam |
| POST | /admin/bank-transactions | nhập giao dịch tay `{bank, amount, content, occurredAt?}` |
| POST | /admin/reconcile | chạy đối soát ngay |
| GET | /admin/email-outbox | email gửi lỗi đang chờ |

## Ánh xạ từ API cũ (Next.js)
Các đường dẫn được giữ nguyên tên nhóm (`/api/orders`, `/api/admin/...`, `/api/upload`, `/api/reconcile`) để giảm thay đổi giao diện. Thay đổi: `/api/auth/[...nextauth]` → `/auth/login`, `/auth/logout`, `/auth/session`. Thư viện `src/lib/momo.ts` cũ không có route và không được giao diện dùng nên được bỏ. Bản cũ có hai route trùng chức năng nhập giao dịch (`/admin/bank-transactions` ngoài `/api` và `/api/admin/bank-transactions`, không có giao diện); bản mới giữ một: `POST /api/admin/bank-transactions`.
