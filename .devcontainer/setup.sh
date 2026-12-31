#!/usr/bin/env bash
# Chạy một lần khi tạo Codespace.
# Bản nhiều trường: mặc định LUÔN dùng PostgreSQL trong Codespace với dữ liệu mẫu, kể cả khi có secret DOANTRUONG_DATABASE_URL,
# vì nâng cấp cấu trúc bảng sẽ làm hỏng web cũ đang dùng chung CSDL đó. Muốn dùng CSDL trực tuyến thì đặt thêm secret DOANTRUONG_USE_ONLINE_DB=1.
#  - Nếu dùng CSDL trực tuyến: dùng CSDL trực tuyến đó (dữ liệu thật),
#    chỉ cập nhật cấu trúc bảng, KHÔNG tạo admin mẫu hay dữ liệu mẫu.
#  - Nếu không: dùng PostgreSQL trong Codespace, tạo admin/admin123 và dữ liệu mẫu.
set -euo pipefail
PG_VERSION=16.16.0-beta.19
PG="$HOME/.doantruong-pg"

# step <tên bước> <giới hạn giây> <lệnh...>: in tên bước, 15 giây báo một lần là còn chạy, quá giới hạn thì dừng và báo lỗi
N=0
step() {
  local name="$1" limit="$2" from=$SECONDS beat rc=0; shift 2
  N=$((N + 1)); echo "[$N/$TOTAL] $name..."
  ( while sleep 15; do echo "      vẫn đang chạy, $((SECONDS - from)) giây"; done ) & beat=$!
  timeout "$limit" "$@" </dev/null || rc=$?
  kill "$beat" 2>/dev/null; wait "$beat" 2>/dev/null || true
  if [ $rc -ne 0 ]; then
    [ $rc -eq 124 ] && echo "      Quá $limit giây nên đã dừng."
    echo "CÀI ĐẶT DỪNG Ở BƯỚC $N ($name), mã lỗi $rc. Chạy lại: bash .devcontainer/setup.sh"
    exit $rc
  fi
  echo "      xong sau $((SECONDS - from)) giây"
}

[ "${DOANTRUONG_USE_ONLINE_DB:-}" = 1 ] || unset DOANTRUONG_DATABASE_URL
if [ -n "${DOANTRUONG_DATABASE_URL:-}" ]; then
  TOTAL=2
  # bỏ khoảng trắng / dấu nháy thừa nếu lỡ dán vào secret
  DB_URL="$(printf '%s' "$DOANTRUONG_DATABASE_URL" | tr -d '\r\n' | sed -e 's/^[[:space:]"'"'"']*//' -e 's/[[:space:]"'"'"']*$//')"
else
  TOTAL=5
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
export DATABASE_URL="$DB_URL"

step "Cài thư viện của website" 600 npm ci --no-audit --no-fund --loglevel=error
if [ -n "${DOANTRUONG_DATABASE_URL:-}" ]; then
  step "Cập nhật cấu trúc cơ sở dữ liệu" 180 node scripts/migrate.mjs
  echo "Xong. Đang dùng CSDL trực tuyến; đăng nhập bằng tài khoản thật của trường."
  exit 0
fi

# PostgreSQL lấy từ npm: tải vài giây, không cần apt-get và quyền root
install_pg() {
  set -e
  ARCH="linux-$(node -p process.arch)"
  mkdir -p "$PG"
  # Bản cài đặt trước dùng PostgreSQL từ apt: tắt đi để không tranh cổng 5432
  if command -v pg_ctlcluster >/dev/null; then sudo -n pg_ctlcluster "$(ls /etc/postgresql | head -1)" main stop </dev/null || true; fi
  npm install --prefix "$PG" --no-audit --no-fund --loglevel=error "@embedded-postgres/$ARCH@$PG_VERSION"
  [ -f "$PG/data/PG_VERSION" ] || "$PG/node_modules/@embedded-postgres/$ARCH/native/bin/initdb" -D "$PG/data" -U doantruong --pwfile=<(echo doantruong) -A scram-sha-256 -E UTF8 --locale=C >/dev/null
}
start_pg() {
  set -e
  bash .devcontainer/start-db.sh || { tail -20 "$PG/postgres.log"; exit 1; }
  node -e '
    const { Client } = require("pg");
    const c = new Client({ connectionString: process.env.DATABASE_URL.replace(/[^/]+$/, "postgres"), connectionTimeoutMillis: 10000 });
    (async () => {
      await c.connect();
      const r = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", ["doantruong"]);
      if (!r.rowCount) await c.query("CREATE DATABASE doantruong");
      await c.end();
    })().catch((e) => { console.error(e.message); process.exit(1); });'
}
seed() {
  set -e
  node scripts/create-admin.mjs admin admin123
  node scripts/seed-demo.mjs
  node scripts/seed-multi-demo.mjs
  node scripts/create-admin.mjs --he-thong hethong hethong123
}
export PG PG_VERSION
export -f install_pg start_pg seed
step "Tải PostgreSQL" 180 bash -c install_pg
step "Bật PostgreSQL" 90 bash -c start_pg
step "Tạo cấu trúc cơ sở dữ liệu" 120 node scripts/migrate.mjs
step "Tạo dữ liệu mẫu" 120 bash -c seed
echo "Xong. Website chạy ở cổng 3000. Chọn trường rồi đăng nhập admin / admin123; quản trị hệ thống ở /he-thong: hethong / hethong123"
