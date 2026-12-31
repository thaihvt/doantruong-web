#!/usr/bin/env bash
# Bật PostgreSQL trong Codespace (chỉ khi KHÔNG dùng CSDL trực tuyến qua secret DOANTRUONG_DATABASE_URL).
[ "${DOANTRUONG_USE_ONLINE_DB:-}" = 1 ] && [ -n "${DOANTRUONG_DATABASE_URL:-}" ] && exit 0
PG="$HOME/.doantruong-pg"
if [ -f "$PG/data/PG_VERSION" ]; then
  BIN="$(echo "$PG"/node_modules/@embedded-postgres/linux-*/native/bin)"
  "$BIN/pg_ctl" -D "$PG/data" status >/dev/null 2>&1 && exit 0
  # Không để PostgreSQL giữ màn hình của lệnh gọi nó, nếu không Codespaces sẽ chờ mãi
  exec "$BIN/pg_ctl" -D "$PG/data" -l "$PG/postgres.log" -o "-p 5432 -k /tmp" -w -t 60 start </dev/null >/dev/null 2>&1
fi
# Codespace cũ, cài PostgreSQL bằng apt
command -v pg_ctlcluster >/dev/null || exit 0
sudo -n pg_ctlcluster "$(ls /etc/postgresql | head -1)" main start </dev/null >/dev/null 2>&1 || true
