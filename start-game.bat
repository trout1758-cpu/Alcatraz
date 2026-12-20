@echo off
rem Double-click to play Harris Party Pack on Windows.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-game.ps1"
pause
