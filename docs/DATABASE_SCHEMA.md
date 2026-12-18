# Thiết kế database – D1 `tiem-len`

Nguồn: `worker/migrations/0001_initial_schema.sql` (sha256 `01e370be47d5ac673f1a5e078d0ec97be71f4238ec0ed6d3d7e87df88c8cb2b5`). Thời gian lưu dạng ISO 8601 UTC có mili-giây. Tiền là số nguyên VND.

## ERD

```
users 1──* sessions
users 1──* password_resets
users 1──* orders 1──* order_items      (order_items.product_id: ảnh chụp tại thời điểm đặt, không FK – sản phẩm có thể bị xoá)
             orders 1──* order_events
             orders 1──* bank_transactions (matched_order_id, có thể NULL)
products            (độc lập; site_settings.featuredProductIds tham chiếu mềm)
files               (ảnh sản phẩm: path products/…)
email_otps, login_attempts, rate_limits, site_settings, email_outbox, _assert
```

## Bảng và ràng buộc

| Bảng | Khoá / chỉ mục | Ràng buộc quan trọng |
|---|---|---|
| users | PK id, UNIQUE email | email = lower(trim(email)); role ∈ {USER, ADMIN}; session_version tăng khi đổi mật khẩu/email |
| sessions | PK id_hash (SHA-256 token) | FK user ON DELETE CASCADE; session_version phải khớp users |
| login_attempts, rate_limits | (key, thời điểm) | dọn theo cửa sổ thời gian |
| products | PK id, UNIQUE slug | price ≥ 0, quantity ≥ 0, weight_gram ≥ 0, wholesale_qty ≥ 1, json_valid(images_json), is_active ∈ {0,1} |
| orders | PK id, UNIQUE code; idx (user_id, created_at), (status, created_at) | status ∈ 10 trạng thái; payment_method ∈ {COD, BANK_TRANSFER}; total = items_total + shipping_fee; deposit + remaining = total; các số tiền ≥ 0 |
| order_items | idx order_id, product_id | quantity > 0, price_snapshot ≥ 0, position giữ thứ tự |
| order_events | idx (order_id, created_at) | type: PLACED, DEPOSIT_DECLARED, DEPOSIT_APPROVED, MAKING_STARTED, SHIPPED, COMPLETED, CANCELED |
| bank_transactions | idx (bank, created_at), matched_order_id | amount > 0 |
| email_otps | PK email | đăng ký chờ xác minh (10 phút, tối đa 5 lần nhập) |
| password_resets | PK token_hash | dùng một lần (used_at), hết hạn |
| site_settings | PK key | json_valid(value_json) |
| files | PK path | content_type ∈ jpeg/png/webp; 0 < size ≤ 1.900.000 byte |
| email_outbox | PK autoincrement | status ∈ {pending, sent} |
| _assert | – | CHECK ok = 1 (điều kiện trong batch nguyên tử) |

## Trạng thái đơn

```
CHO_COC (COD) ──khách báo đã CK──▶ CHO_DUYET_COC ──duyệt──▶ DA_COC ─┐
CHO_XAC_NHAN_GIAO_DICH (CK 100%) ─▶ CHO_DUYET_GIAO_DICH ─▶ DA_XAC_NHAN_GIAO_DICH ─┤
   (cron/Gmail có thể duyệt thẳng từ trạng thái chờ)                               ▼
                                                   DANG_LAM_HANG ─▶ DANG_GIAO ─▶ HOAN_TAT
Từ chối ⇒ quay lại trạng thái chờ ban đầu (không đụng kho).  Huỷ ⇒ HUY (hoàn kho nếu đã trừ).
```

## Ánh xạ từ Prisma

| Prisma (bản cũ) | D1 | Ghi chú |
|---|---|---|
| User.* camelCase | users.* snake_case | email chuẩn hoá chữ thường (trùng sau chuẩn hoá ⇒ dừng chuyển, báo chủ shop) |
| Product.isActive Boolean | is_active 0/1 | |
| DateTime (số ms hoặc text CURRENT_TIMESTAMP) | TEXT ISO UTC | `toIso()` xử lý cả hai dạng |
| Order (thiếu itemsTotal ở dữ liệu rất cũ) | items_total = total nếu cột không tồn tại | |
| OrderItem | order_items + position | |
| EmailOtp | email_otps | **không chuyển** (hết hạn sau 10 phút) |
| data/site.json | site_settings['site'] | chỉ giữ khoá hợp lệ, URL phải http(s) |
| public/uploads/* | files + đường dẫn `/api/files/products/…` | qua `upload-legacy-images.mjs` |
