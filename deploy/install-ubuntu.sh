#!/usr/bin/env bash
# Cài (hoặc cập nhật) website trên máy chủ Ubuntu 22.04 trở lên.
#
#   sudo bash install-ubuntu.sh                cài mới, hoặc cập nhật mã nguồn nếu đã cài
#   sudo bash install-ubuntu.sh --recopy-data  XÓA dữ liệu trên máy này rồi chép lại từ Neon
#
# Tuỳ chọn qua biến môi trường: HTTP_PORT (mặc định 80), APP_PORT (mặc định 3000).
set -euo pipefail

APP=/opt/doantruong
DATA=/var/lib/doantruong
REPO=https://github.com/thaihvt/doantruong-web.git
BRANCH=${BRANCH:-main}
HTTP_PORT=${HTTP_PORT:-80}
APP_PORT=${APP_PORT:-3000}

say() { printf '\n\033[1;34m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mLỗi: %s\033[0m\n' "$*" >&2; exit 1; }
pg() { (cd / && runuser -u postgres -- psql -v ON_ERROR_STOP=1 -tA "$@"); }
port_user() { ss -ltnpH "sport = :$1" | grep -o '"[^"]*"' | tr -d '"' | sort -u | tr '\n' ' ' || true; }

main() {
  local recopy=false
  case "${1:-}" in
    "") ;;
    --recopy-data) recopy=true ;;
    *) die "Không hiểu tuỳ chọn: $1" ;;
  esac

  [ "$(id -u)" = 0 ] || die "Hãy chạy bằng sudo."
  command -v apt-get >/dev/null || die "Script này chỉ dùng cho Ubuntu/Debian."

  # Dừng sớm nếu cổng đang có chương trình khác dùng, để không làm hỏng dịch vụ có sẵn
  local user
  user=$(port_user "$HTTP_PORT")
  [ -z "$user" ] || [ "$user" = "nginx " ] ||
    die "Cổng $HTTP_PORT đang được dùng bởi: $user. Chạy lại với cổng khác, ví dụ: sudo HTTP_PORT=8080 bash $0"
  if [ ! -f "$APP/.env" ]; then
    user=$(port_user "$APP_PORT")
    [ -z "$user" ] || die "Cổng $APP_PORT đang được dùng bởi: $user. Chạy lại với cổng khác, ví dụ: sudo APP_PORT=3100 bash $0"
  fi

  say "1/6 Cài Node.js, PostgreSQL, nginx"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get install -y -q ca-certificates curl git openssl postgresql nginx cron
  local node_major
  node_major=$(/usr/bin/node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
  if [ "$node_major" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y -q nodejs
  fi

  say "2/6 Tải mã nguồn về $APP"
  if [ -d "$APP/.git" ]; then
    git -C "$APP" fetch -q origin "$BRANCH"
    git -C "$APP" checkout -q -B "$BRANCH" FETCH_HEAD
  else
    [ ! -e "$APP" ] || [ -z "$(ls -A "$APP")" ] || die "$APP đã có sẵn nhưng không phải do script này tạo. Hãy đổi tên thư mục đó rồi chạy lại."
    git clone -q --branch "$BRANCH" "$REPO" "$APP"
  fi
  cd "$APP"

  say "3/6 Chuẩn bị cơ sở dữ liệu và cấu hình"
  id doantruong >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin doantruong
  install -d -o doantruong -g doantruong "$DATA" "$DATA/uploads"
  install -d -m 700 /var/backups/doantruong # bản sao lưu có mật khẩu đã mã hoá, chỉ root được đọc
  systemctl enable --now postgresql
  if [ ! -f .env ]; then
    local pw dbport
    pw=$(openssl rand -hex 24)
    dbport=$(pg -c "SHOW port")
    [ "$(pg -c "SELECT 1 FROM pg_roles WHERE rolname='doantruong'")" = 1 ] || pg -c "CREATE ROLE doantruong LOGIN" >/dev/null
    echo "ALTER ROLE doantruong LOGIN PASSWORD '$pw'" | pg >/dev/null
    [ "$(pg -c "SELECT 1 FROM pg_database WHERE datname='doantruong'")" = 1 ] || pg -c "CREATE DATABASE doantruong OWNER doantruong" >/dev/null
    # COOKIE_SECURE=false vì lúc đầu web chạy http trong mạng nhà; đổi thành true khi đã có HTTPS
    (umask 077; sed -e "s|^DATABASE_URL=.*|DATABASE_URL=postgres://doantruong:$pw@127.0.0.1:$dbport/doantruong|" \
      -e "s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -hex 32)|" \
      -e "s|^UPLOAD_DIR=.*|UPLOAD_DIR=$DATA/uploads|" \
      -e "s|^COOKIE_SECURE=.*|COOKIE_SECURE=false|" \
      -e "s|^PORT=.*|PORT=$APP_PORT|" .env.example > .env.tmp)
    mv .env.tmp .env
  fi
  APP_PORT=$(sed -n 's/^PORT=//p' .env)

  say "4/6 Build website (vài phút)"
  bash scripts/build.sh
  # Có migration mới thì sao lưu và dừng web trước: web cũ không chạy được trên cấu trúc bảng mới
  if [ "$(pg -d doantruong -c "SELECT to_regclass('public.users') IS NOT NULL")" = t ]; then
    bash deploy/backup.sh
    systemctl stop doantruong 2>/dev/null || true
  fi
  node scripts/migrate.mjs || { systemctl start doantruong 2>/dev/null || true; die "Không nâng cấp được cơ sở dữ liệu, dữ liệu vẫn như cũ."; }
  chown -R doantruong:doantruong .next
  [ ! -f .next/standalone/.env ] || chmod 600 .next/standalone/.env

  say "5/6 Dữ liệu"
  local has_data
  has_data=$(pg -d doantruong -c "SELECT EXISTS (SELECT 1 FROM users)")
  if [ "$has_data" = f ] || $recopy; then
    if [ -z "${SOURCE_DATABASE_URL:-}" ]; then
      echo "Dán chuỗi kết nối Neon (postgresql://...) rồi nhấn Enter. Chữ sẽ không hiện ra khi dán."
      echo "Lấy ở console.neon.tech: mở project, bấm Connect."
      read -rsp "> " SOURCE_DATABASE_URL </dev/tty; echo
    fi
    # bỏ khoảng trắng, dấu nháy và phần "psql" nếu người dùng chép cả lệnh
    SOURCE_DATABASE_URL=$(printf %s "$SOURCE_DATABASE_URL" | grep -oE "postgres(ql)?://[^'\" ]+" || true)
    [ -n "$SOURCE_DATABASE_URL" ] || die "Chuỗi kết nối phải bắt đầu bằng postgresql://. Chạy lại script để nhập lại."
    export SOURCE_DATABASE_URL
    if [ "$has_data" = t ]; then
      bash deploy/backup.sh
      systemctl stop doantruong 2>/dev/null || true
      node scripts/copy-online.mjs --force || { systemctl start doantruong || true; die "Chép dữ liệu không thành công."; }
    else
      node scripts/copy-online.mjs || die "Chép dữ liệu không thành công. Sửa lỗi ở trên rồi chạy lại script."
    fi
    chown -R doantruong:doantruong "$DATA/uploads"
  else
    echo "Đã có dữ liệu, giữ nguyên."
  fi

  say "6/6 Bật dịch vụ"
  cp deploy/doantruong.service /etc/systemd/system/doantruong.service
  systemctl daemon-reload
  systemctl enable -q doantruong
  systemctl restart doantruong
  local ips
  ips=$(hostname -I | tr ' ' '\n' | grep -E '^[0-9.]+$' | tr '\n' ' ' || true)
  if [ ! -f /etc/nginx/sites-available/doantruong ]; then
    # $http_host giữ cả số cổng, cần khi HTTP_PORT khác 80
    sed -e "s|listen 80;|listen $HTTP_PORT;|" \
      -e "s|server_name .*;|server_name localhost $(hostname) $(hostname).local $ips;|" \
      -e "s|127.0.0.1:3000|127.0.0.1:$APP_PORT|" \
      -e 's|Host \$host;|Host $http_host;|' deploy/nginx.conf > /etc/nginx/sites-available/doantruong
    ln -sf /etc/nginx/sites-available/doantruong /etc/nginx/sites-enabled/doantruong
  fi
  nginx -t
  systemctl enable -q --now nginx
  systemctl reload nginx
  echo "30 2 * * * root bash $APP/deploy/backup.sh >/dev/null" > /etc/cron.d/doantruong-backup

  local i ok=false
  for i in $(seq 30); do
    if curl -fs -o /dev/null "http://127.0.0.1:$APP_PORT/"; then ok=true; break; fi
    sleep 1
  done
  $ok || die "Web chưa trả lời. Xem lỗi bằng: sudo journalctl -u doantruong -n 50"

  local suffix="" ip
  [ "$HTTP_PORT" = 80 ] || suffix=":$HTTP_PORT"
  say "Xong. Mở web từ máy hoặc điện thoại trong cùng mạng nhà:"
  for ip in $ips; do echo "   http://$ip$suffix"; done
  echo "Đăng nhập bằng tài khoản và mật khẩu đang dùng trên web hiện tại."
}

main "$@"
exit
