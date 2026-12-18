param(
  [string]$InstallerPath = (Join-Path $PSScriptRoot "..\release\Shekh Stock Setup 1.0.0.exe")
)

$ErrorActionPreference = "Stop"
$installer = (Resolve-Path $InstallerPath).Path
$root = Join-Path $env:RUNNER_TEMP ("shekh-stock-installer-smoke-" + [guid]::NewGuid().ToString("N"))
$installDir = Join-Path $root "installed"
$profileDir = Join-Path $root "profile"

New-Item -ItemType Directory -Force -Path $root, $profileDir | Out-Null

try {
  $install = Start-Process -FilePath $installer -ArgumentList @("/S", "/D=$installDir") -Wait -PassThru
  if ($install.ExitCode -ne 0) {
    throw "NSIS silent installation failed with exit code $($install.ExitCode)."
  }

  $appExe = Join-Path $installDir "Shekh Stock.exe"
  $asar = Join-Path $installDir "resources\app.asar"
  $unpacked = Join-Path $installDir "resources\app.asar.unpacked"

  if (-not (Test-Path -LiteralPath $appExe -PathType Leaf)) {
    throw "Installed application executable is missing."
  }
  if (-not (Test-Path -LiteralPath $asar -PathType Leaf)) {
    throw "Installed application archive is missing."
  }
  if (-not (Test-Path -LiteralPath $unpacked -PathType Container)) {
    throw "Installed unpacked native-module directory is missing."
  }

  $nativeModules = @(Get-ChildItem -LiteralPath $unpacked -Filter "*.node" -File -Recurse)
  if ($nativeModules.Count -lt 1) {
    throw "No unpacked native Node module was installed."
  }

  $uninstaller = Join-Path $installDir "Uninstall Shekh Stock.exe"
  if (-not (Test-Path -LiteralPath $uninstaller -PathType Leaf)) {
    throw "NSIS uninstaller is missing."
  }

  $uninstall = Start-Process -FilePath $uninstaller -ArgumentList @("/S") -Wait -PassThru
  if ($uninstall.ExitCode -ne 0) {
    throw "NSIS silent uninstallation failed with exit code $($uninstall.ExitCode)."
  }
  if (Test-Path -LiteralPath $appExe) {
    throw "Application executable remains after uninstall."
  }

  Write-Host "WINDOWS INSTALLER SMOKE PASSED: silent install, executable/archive/native modules, and silent uninstall."
}
finally {
  if (Test-Path -LiteralPath $root) {
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
  }
}
