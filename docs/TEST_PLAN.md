# Kế hoạch kiểm thử

| Mức | Công cụ | Phạm vi | Môi trường | Tiêu chí đạt |
|---|---|---|---|---|
| Unit (API) | Vitest 4 + @cloudflare/vitest-plugin | giá sỉ, phí ship, vùng, đọc email Timo, làm tròn | workerd | 100% pass |
| Integration (API) | Vitest + D1 **thật** (Miniflare) áp migration 0001 | 21 luồng: đăng ký OTP, đăng nhập, phiên, reset, CSRF, IDOR, đặt hàng, giá, kho đồng thời, đối soát, admin, upload, nội dung, báo cáo | D1 cục bộ | 100% pass, coverage dòng ≥ 80% |
| Unit/Component (giao diện) | Vitest + jsdom + Testing Library | safeRedirect, giỏ hàng, timeline, nhãn trạng thái ↔ CHECK của DB | jsdom | 100% pass |
| E2E | Playwright-core + Chrome thật | khách: duyệt, tìm, giỏ, thanh toán COD, QR, đơn; admin: duyệt → hoàn tất, thêm sản phẩm + ảnh lớn; quyền | wrangler dev + D1 cục bộ mới, dữ liệu mẫu | 100% pass, 0 lỗi console/5xx, 0 tràn ngang |
| Accessibility | axe-core 4.10 (WCAG 2.1 A/AA) trong E2E | 26 lượt trang, desktop + mobile | Chrome | 0 vi phạm |
| Migration | run-migration-test.sh | 21 bước | D1 cục bộ | 21/21 |
| D1 remote | Cloudflare API | schema, 8 probe ràng buộc, diễn tập + SHA-256 | D1 `tiem-len` | tất cả khớp, dọn sạch |
| Bảo mật | test tự động + npm audit + review | OWASP | – | 0 lỗ hổng production |
| Hiệu năng | bench.mjs | 8 điểm cuối | cục bộ | p95 < 50 ms |
| Regression | CI GitHub Actions | toàn bộ unit/integration/build/audit | ubuntu | xanh |

Không thực hiện được (ghi rõ trong TEST_REPORT): kiểm thử trên Worker đã deploy (BLOCKED – mạng), dữ liệu thật (NOT RUN – chưa có file), gửi email/Gmail thật (NOT RUN – cần bí mật của chủ shop; test dùng bộ giả lập `setGmailFetcherForTests`, `sent[]`).
