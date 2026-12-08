#!/usr/bin/env bash
# Chạy một lần khi tạo Codespace: cài thư viện, tạo bảng, tạo admin và dữ liệu mẫu.
set -euo pipefail
if [ ! -f .env ]; then
  cat > .env <<ENV
DATABASE_URL=${DATABASE_URL}
SESSION_SECRET=$(openssl rand -base64 48 | tr -d '\n')
COOKIE_SECURE=false
UPLOAD_DIR=./uploads
ENV
fi
npm ci
for i in $(seq 1 30); do node -e "new (require('pg').Client)({connectionString:process.env.DATABASE_URL}).connect().then(()=>process.exit(0)).catch(()=>process.exit(1))" && break; sleep 2; done
node scripts/migrate.mjs
node scripts/create-admin.mjs admin admin123
node scripts/seed-demo.mjs
echo "Xong. Website chạy ở cổng 3000, đăng nhập admin / admin123"
