@echo off
setlocal
cd /d "%~dp0"
set "REPO=evelynrose20/Rose-Veil-Launcher"
where gh >nul 2>&1
if errorlevel 1 (
 echo GitHub CLI is required for publishing updates.
 echo Install it with: winget install --id GitHub.cli
 echo Then reopen this batch file.
 pause
 exit /b 1
)
gh auth status --hostname github.com >nul 2>&1
if errorlevel 1 (
 gh auth login --hostname github.com --web
 if errorlevel 1 goto failed
)
echo This publishes the current GitHub MAIN version to all installed Nocturne clients.
echo It does NOT install or replace your local installed launcher.
gh api repos/%REPO%/contents/package.json?ref=main --jq .content >nul
if errorlevel 1 goto failed
choice /C YN /N /M "Publish the current main version? [Y/N] "
if errorlevel 2 exit /b 0
gh workflow run publish-nocturne.yml --repo "%REPO%" --ref main -f publish=true
if errorlevel 1 goto failed
echo.
echo Workflow requested. Check its actual result on the Actions page.
echo When publication succeeds, open your INSTALLED Nocturne.
echo Settings - Check launcher updates - Download launcher update - Restart to update.
start "" "https://github.com/%REPO%/actions/workflows/publish-nocturne.yml"
pause
exit /b 0
:failed
echo Could not request publication. Check the error above and your GitHub permissions.
pause
exit /b 1
