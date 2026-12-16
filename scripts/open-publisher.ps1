$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dependencyRoot = $root
$runtime = Join-Path $dependencyRoot 'node_modules/electron/dist'
# The publisher must never run from node_modules: npm ci removes that directory.
$cacheRoot = Join-Path $env:LOCALAPPDATA 'NocturnePublishing/publisher-runtime'
New-Item -ItemType Directory -Path $cacheRoot -Force | Out-Null
$run = Join-Path $cacheRoot ([Guid]::NewGuid().ToString('N'))
function Test-Runtime($folder) {
 foreach ($file in @('electron.exe','v8_context_snapshot.bin','icudtl.dat','resources/default_app.asar','ffmpeg.dll','libEGL.dll','libGLESv2.dll','locales/en-US.pak')) {
  if (!(Test-Path -LiteralPath (Join-Path $folder $file) -PathType Leaf)) { return $false }
 }
 return $true
}
try {
 if (!(Test-Runtime $runtime)) {
  Write-Host 'Repairing incomplete Electron dependencies before opening the publisher.'
  & npm.cmd ci --prefix $dependencyRoot
  if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Close any development game or publisher windows using this checkout and retry.' }
 }
 if (!(Test-Runtime $runtime)) { throw 'Electron runtime is incomplete.' }
 New-Item -ItemType Directory -Path $run | Out-Null
 Write-Host 'Preparing isolated publisher runtime...'
 & robocopy.exe $runtime $run /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP
 if ($LASTEXITCODE -ge 8) { throw 'Could not copy the publisher runtime.' }
 if (!(Test-Runtime $run)) { throw 'Isolated publisher runtime is incomplete.' }
 $main = Join-Path $PSScriptRoot 'publisher-main.cjs'
 $process = Start-Process -FilePath (Join-Path $run 'electron.exe') -ArgumentList ('"' + $main + '"') -WorkingDirectory $root -Wait -PassThru
 if ($process.ExitCode -ne 0) { throw "Publisher exited with code $($process.ExitCode)." }
} finally {
 if (Test-Path -LiteralPath $run) { Remove-Item -LiteralPath $run -Recurse -Force -ErrorAction SilentlyContinue }
}
