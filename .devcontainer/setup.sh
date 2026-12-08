#!/usr/bin/env bash
# Chạy một lần khi tạo Codespace.
#  - Nếu có Codespaces secret DOANTRUONG_DATABASE_URL: dùng CSDL trực tuyến đó (dữ liệu thật),
#    chỉ cập nhật cấu trúc bảng, KHÔNG tạo admin mẫu hay dữ liệu mẫu.
#  - Nếu không: dùng PostgreSQL trong Codespace, tạo admin/admin123 và dữ liệu mẫu.
set -euo pipefail
DB_URL="${DOANTRUONG_DATABASE_URL:-$DATABASE_URL}"
if [ ! -f .env ]; then
  cat > .env <<ENV
DATABASE_URL=${DB_URL}
SESSION_SECRET=$(openssl rand -base64 48 | tr -d '\n')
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
  echo "Xong. Website chạy ở cổng 3000, đăng nhập admin / admin123"
fi
