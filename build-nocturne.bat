@echo off
cd /d "%~dp0"
call "%~dp0prepare-nocturne.bat" || (pause & exit /b 1)
call npm test || (pause & exit /b 1)
call npm run dist -- --win --publish never || (pause & exit /b 1)
start "" "%~dp0dist"
pause
