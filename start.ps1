# CareSync Hospital Appointment System - Start Script
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectRoot

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  CareSync Hospital Appointment System" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Node.js is not installed. Get it from https://nodejs.org/" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

if (-not (Test-Path "$ProjectRoot\backend\node_modules")) {
    Write-Host "Installing backend dependencies..."
    Push-Location "$ProjectRoot\backend"
    npm install
    if ($LASTEXITCODE -ne 0) { Pop-Location; exit 1 }
    Pop-Location
}

if (-not (Test-Path "$ProjectRoot\frontend\node_modules")) {
    Write-Host "Installing frontend dependencies..."
    Push-Location "$ProjectRoot\frontend"
    npm install
    if ($LASTEXITCODE -ne 0) { Pop-Location; exit 1 }
    Pop-Location
}

function Wait-ForUrl($Url, $Name, $MaxAttempts = 30) {
    for ($i = 1; $i -le $MaxAttempts; $i++) {
        try {
            Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2 | Out-Null
            return $true
        } catch {
            Start-Sleep -Seconds 2
        }
    }
    Write-Host "Warning: $Name did not respond in time." -ForegroundColor Yellow
    return $false
}

try {
    Invoke-WebRequest -Uri "http://localhost:3001/api/health" -UseBasicParsing -TimeoutSec 2 | Out-Null
    Write-Host "Backend already running on port 3001."
} catch {
    Write-Host "Starting backend..."
    Start-Process cmd -ArgumentList '/k', "`"$ProjectRoot\scripts\start-backend.bat`"" -WindowStyle Normal
    Wait-ForUrl "http://localhost:3001/api/health" "Backend" | Out-Null
}

try {
    Invoke-WebRequest -Uri "http://localhost:5201" -UseBasicParsing -TimeoutSec 2 | Out-Null
    Write-Host "Frontend already running on port 5201."
} catch {
    Write-Host "Starting frontend..."
    Start-Process cmd -ArgumentList '/k', "`"$ProjectRoot\scripts\start-frontend.bat`"" -WindowStyle Normal
    Wait-ForUrl "http://localhost:5201" "Frontend" | Out-Null
}

Start-Process "http://localhost:5201"

Write-Host ""
Write-Host "App is ready!" -ForegroundColor Green
Write-Host "  Website: http://localhost:5201"
Write-Host "  API:     http://localhost:3001"
Write-Host ""
Write-Host "Keep the Backend and Frontend windows open."
Read-Host "Press Enter to close this launcher"
