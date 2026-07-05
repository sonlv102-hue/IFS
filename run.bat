@echo off
cd /d "%~dp0"
echo Starting MiniERP server...
start "" http://localhost:3000
npm start
if errorlevel 1 (
    echo.
    echo Server exited with an error.
    pause
)
