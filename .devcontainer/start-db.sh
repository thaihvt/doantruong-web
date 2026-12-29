#!/usr/bin/env bash
# Bật PostgreSQL trong Codespace (chỉ khi KHÔNG dùng CSDL trực tuyến qua secret DOANTRUONG_DATABASE_URL).
[ "${DOANTRUONG_USE_ONLINE_DB:-}" = 1 ] && [ -n "${DOANTRUONG_DATABASE_URL:-}" ] && exit 0
command -v pg_ctlcluster >/dev/null || exit 0
sudo pg_ctlcluster "$(ls /etc/postgresql | head -1)" main start 2>/dev/null || true
