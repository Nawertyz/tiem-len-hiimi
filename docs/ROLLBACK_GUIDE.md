# Phục hồi · Tiệm len Hiimi

Không chuyển production trong đợt này. Giữ [mốc gốc](https://github.com/Nawertyz/tiem-len-hiimi/commit/282efde90213d15716e39c0f6f9662e8922723f3) để dựng lại bản so sánh ở môi trường biệt lập. Nếu cần rút bản QA, ngừng phát hành và tạo revert theo từng commit trên nhánh riêng. Không ghi đè nhánh gốc hoặc khôi phục secret đã lộ.

Xác minh OTP, đối soát thanh toán, tồn kho, quyền người dùng và email trên staging. Lint riêng chưa cấu hình. npm audit production từ 13 xuống 12 mục, còn 1 Critical, 6 High, 5 Moderate. Chặn phát hành.

Trước khi đổi hệ thống, lưu cấu hình riêng, bản dữ liệu, tài nguyên và phiên bản ứng dụng. Thử phục hồi ở môi trường cách ly rồi chạy [các ca đối chiếu](TRACEABILITY_MATRIX.md). Nếu có ghi mới sau chuyển đổi, tạm khóa ghi có phê duyệt, xuất chênh lệch, đối chiếu khóa và lịch sử, nhập có kiểm soát rồi xác nhận kết quả trước khi chuyển lưu lượng về. Chưa diễn tập rollback production.
