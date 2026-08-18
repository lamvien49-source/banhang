#!/usr/bin/env bash
# Chạy ứng dụng cục bộ và đưa lên mạng qua Cloudflare Tunnel (macOS / Linux).
# Cách dùng: ./scripts/start-online.sh [cổng]   (mặc định cổng 8080)
#
# Yêu cầu đã cài: node (nodejs.org) và cloudflared
#   macOS:  brew install cloudflare/cloudflare/cloudflared
#   Linux:  xem hướng dẫn cài đặt tại https://pkg.cloudflare.com/

set -e
PORT="${1:-8080}"
cd "$(dirname "$0")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "Chưa cài Node.js. Tải tại https://nodejs.org rồi chạy lại script này." >&2
  exit 1
fi
if ! command -v cloudflared >/dev/null 2>&1; then
  echo "Chưa cài cloudflared. Xem hướng dẫn cài đặt trong README.md rồi chạy lại script này." >&2
  exit 1
fi

echo "==> Khởi động máy chủ ứng dụng tại cổng $PORT..."
node server.js "$PORT" &
SERVER_PID=$!
trap 'echo "==> Đang dừng máy chủ..."; kill "$SERVER_PID" 2>/dev/null' EXIT
sleep 1

echo "==> Đang mở Cloudflare Tunnel — sẽ hiện đường link https://*.trycloudflare.com bên dưới:"
cloudflared tunnel --url "http://localhost:$PORT"
