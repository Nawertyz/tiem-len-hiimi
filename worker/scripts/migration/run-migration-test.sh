#!/usr/bin/env bash
# End-to-end migration rehearsal on synthetic legacy data (no real customer data needed):
# fixture → export → import into a fresh local D1 → reconcile → tamper detection → bad-data rejection → app checks.
set -uo pipefail
cd "$(dirname "$0")/../.."
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true NODE_NO_WARNINGS=1
W="$(mktemp -d /tmp/hiimi-mig-XXXX)"; PORT="${PORT:-8791}"; PW='LegacyPass2026'; RC=0
step() { if [ "$2" = 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; RC=1; fi; }

node scripts/migration/make-legacy-fixture.mjs --out "$W/legacy.db" --password "$PW" --orders 400 > "$W/fixture.json"; step "fixture (9 Prisma migrations + data): $(cat "$W/fixture.json")" $?
node scripts/migration/export-prisma.mjs --db "$W/legacy.db" --site ../data/site.json --out "$W/import.sql" > "$W/export-report.json"; step "export → SQL ($(grep -c '^INSERT' "$W/import.sql") INSERT)" $?
npx wrangler d1 migrations apply tiem-len --local --persist-to "$W/d1" > /dev/null 2>&1; step "schema 0001 on fresh local D1" $?
npx wrangler d1 execute tiem-len --local --persist-to "$W/d1" --file "$W/import.sql" > "$W/import.log" 2>&1; step "import into local D1" $?
F=$(ls "$W"/d1/v3/d1/miniflare-D1DatabaseObject/*.sqlite | grep -v metadata)
node scripts/migration/reconcile.mjs --legacy "$W/legacy.db" --d1 "$F" > "$W/reconcile.json"; step "reconcile row-by-row + money totals (see reconcile.json)" $?

# consistent copy (the live D1 file keeps recent pages in its WAL), then change one field of one order
node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync(process.argv[1],{readOnly:true}).exec(\"VACUUM INTO '\"+process.argv[2]+\"'\");const d=new DatabaseSync(process.argv[2]);d.exec(\"UPDATE orders SET note='x' WHERE code='HIIMI1007'\")" "$F" "$W/tampered.sqlite"
node scripts/migration/reconcile.mjs --legacy "$W/legacy.db" --d1 "$W/tampered.sqlite" > "$W/tampered.json"; [ $? -ne 0 ] && grep -q '"different": 1' "$W/tampered.json"; step "reconcile detects a single altered row" $?

cp "$W/legacy.db" "$W/bad.db"
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.argv[1]);d.exec(\"UPDATE \\\"User\\\" SET email='KHACH2@gmail.com' WHERE email='khach1@gmail.com'; UPDATE \\\"Order\\\" SET total=total+1 WHERE code='HIIMI1003'\")" "$W/bad.db"
node scripts/migration/export-prisma.mjs --db "$W/bad.db" --out "$W/bad.sql" > "$W/bad-report.json" 2>/dev/null; [ $? -eq 1 ] && [ ! -f "$W/bad.sql" ] && grep -q 'trùng email' "$W/bad-report.json" && grep -q 'HIIMI1003' "$W/bad-report.json"; step "export refuses inconsistent data (duplicate email by case, wrong total) and writes no SQL" $?

cp "$W/legacy.db" "$W/seeded.db"
node -e "const {DatabaseSync}=require('node:sqlite');const b=require('bcryptjs');new DatabaseSync(process.argv[1]).prepare('INSERT INTO \"User\" (id,email,name,passwordHash,role) VALUES (?,?,?,?,?)').run('seed-admin','admin@hiimi.local','Hiimi Admin',b.hashSync('Admin@123',10),'ADMIN')" "$W/seeded.db"
node scripts/migration/export-prisma.mjs --db "$W/seeded.db" --out "$W/seeded.sql" > "$W/seeded-report.json"; node -e "const r=require(process.argv[1]);process.exit(r.defaultCredentialAccounts.length===1&&r.defaultCredentialAccounts[0].email==='admin@hiimi.local'?0:1)" "$W/seeded-report.json"; step "export reports the public seed account admin@hiimi.local / Admin@123 (DEF-T29)" $?

npx wrangler dev --local --persist-to "$W/d1" --port "$PORT" > "$W/wrangler.log" 2>&1 &
trap 'pkill -f -- "--persist-to $W/d1" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT/api/health" > /dev/null && break; sleep 1; done
B="http://127.0.0.1:$PORT/api"; H=(-H 'content-type: application/json' -H "origin: http://127.0.0.1:$PORT")
curl -s -c "$W/admin.jar" "${H[@]}" -d "{\"email\":\"Admin.Hiimi@Gmail.com\",\"password\":\"$PW\"}" "$B/auth/login" | grep -q '"ok":true'; step "legacy admin logs in with the old bcrypt password (email case-insensitive)" $?
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.argv[1]);const r=d.prepare(\"SELECT password_hash FROM users WHERE email='admin.hiimi@gmail.com'\").get();process.exit(r.password_hash.startsWith('pbkdf2')?0:1)" "$F"; step "bcrypt hash upgraded to PBKDF2 on first login" $?
curl -s -c "$W/admin2.jar" "${H[@]}" -d "{\"email\":\"admin.hiimi@gmail.com\",\"password\":\"$PW\"}" "$B/auth/login" | grep -q '"ok":true'; step "second login works with the upgraded hash" $?
curl -s -b "$W/admin.jar" "$B/admin/orders?tab=canceled" > "$W/canceled.json"; node -e "const j=require(process.argv[1]);process.exit(j.orders.length===40?0:1)" "$W/canceled.json"; step "admin sees the 40 migrated cancelled orders" $?
curl -s -b "$W/admin.jar" "$B/admin/orders/HIIMI1009" | grep -q 'Khách đổi ý'; step "cancel reason carried over from order events" $?
curl -s -b "$W/admin.jar" "$B/admin/reports?period=year&year=2026" > "$W/report.json"; step "admin report endpoint answers on migrated data" $?
curl -s -c "$W/user.jar" "${H[@]}" -d "{\"email\":\"khach7@gmail.com\",\"password\":\"$PW\"}" "$B/auth/login" | grep -q '"ok":true'; step "legacy customer logs in" $?
curl -s -b "$W/user.jar" "$B/orders" > "$W/my-orders.json"; node -e "const j=require(process.argv[1]);const n=(j.orders||j).length;process.exit(n>0?0:1)" "$W/my-orders.json"; step "customer sees own migrated orders" $?
curl -s "$B/products?q=len" | grep -q 'san-pham-len'; step "migrated products are listed (inactive excluded)" $?

# legacy /uploads images → D1 through the admin API, then repoint references
mkdir -p "$W/uploads"; i=0
for ref in $(node -e "console.log(require(process.argv[1]).legacyUploadRefs.join(' '))" "$W/export-report.json"); do
  i=$((i+1)); f="$W/uploads/${ref#/uploads/}"
  if [[ "$f" == *.png ]]; then cp ../public/brand-product-$(( (i % 7) + 1 )).jpg /tmp/_x.jpg; python3 -c "from PIL import Image;Image.open('/tmp/_x.jpg').save('$f')"; else cp ../public/brand-product-$(( (i % 7) + 1 )).jpg "$f"; fi
done
HIIMI_EMAIL=admin.hiimi@gmail.com HIIMI_PASSWORD="$PW" node scripts/migration/upload-legacy-images.mjs --api "http://127.0.0.1:$PORT" --dir "$W/uploads" --refs "$W/export-report.json" --out "$W/rewrite-images.sql" > "$W/images.json"; step "upload $(ls "$W/uploads" | wc -l) legacy images into D1 via admin API" $?
npx wrangler d1 execute tiem-len --local --persist-to "$W/d1" --file "$W/rewrite-images.sql" > /dev/null 2>&1; step "repoint image references" $?
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.argv[1],{readOnly:true});const a=d.prepare(\"SELECT COUNT(*) n FROM products WHERE images_json LIKE '%/uploads/%'\").get().n+d.prepare(\"SELECT COUNT(*) n FROM order_items WHERE image_snapshot LIKE '/uploads/%'\").get().n;process.exit(a===0?0:1)" "$F"; step "no /uploads references left" $?
U=$(node -e "console.log(Object.values(require(process.argv[1]).uploaded)[0])" "$W/rewrite-images.map.json"); curl -sf -o /dev/null "http://127.0.0.1:$PORT$U"; step "migrated image is served from D1 ($U)" $?

mkdir -p ../docs/evidence/migration && cp "$W"/{fixture.json,export-report.json,reconcile.json,tampered.json,bad-report.json} ../docs/evidence/migration/
echo "workdir: $W"; exit $RC
