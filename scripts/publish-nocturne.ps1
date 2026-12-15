$ErrorActionPreference = 'Stop'
function Invoke-Checked { param([string]$Program,[string[]]$Arguments) & $Program @Arguments; if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE). See output above." } }
function Require-Tool($Name) { if (!(Get-Command $Name -ErrorAction SilentlyContinue)) { throw "Missing $Name. Install it and reopen this window." } }
. (Join-Path $PSScriptRoot "github-release-api.ps1")
Set-Location (Split-Path -Parent $PSScriptRoot)
Require-Tool git; Require-Tool node; Require-Tool npm.cmd
if ((git branch --show-current) -ne 'main') { throw 'Switch to main before publishing.' }
Invoke-Checked git @('pull','--ff-only','origin','main')
$version = & node -p "require('./package.json').version"
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid launcher version.' }
$repo = 'evelynrose20/Rose-Veil-Launcher'; $tag = "v$version"
Write-Host "Nocturne $version"
$publish = if($env:PUBLISHER_UI -eq '1'){$env:PUBLISHER_PUBLIC -eq 'yes'}else{(Read-Host 'Publish publicly after local verification? [y/N]') -match '^[yY]$'}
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
$release=New-DraftRelease $tag "Nocturne $version" 'Nocturne Windows launcher update.'
$list=Join-Path $env:TEMP ([Guid]::NewGuid().ToString()+'.json')
try {
 @($installer,"$installer.blockmap",'dist/latest.yml') | ConvertTo-Json | Set-Content -LiteralPath $list -Encoding UTF8
 $env:NOCTURNE_UPLOAD_TOKEN=$script:ReleaseHeaders.Authorization.Substring(7)
 Invoke-Checked node @('scripts/upload-assets.cjs',[string]$release.id,$list)
} finally { Remove-Item Env:NOCTURNE_UPLOAD_TOKEN -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $list -ErrorAction SilentlyContinue }
Publish-Release $release $true | Out-Null
Write-Host "Nocturne $version published. No CLI or GitHub Actions required."
