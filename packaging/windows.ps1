param([switch]$SmokeTest)
$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot\.."
$env:APP_VERSION = (Get-Content package.json -Raw | ConvertFrom-Json).version
$compiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
if (!(Test-Path $compiler)) { $compiler = (Get-Command ISCC.exe).Source }
node packaging/stage.mjs build/desktop
if ($LASTEXITCODE) { throw "Staging failed" }
ffmpeg -v error -y -i motion-manga.png -vf scale=256:256 -frames:v 1 -c:v png build/app.ico
if ($LASTEXITCODE) { throw "Icon conversion failed" }
& $compiler /Qp packaging/windows.iss
if ($LASTEXITCODE) { throw "Installer build failed" }

if (!$SmokeTest) { return }
if ($env:GITHUB_ACTIONS -ne "true") { throw "Use a disposable hosted runner" }
# Exercise the actual installer and the CLI from a path containing spaces.
$dir = Join-Path $env:TEMP ("AnimationApp test " + [guid]::NewGuid())
$exe = "dist\AnimationApp-$env:APP_VERSION-windows-x64.exe"
$flags = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
$install = Start-Process $exe -ArgumentList "$flags /DIR=`"$dir`"" -Wait -PassThru
if ($install.ExitCode) { throw "Install failed" }
try {
  if (!(Test-Path "$dir\packaging\AnimationApp.cmd")) { throw "Launcher missing" }
  node "$dir\manga" help
  if ($LASTEXITCODE) { throw "CLI failed" }
} finally {
  $uninstall = Start-Process "$dir\unins000.exe" -ArgumentList $flags -Wait -PassThru
  if ($uninstall.ExitCode) { throw "Uninstall failed" }
}
