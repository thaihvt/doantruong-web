#!/usr/bin/env bash
# Sao lưu CSDL và ảnh tải lên, giữ 14 bản gần nhất.
# Thêm vào crontab của root:  30 2 * * * /opt/doantruong/deploy/backup.sh
set -euo pipefail
DEST=/var/backups/doantruong
mkdir -p "$DEST"
STAMP=$(date +%F_%H%M)
sudo -u postgres pg_dump -Fc doantruong > "$DEST/db_$STAMP.dump"
tar -czf "$DEST/uploads_$STAMP.tar.gz" -C /var/lib/doantruong uploads
ls -1t "$DEST"/db_*.dump | tail -n +15 | xargs -r rm --
ls -1t "$DEST"/uploads_*.tar.gz | tail -n +15 | xargs -r rm --
echo "Đã sao lưu vào $DEST"
