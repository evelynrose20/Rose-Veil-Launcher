@echo off
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  call npm ci 
  if errorlevel 1 exit /b 1
)
"node_modules\electron\dist\electron.exe" "scripts\publisher-main.cjs"
if errorlevel 1 pause
