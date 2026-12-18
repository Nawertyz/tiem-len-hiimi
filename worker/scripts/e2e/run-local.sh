#!/usr/bin/env bash
# Build giao diện, chạy Worker + D1 cục bộ mới, tạo admin + khách, nạp dữ liệu mẫu, chạy E2E trên Chrome.
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT="${PORT:-8787}"; OUT="${OUT:-../docs/screenshots/after}"
export HIIMI_EMAIL="${HIIMI_EMAIL:-admin@hiimi.local}" HIIMI_PASSWORD="${HIIMI_PASSWORD:-Admin2026x}"
export HIIMI_CUSTOMER="${HIIMI_CUSTOMER:-khachhang.e2e@gmail.com}" HIIMI_CUSTOMER_PASSWORD="${HIIMI_CUSTOMER_PASSWORD:-Khach2026x}"
(cd .. && npm run build >/dev/null)
STATE="$(mktemp -d /tmp/hiimi-e2e-XXXX)"
npx wrangler d1 migrations apply tiem-len --local --persist-to "$STATE" >/dev/null
HIIMI_PASSWORD="$HIIMI_PASSWORD" node scripts/create-user.mjs --email "$HIIMI_EMAIL" --name "Quản trị" --role ADMIN > "$STATE/u.sql"
HIIMI_PASSWORD="$HIIMI_CUSTOMER_PASSWORD" node scripts/create-user.mjs --email "$HIIMI_CUSTOMER" --name "Khách E2E" >> "$STATE/u.sql"
npx wrangler d1 execute tiem-len --local --persist-to "$STATE" --file "$STATE/u.sql" >/dev/null
npx wrangler dev --local --persist-to "$STATE" --port "$PORT" --var BANK_ACCOUNT_NUMBER:0000123456789 --var "BANK_ACCOUNT_NAME:TIEM LEN HIIMI DEMO" > "$STATE/wrangler.log" 2>&1 &
trap 'pkill -f -- "--persist-to $STATE" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null && break; sleep 1; done
node scripts/seed-demo.mjs --api "http://127.0.0.1:$PORT"
python3 -c "
import random
from PIL import Image
random.seed(1)
im=Image.effect_noise((3000,2200),60).convert('RGB')
im.save('$STATE/big.png')
"
BIG_IMAGE="$STATE/big.png" node scripts/e2e/run-e2e.mjs --base "http://127.0.0.1:$PORT" --out "$OUT"
