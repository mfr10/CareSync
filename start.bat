@echo off
setlocal EnableExtensions
title CareSync Launcher

set "ROOT=%~dp0"
cd /d "%ROOT%"

echo ============================================
echo   CareSync Hospital Appointment System
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js is not installed.
  echo Download from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "%ROOT%backend\node_modules" (
  echo Installing backend dependencies...
  pushd "%ROOT%backend"
  call npm install
  if errorlevel 1 goto failed
  popd
  echo.
)

if not exist "%ROOT%frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd "%ROOT%frontend"
  call npm install
  if errorlevel 1 goto failed
  popd
  echo.
)

call "%ROOT%scripts\wait-for-url.bat" "http://localhost:3001/api/health" "Backend" >nul 2>nul
if errorlevel 1 (
  echo Starting backend on http://localhost:3001 ...
  start "CareSync Backend" cmd /k ""%ROOT%scripts\start-backend.bat""
  call "%ROOT%scripts\wait-for-url.bat" "http://localhost:3001/api/health" "Backend"
) else (
  echo Backend already running on port 3001.
)

call "%ROOT%scripts\wait-for-url.bat" "http://localhost:5201" "Frontend" >nul 2>nul
if errorlevel 1 (
  echo Starting frontend on http://localhost:5201 ...
  start "CareSync Frontend" cmd /k ""%ROOT%scripts\start-frontend.bat""
  call "%ROOT%scripts\wait-for-url.bat" "http://localhost:5201" "Frontend"
) else (
  echo Frontend already running on port 5201.
)

echo.
echo Opening browser...
start "" "http://localhost:5201"

echo.
echo ============================================
echo   App is ready!
echo   Website:  http://localhost:5201
echo   API:      http://localhost:3001
echo.
echo   Keep the Backend and Frontend windows open.
echo   To stop the app, close those two windows.
echo ============================================
echo.
pause
exit /b 0

:failed
echo.
echo Setup failed. Check the messages above and try again.
pause
exit /b 1
