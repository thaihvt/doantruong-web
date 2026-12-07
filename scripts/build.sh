#!/usr/bin/env bash
# Build bản chạy production (thư mục .next/standalone chứa đủ mọi thứ để chạy bằng `node server.js`)
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci
npm run build
cp -r public .next/standalone/
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static
cp -r .next/static .next/standalone/.next/
echo "Build xong. Chạy: cd .next/standalone && node server.js"
