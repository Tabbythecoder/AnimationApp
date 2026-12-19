# Only on a disposable CI desktop. Never run a silent uninstall on a developer machine.
$ErrorActionPreference = "Stop"
if ($env:GITHUB_ACTIONS -ne "true") { throw "Run on a hosted Windows runner" }
Set-Location "$PSScriptRoot\.."
$dir = Join-Path $env:TEMP ("AnimationApp test " + [guid]::NewGuid())
$exe = "dist\production\AnimationApp-Setup-x64.exe"
function Install-AnimationApp {
  $install = Start-Process $exe -ArgumentList "/S /D=$dir" -Wait -PassThru
  if ($install.ExitCode -or !(Test-Path "$dir\AnimationApp.exe")) { throw "Install failed" }
}
Install-AnimationApp
$sample = Join-Path $env:TEMP ("sample-" + [guid]::NewGuid() + ".json")
try {
  foreach ($folder in "DesktopDirectory","Programs") {
    $link = Join-Path ([Environment]::GetFolderPath($folder)) "AnimationApp.lnk"
    if (!(Test-Path $link)) { throw "Shortcut missing at $link" }
  }
  Set-Content -Path $sample -Value '{"name":"Keep this project"}'
  Install-AnimationApp
  node tests/installed.mjs "$dir\AnimationApp.exe"
  if ($LASTEXITCODE) { throw "Offline editor test failed" }
} finally {
  $uninstall = Start-Process "$dir\Uninstall AnimationApp.exe" -ArgumentList "/S" -Wait -PassThru
  if ($uninstall.ExitCode -or !(Test-Path $sample)) { throw "Uninstall failed" }
}
