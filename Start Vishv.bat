@echo off
title Vishv Server
echo.
echo ========================================
echo    Starting Vishv Server...
echo    Open: http://localhost:5000
echo    Press Ctrl+C to stop
echo ========================================
echo.
cd /d "%~dp0"
node server.js
pause
