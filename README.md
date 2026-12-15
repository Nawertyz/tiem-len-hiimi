# Tiệm len Hiimi

Cửa hàng đồ len thủ công. Khách xem mẫu, chọn sản phẩm, đặt hàng và theo dõi tiến độ làm hàng. Người quản trị quản lý sản phẩm, kiểm tra giao dịch và cập nhật đơn.

## Cài đặt trên máy cá nhân

Trên GitHub, mở thư mục gốc của dự án ở nhánh đang xem, chọn **Code → Download ZIP** rồi giải nén. Nếu đã có mã nguồn, bạn có thể bỏ qua bước này.

Cài Node.js 24 và npm. Mở PowerShell tại thư mục có `package.json` và `prisma`.

### 1. Cài thư viện và tạo cấu hình

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -p "require('node:crypto').randomBytes(32).toString('base64')"
```

Lệnh cuối tạo khóa đăng nhập riêng cho máy của bạn. Trong `.env`, điền kết quả vào `NEXTAUTH_SECRET` và cấu hình các biến sau.

| Biến | Giá trị dùng trên máy cá nhân |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db` để dùng SQLite tại `prisma/dev.db` |
| `NEXTAUTH_URL` | `http://localhost:3000` |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Khóa vừa tạo, giữ ổn định giữa các lần chạy |

Không đưa `.env` lên Git. Các biến `NEXT_PUBLIC_*` có thể nhìn thấy trên trình duyệt. Chỉ dùng chúng cho thông tin dự định công khai.

### 2. Tạo database và khởi động

```powershell
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Mở [trang chủ](http://localhost:3000). Nếu muốn xem cửa hàng với sản phẩm mẫu, dừng máy chủ bằng **Ctrl+C**, kiểm tra `DATABASE_URL` đang trỏ tới database thử nghiệm mới rồi chạy `npx prisma db seed` và `npm run dev`.

> Seed có thể ghi lại mật khẩu và vai trò của tài khoản trùng email. Không chạy trên dữ liệu đang sử dụng.

Để chạy bản đã đóng gói, dừng máy chủ phát triển rồi chạy `npm run build` và `npm start`.

## Cách mua hàng

1. Chọn **Xem sản phẩm** trên trang chủ, mở mẫu muốn mua và thêm vào giỏ.
2. Đăng nhập hoặc đăng ký. Nếu đăng ký yêu cầu mã xác nhận, máy chủ cần được cấu hình gửi email.
3. Trong [giỏ hàng](http://localhost:3000/cart), chọn các sản phẩm cần đặt rồi chuyển sang thanh toán.
4. Nhập thông tin nhận hàng và kiểm tra phí vận chuyển. Chọn chuyển khoản toàn bộ hoặc đặt cọc 30% và thanh toán phần còn lại khi nhận hàng.
5. Sau khi đặt, vào [đơn hàng](http://localhost:3000/orders) và chọn mã đơn để xem tình trạng thanh toán, làm hàng và giao hàng.

## Cách hệ thống hoạt động

Next.js phục vụ giao diện và API. NextAuth quản lý phiên đăng nhập. Prisma đọc và ghi sản phẩm, đơn hàng cùng lịch sử trạng thái vào SQLite. Sau khi đặt, chỉ những sản phẩm đã mua được lấy khỏi giỏ.

Tài khoản có quyền quản trị truy cập [khu vực quản trị](http://localhost:3000/admin) để xử lý đơn. Khi một đơn bị hủy, trang chi tiết lấy lý do từ sự kiện hủy gần nhất.

## Khi cần kết nối dịch vụ bên ngoài

Xem [.env.example](.env.example) để cấu hình Gmail hoặc SMTP cho email, nhóm `VTP_*` cho Viettel Post và thông tin nhận tiền cho QR. Nếu không nhận được mã hoặc không tính được phí vận chuyển, kiểm tra cấu hình tương ứng rồi khởi động lại máy chủ. Không thực hiện giao dịch thật trên bản thử nghiệm.
