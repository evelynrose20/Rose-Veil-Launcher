@echo off
setlocal
cd /d "%~dp0"
where npm >nul 2>&1 || (echo Install Node.js first. & exit /b 1)
if exist "node_modules\electron\dist\electron.exe" if exist "node_modules\electron\dist\v8_context_snapshot.bin" if exist "node_modules\electron-updater\package.json" if exist "node_modules\electron-builder\package.json" if exist "node_modules\.nocturne-lock" (
  fc /b package-lock.json node_modules\.nocturne-lock >nul 2>&1
  if not errorlevel 1 exit /b 0
)
echo Checking for running local Electron processes before installing dependencies...
powershell -NoProfile -Command "$p=Join-Path (Get-Location) 'node_modules\electron\dist\electron.exe'; if (Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Where-Object {$_.ExecutablePath -eq $p}) {exit 1}"
if errorlevel 1 (echo Close Nocturne and its local Electron processes, then retry. & exit /b 1)
call npm ci
if errorlevel 1 (echo Dependency installation failed. Close any running launcher or build process and retry. & exit /b 1)
copy /y package-lock.json node_modules\.nocturne-lock >nul
exit /b 0
