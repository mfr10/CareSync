@echo off
cd /d "%~dp0..\backend"
echo CareSync Backend - http://localhost:3001
echo Keep this window open while using the app.
echo.
npm start
if errorlevel 1 pause
