@echo off
setlocal
set "URL=%~1"
set "NAME=%~2"
set "TRIES=0"

:retry
set /a TRIES+=1
if %TRIES% GTR 30 (
  echo [WARN] %NAME% did not respond in time.
  exit /b 1
)

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%URL%' -UseBasicParsing -TimeoutSec 2; exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  timeout /t 2 /nobreak >nul
  goto retry
)
exit /b 0
