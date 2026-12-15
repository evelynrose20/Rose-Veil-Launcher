$ErrorActionPreference = 'Stop'
function Invoke-Checked { param([string]$Program,[string[]]$Arguments) & $Program @Arguments; if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE). See output above." } }
function Require-Tool($Name) { if (!(Get-Command $Name -ErrorAction SilentlyContinue)) { throw "Missing $Name. Install it and reopen this window." } }
function Confirm-ReleaseAccess { Require-Tool gh; & gh auth status --hostname github.com; if ($LASTEXITCODE -ne 0) { Invoke-Checked gh @('auth','login','--hostname','github.com','--web','--git-protocol','https') }; Invoke-Checked gh @('api','repos/evelynrose20/Rose-Veil-Launcher','--jq','.permissions.push'); $canPush = & gh api repos/evelynrose20/Rose-Veil-Launcher --jq '.permissions.push'; if ($LASTEXITCODE -ne 0 -or "$canPush" -ne 'true') { throw 'GitHub account does not have write access to Rose-Veil-Launcher.' } }
function Assert-NewTag($Tag) { $tags = & gh api "repos/evelynrose20/Rose-Veil-Launcher/git/ref/tags/$Tag" 2>&1; if ($LASTEXITCODE -eq 0) { throw "Tag $Tag already exists. Use a new version." }; if (($tags | Out-String) -notmatch '404') { throw "Cannot verify release tag: $tags" } }
Set-Location (Split-Path -Parent $PSScriptRoot)
Require-Tool git; Require-Tool node; Require-Tool npm.cmd
if ((git branch --show-current) -ne 'main') { throw 'Switch to main before publishing.' }
Invoke-Checked git @('pull','--ff-only','origin','main')
$version = & node -p "require('./package.json').version"
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid launcher version.' }
$repo = 'evelynrose20/Rose-Veil-Launcher'; $tag = "v$version"
Write-Host "Nocturne $version"
$publish = (Read-Host 'Publish publicly after local verification? [y/N]') -match '^[yY]$'
if ($publish) { Confirm-ReleaseAccess; Assert-NewTag $tag }
Invoke-Checked npm.cmd @('ci')
foreach ($file in @('main.js','renderer.js','preload.js')) { Invoke-Checked node @('--check',$file) }
Invoke-Checked npm.cmd @('test')
Invoke-Checked npm.cmd @('run','dist','--','--win','--publish','never')
Invoke-Checked node @('scripts/verify-updater-release.cjs','dist')
$installer = "dist/Nocturne-Setup-$version.exe"
Write-Host "Local installer ready: $installer"
if (!$publish) { exit 0 }
Assert-NewTag $tag
Invoke-Checked gh @('release','create',$tag,'--repo',$repo,'--draft','--title',"Nocturne $version",'--notes','Nocturne Windows launcher update.',$installer,"$installer.blockmap",'dist/latest.yml')
Invoke-Checked gh @('release','edit',$tag,'--repo',$repo,'--draft=false','--latest=true')
Write-Host "Nocturne $version published. No GitHub Actions required."
