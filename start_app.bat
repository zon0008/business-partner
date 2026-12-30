@echo off
chcp 65001 >nul
cd /d "%~dp0"
python run_app.py 8080
pause
