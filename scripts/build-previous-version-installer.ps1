param(
  [Parameter(Mandatory = $true)]
  [string]$OutputInstallerPath
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path ".").Path
$worktree = Join-Path $env:RUNNER_TEMP ("shekh-stock-previous-installer-" + [guid]::NewGuid().ToString("N"))
$output = [System.IO.Path]::GetFullPath($OutputInstallerPath)

try {
  # Use the earlier CI-verified desktop build, not the current source with only its version label changed.
  $previousSourceCommit = "3d9785e1445b4dd51442a94614f0b3fc860644de"
  git -C $repoRoot worktree add --detach $worktree $previousSourceCommit
  if ($LASTEXITCODE -ne 0) { throw "Could not create isolated previous-version build worktree." }

  Push-Location $worktree
  try {
    node -e "const fs=require('node:fs');const p=JSON.parse(fs.readFileSync('package.json','utf8'));p.version='0.9.0';fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n')"
    if ($LASTEXITCODE -ne 0) { throw "Could not set the previous installer version." }

    npm install --ignore-scripts
    if ($LASTEXITCODE -ne 0) { throw "Previous-version dependency installation failed." }

    npm run dist:win
    if ($LASTEXITCODE -ne 0) { throw "Previous-version Windows installer build failed." }

    $previous = Get-ChildItem -LiteralPath (Join-Path $worktree "release") -Filter "*.exe" -File | Select-Object -First 1
    if (-not $previous) { throw "Previous-version installer was not produced." }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $output) | Out-Null
    Copy-Item -LiteralPath $previous.FullName -Destination $output -Force
  }
  finally {
    Pop-Location
  }

  Write-Host "EARLIER SOURCE VERSION INSTALLER READY: $output"
}
finally {
  if (Test-Path -LiteralPath $worktree) {
    git -C $repoRoot worktree remove --force $worktree
  }
}
