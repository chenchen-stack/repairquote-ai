# Start RepairQuote dev stack (API + Expo mobile)
# Usage: .\scripts\start-dev.ps1

$Root = Split-Path -Parent $PSScriptRoot
$ApiDir = Join-Path $Root "apps\api"
$MobileDir = Join-Path $Root "apps\mobile"

Write-Host "Starting API on http://localhost:4000 ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$ApiDir'; npm run dev"

Start-Sleep -Seconds 2

Write-Host "Starting Expo mobile (web: http://localhost:8081) ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$MobileDir'; npm run start"

Write-Host ""
Write-Host "Two terminals opened:"
Write-Host "  1. API      -> http://localhost:4000/health"
Write-Host "  2. Mobile   -> press 'w' for web, or scan QR for phone"
Write-Host ""
Write-Host "Login: demo@repairquote.app / Demo1234!"
Write-Host "First time? Run in apps/api: npm run seed"
