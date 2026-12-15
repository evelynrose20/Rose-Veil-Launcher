@echo off
cd /d "%~dp0"
where npm >nul 2>&1 || (echo Install Node.js first. & pause & exit /b 1)
call "%~dp0prepare-nocturne.bat" || (pause & exit /b 1)
call npm start
pause
