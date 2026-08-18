# Chạy ứng dụng cục bộ và đưa lên mạng qua Cloudflare Tunnel (Windows PowerShell).
# Cách dùng:  .\scripts\start-online.ps1 [-Port 8080]
#
# Yêu cầu đã cài: node (nodejs.org) và cloudflared
#   winget install --id Cloudflare.cloudflared

param([int]$Port = 8080)

Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Chưa cài Node.js. Tải tại https://nodejs.org rồi chạy lại script này."
    exit 1
}
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Error "Chưa cài cloudflared. Chạy: winget install --id Cloudflare.cloudflared"
    exit 1
}

Write-Host "==> Khởi động máy chủ ứng dụng tại cổng $Port..."
$serverProcess = Start-Process node -ArgumentList "server.js $Port" -PassThru -NoNewWindow
Start-Sleep -Seconds 1

try {
    Write-Host "==> Đang mở Cloudflare Tunnel — sẽ hiện đường link https://*.trycloudflare.com bên dưới:"
    cloudflared tunnel --url "http://localhost:$Port"
}
finally {
    Write-Host "==> Đang dừng máy chủ..."
    Stop-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue
}
