param(
  [Parameter(Mandatory = $true)]
  [string]$InstallerPath,
  [Parameter(Mandatory = $true)]
  [string]$PreviousInstallerPath
)

$ErrorActionPreference = "Stop"
$installer = (Resolve-Path $InstallerPath).Path
$previousInstaller = (Resolve-Path $PreviousInstallerPath).Path
$root = Join-Path $env:RUNNER_TEMP ("shekh-stock-installer-smoke-" + [guid]::NewGuid().ToString("N"))
$installDir = Join-Path $root "installed"
$originalAppData = $env:APPDATA
$isolatedAppData = Join-Path $root "appdata"
$userDataDirectory = Join-Path $isolatedAppData "Shekh Stock"
$userDataMarker = Join-Path $userDataDirectory "user-data-preservation.marker"

New-Item -ItemType Directory -Force -Path $root | Out-Null
$env:APPDATA = $isolatedAppData

function Assert-InstalledPayload {
  param([string]$Directory)
  $appExe = Join-Path $Directory "Shekh Stock.exe"
  $asar = Join-Path $Directory "resources\app.asar"
  $unpacked = Join-Path $Directory "resources\app.asar.unpacked"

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
}

try {
  # Install a lower-version build first, then upgrade it in place to the
  # current build. The marker represents existing app.getPath("userData").
  $previousInstall = Start-Process -FilePath $previousInstaller -ArgumentList @("/S", "/D=$installDir") -Wait -PassThru
  if ($previousInstall.ExitCode -ne 0) {
    throw "NSIS previous-version installation failed with exit code $($previousInstall.ExitCode)."
  }
  Assert-InstalledPayload -Directory $installDir

  New-Item -ItemType Directory -Force -Path $userDataDirectory | Out-Null
  Set-Content -LiteralPath $userDataMarker -Value "existing business data must survive upgrade and uninstall" -NoNewline

  $install = Start-Process -FilePath $installer -ArgumentList @("/S", "/D=$installDir") -Wait -PassThru
  if ($install.ExitCode -ne 0) {
    throw "NSIS upgrade installation failed with exit code $($install.ExitCode)."
  }
  Assert-InstalledPayload -Directory $installDir
  if (-not (Test-Path -LiteralPath $userDataMarker -PathType Leaf)) {
    throw "User data was removed during version upgrade; existing business data must be preserved."
  }

  # Re-run the new installer over the upgraded installation.
  $reinstall = Start-Process -FilePath $installer -ArgumentList @("/S", "/D=$installDir") -Wait -PassThru
  if ($reinstall.ExitCode -ne 0) {
    throw "NSIS repeat installation failed with exit code $($reinstall.ExitCode)."
  }
  Assert-InstalledPayload -Directory $installDir
  if (-not (Test-Path -LiteralPath $userDataMarker -PathType Leaf)) {
    throw "User data was removed during repeat installation."
  }

  $uninstaller = Join-Path $installDir "Uninstall Shekh Stock.exe"
  if (-not (Test-Path -LiteralPath $uninstaller -PathType Leaf)) {
    throw "NSIS uninstaller is missing."
  }

  $uninstall = Start-Process -FilePath $uninstaller -ArgumentList @("/S") -Wait -PassThru
  if ($uninstall.ExitCode -ne 0) {
    throw "NSIS silent uninstallation failed with exit code $($uninstall.ExitCode)."
  }
  if (Test-Path -LiteralPath (Join-Path $installDir "Shekh Stock.exe")) {
    throw "Application executable remains after uninstall."
  }
  if (-not (Test-Path -LiteralPath $userDataMarker -PathType Leaf)) {
    throw "User data was removed during uninstall; existing business data must be preserved."
  }

  Write-Host "WINDOWS INSTALLER SMOKE PASSED: lower-version install, in-place version upgrade, same-version reinstall, native-module checks, uninstall, and user-data preservation."
}
finally {
  $env:APPDATA = $originalAppData
  if (Test-Path -LiteralPath $root) {
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
  }
}
