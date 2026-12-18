-- Tiệm Len Hiimi – schema chính thức trên Cloudflare D1 (SQLite).
-- Chuyển từ Prisma SQLite (prisma/schema.prisma + 9 migration của Prisma). Thời điểm lưu dạng ISO 8601 UTC (ms).
-- Bổ sung so với bản cũ: ràng buộc CHECK cho trạng thái/số lượng/tiền, phiên đăng nhập, mã đặt lại mật khẩu dùng một lần,
-- giới hạn đăng nhập sai, nội dung trang (thay data/site.json), kho ảnh (thay public/uploads), hàng đợi email.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  name TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  phone TEXT,
  province_id INTEGER,
  district_id INTEGER,
  ward_id INTEGER,
  street TEXT,
  address_note TEXT,
  -- Tăng mỗi khi đổi mật khẩu/email: mọi phiên cũ hết hiệu lực.
  session_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  session_version INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE login_attempts (
  key TEXT NOT NULL,
  attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX login_attempts_key_idx ON login_attempts (key, attempted_at);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 200),
  price INTEGER NOT NULL CHECK (price >= 0),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  images_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(images_json)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  wholesale_price INTEGER CHECK (wholesale_price IS NULL OR wholesale_price >= 0),
  wholesale_qty INTEGER CHECK (wholesale_qty IS NULL OR wholesale_qty >= 1),
  weight_gram INTEGER NOT NULL DEFAULT 0 CHECK (weight_gram >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX products_active_idx ON products (is_active, created_at DESC);
CREATE INDEX products_category_idx ON products (category);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'CHO_COC' CHECK (status IN (
    'CHO_COC', 'CHO_XAC_NHAN_GIAO_DICH', 'CHO_DUYET_COC', 'CHO_DUYET_GIAO_DICH', 'DA_COC',
    'DA_XAC_NHAN_GIAO_DICH', 'DANG_LAM_HANG', 'DANG_GIAO', 'HOAN_TAT', 'HUY')),
  user_id TEXT NOT NULL REFERENCES users (id),
  items_total INTEGER NOT NULL CHECK (items_total >= 0),
  shipping_fee INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  deposit_amount INTEGER NOT NULL CHECK (deposit_amount >= 0),
  remaining_amount INTEGER NOT NULL CHECK (remaining_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'COD' CHECK (payment_method IN ('COD', 'BANK_TRANSFER')),
  deposit_channel TEXT NOT NULL DEFAULT 'TIMO',
  shipping_name TEXT NOT NULL,
  shipping_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  note TEXT,
  payer_name TEXT,
  deposit_proof_url TEXT,
  deposit_declared_at TEXT,
  deposit_approved_at TEXT,
  stock_deducted_at TEXT,
  making_started_at TEXT,
  shipped_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (total = items_total + shipping_fee),
  CHECK (deposit_amount + remaining_amount = total)
);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders (status, created_at DESC);
CREATE INDEX orders_created_idx ON orders (created_at);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  price_snapshot INTEGER NOT NULL CHECK (price_snapshot >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  image_snapshot TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_product_idx ON order_items (product_id);

CREATE TABLE order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX order_events_order_idx ON order_events (order_id, created_at);

CREATE TABLE bank_transactions (
  id TEXT PRIMARY KEY,
  bank TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  content TEXT NOT NULL,
  occurred_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  matched_order_id TEXT REFERENCES orders (id)
);
CREATE INDEX bank_tx_bank_idx ON bank_transactions (bank, created_at);
CREATE INDEX bank_tx_matched_idx ON bank_transactions (matched_order_id);

CREATE TABLE email_otps (
  email TEXT PRIMARY KEY,
  name TEXT,
  password_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Mã đặt lại mật khẩu dùng một lần (thay token HMAC không thu hồi được của bản cũ).
CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id, created_at);

-- Giới hạn gửi email theo khóa (quên mật khẩu, OTP, liên hệ) – thay Map trong bộ nhớ của bản cũ.
CREATE TABLE rate_limits (
  key TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX rate_limits_key_idx ON rate_limits (key, at);

-- Nội dung trang (thay file data/site.json).
CREATE TABLE site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL CHECK (json_valid(value_json)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Ảnh tải lên (thay thư mục public/uploads). Ảnh công khai (ảnh sản phẩm).
CREATE TABLE files (
  path TEXT PRIMARY KEY,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 1900000),
  sha256 TEXT NOT NULL,
  data BLOB NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Email không gửi được (SMTP lỗi/chưa cấu hình) được giữ lại để xem/gửi lại, không làm hỏng nghiệp vụ.
CREATE TABLE email_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent')),
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Điều kiện trong batch (CHECK hỏng => cả batch rollback), dùng cho trừ tồn kho nguyên tử.
CREATE TABLE _assert (ok INTEGER NOT NULL CHECK (ok = 1));
