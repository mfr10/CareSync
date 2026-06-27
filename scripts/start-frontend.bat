@echo off
cd /d "%~dp0..\frontend"
echo CareSync Frontend - http://localhost:5201
echo Keep this window open while using the app.
echo.
npm run dev
if errorlevel 1 pause
