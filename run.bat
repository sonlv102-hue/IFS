@echo off
cd /d "%~dp0"
node server.js
if errorlevel 1 (
    echo.
    echo Server exited with an error.
    pause
)
