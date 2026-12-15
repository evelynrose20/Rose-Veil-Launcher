@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\publish-nocturne.ps1"
if errorlevel 1 echo Local build or publication failed. Review the error above.
pause
