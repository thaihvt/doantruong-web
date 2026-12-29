#!/usr/bin/env bash
# Chạy một lần khi tạo Codespace.
# Bản nhiều trường: mặc định LUÔN dùng PostgreSQL trong Codespace với dữ liệu mẫu, kể cả khi có secret DOANTRUONG_DATABASE_URL,
# vì nâng cấp cấu trúc bảng sẽ làm hỏng web cũ đang dùng chung CSDL đó. Muốn dùng CSDL trực tuyến thì đặt thêm secret DOANTRUONG_USE_ONLINE_DB=1.
#  - Nếu dùng CSDL trực tuyến: dùng CSDL trực tuyến đó (dữ liệu thật),
#    chỉ cập nhật cấu trúc bảng, KHÔNG tạo admin mẫu hay dữ liệu mẫu.
#  - Nếu không: dùng PostgreSQL trong Codespace, tạo admin/admin123 và dữ liệu mẫu.
set -euo pipefail
[ "${DOANTRUONG_USE_ONLINE_DB:-}" = 1 ] || unset DOANTRUONG_DATABASE_URL
if [ -n "${DOANTRUONG_DATABASE_URL:-}" ]; then
  # bỏ khoảng trắng / dấu nháy thừa nếu lỡ dán vào secret
  DB_URL="$(printf '%s' "$DOANTRUONG_DATABASE_URL" | tr -d '\r\n' | sed -e 's/^[[:space:]"'"'"']*//' -e 's/[[:space:]"'"'"']*$//')"
else
  # Cài PostgreSQL ngay trong Codespace để chạy với dữ liệu mẫu
  sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postgresql >/dev/null
  bash .devcontainer/start-db.sh
  sudo -u postgres psql -qc "CREATE USER doantruong WITH PASSWORD 'doantruong'" 2>/dev/null || true
  sudo -u postgres psql -qc "CREATE DATABASE doantruong OWNER doantruong" 2>/dev/null || true
  DB_URL="postgres://doantruong:doantruong@127.0.0.1:5432/doantruong"
fi
if [ ! -f .env ]; then
  cat > .env <<ENV
DATABASE_URL="${DB_URL}"
SESSION_SECRET="$(openssl rand -hex 32)"
COOKIE_SECURE=false
UPLOAD_DIR=./uploads
ENV
fi
npm ci
export DATABASE_URL="$DB_URL"
for i in $(seq 1 30); do node -e "new (require('pg').Client)({connectionString:process.env.DATABASE_URL}).connect().then(()=>process.exit(0)).catch(()=>process.exit(1))" && break; sleep 2; done
node scripts/migrate.mjs
if [ -n "${DOANTRUONG_DATABASE_URL:-}" ]; then
  echo "Xong. Đang dùng CSDL trực tuyến; đăng nhập bằng tài khoản thật của trường."
else
  node scripts/create-admin.mjs admin admin123
  node scripts/seed-demo.mjs
  node scripts/seed-multi-demo.mjs
  node scripts/create-admin.mjs --he-thong hethong hethong123
  echo "Xong. Website chạy ở cổng 3000. Chọn trường rồi đăng nhập admin / admin123; quản trị hệ thống ở /he-thong: hethong / hethong123"
fi
