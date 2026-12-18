# Đối soát dữ liệu

Phương pháp: với mỗi bảng, ánh xạ dòng cũ sang bộ giá trị chuẩn (cùng thứ tự cột với truy vấn D1), so theo khoá chính: **thiếu / thừa / khác**; thêm SHA-256 của toàn bảng (dòng JSON được sắp xếp) và 6 tổng kiểm soát.

| Lần | Môi trường | users | products | orders | order_items | order_events | bank_tx | Tổng tiền/tồn | Kết quả |
|---|---|---|---|---|---|---|---|---|---|
| R1 | D1 cục bộ, 400 đơn | 61=61 | 40=40 | 400=400 | 1000=1000 | 640=640 | 201=201 | 6/6 khớp | MATCH (`evidence/migration/reconcile.json`) |
| R2 | Bản sao bị sửa 1 trường | | | different 1 | | | | | Phát hiện đúng (`tampered.json`) |
| R3 | D1 cục bộ, 30 đơn | 61 | 40 | 30 | 75 | 48 | 16 | khớp | MATCH (`evidence/remote/rehearsal-local-reconcile.json`) |
| R4 | **D1 remote**, 30 đơn | 61 | 40 | 30 | 75 | 48 | 16 | 16.029.000 / 8.743.000 / 7.286.000 / 539 | SHA-256 6/6 trùng R3 (`evidence/remote/d1_remote_evidence.json`) |
| R5 | Dữ liệu thật | – | – | – | – | – | – | – | **NOT RUN** – chưa có file DB thật |
