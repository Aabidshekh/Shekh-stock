param(
  [Parameter(Mandatory = $true)]
  [string]$AppExecutable
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms

$exe = (Resolve-Path $AppExecutable).Path
$root = Join-Path $env:RUNNER_TEMP ("shekh-stock-first-run-" + [guid]::NewGuid().ToString("N"))
$appData = Join-Path $root "appdata"
$userData = Join-Path $appData "Shekh Stock"
$recoveryFile = Join-Path $root "owner-recovery-code.txt"
$originalAppData = $env:APPDATA
$process = $null

function Find-Window {
  param([string]$Title, [int]$TimeoutSeconds = 40)
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  $rootElement = [System.Windows.Automation.AutomationElement]::RootElement
  $condition = [System.Windows.Automation.Condition]::TrueCondition
  do {
    foreach ($window in $rootElement.FindAll([System.Windows.Automation.TreeScope]::Children, $condition)) {
      try {
        if ($window.Current.Name -eq $Title) { return $window }
      } catch {}
    }
    Start-Sleep -Milliseconds 300
  } while ((Get-Date) -lt $deadline)
  throw "Timed out waiting for Windows dialog: $Title"
}

function Get-Descendants {
  param($Window)
  return $Window.FindAll(
    [System.Windows.Automation.TreeScope]::Descendants,
    [System.Windows.Automation.Condition]::TrueCondition
  )
}

function Invoke-DialogButton {
  param($Window, [string]$Name)
  foreach ($element in (Get-Descendants $Window)) {
    try {
      if ($element.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button -and
          $element.Current.Name -eq $Name) {
        $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        return
      }
    } catch {}
  }
  throw "Could not find dialog button: $Name"
}

function Start-ShekhStock {
  $script:process = Start-Process -FilePath $exe -PassThru
  if (-not $script:process) { throw "Shekh Stock process did not start." }
}

function Stop-ShekhStock {
  if ($script:process -and -not $script:process.HasExited) {
    Stop-Process -Id $script:process.Id -Force -ErrorAction SilentlyContinue
    $script:process.WaitForExit()
  }
  $script:process = $null
}

try {
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  $env:APPDATA = $appData

  # Exercise the actual first-run role chooser and recovery-code confirmation.
  Start-ShekhStock
  $modeDialog = Find-Window "Set up Shekh Stock on this PC"
  Invoke-DialogButton $modeDialog "Main Host PC"

  $recoveryDialog = Find-Window "Save your Shekh Stock recovery code"
  $code = $null
  $visibleText = [System.Collections.Generic.List[string]]::new()
  # Some native Windows task-dialog controls are absent from the default
  # ControlView. Walk RawView as well so static text is not missed.
  $walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
  $pending = [System.Collections.Generic.Queue[object]]::new()
  $pending.Enqueue($recoveryDialog)
  $visited = 0
  while ($pending.Count -gt 0 -and $visited -lt 512) {
    $element = $pending.Dequeue()
    $visited++
    try {
      $name = [string]$element.Current.Name
      if ($name) { $visibleText.Add($name) }
    } catch {}
    try {
      $help = [string]$element.Current.HelpText
      if ($help) { $visibleText.Add($help) }
    } catch {}
    try {
      $value = [string]$element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value
      if ($value) { $visibleText.Add($value) }
    } catch {}
    try {
      $range = $element.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern).DocumentRange
      $text = [string]$range.GetText(-1)
      if ($text) { $visibleText.Add($text) }
    } catch {}
    try {
      $child = $walker.GetFirstChild($element)
      while ($child) {
        $pending.Enqueue($child)
        $child = $walker.GetNextSibling($child)
      }
    } catch {}
  }
  # Electron exposes the recovery code as the final token in the native dialog detail.
  # Match the final token so the literal escaped newline separators do not interfere.
  foreach ($candidate in $visibleText) {
    $candidate = $candidate.Trim()
    if ($candidate -match '([A-Za-z0-9_-]{43})$') {
      $code = $Matches[1]
      break
    }
  }
  if (-not $code) {
    $diagnostic = @(
      "Recovery dialog was found and its confirmation button was available, but UI Automation did not expose the recovery code text.",
      "Descendant controls: " + ((Get-Descendants $recoveryDialog | ForEach-Object {
        try { "$($_.Current.ControlType.ProgrammaticName):nameLength=$(([string]$_.Current.Name).Length)" } catch { "unavailable" }
      }) -join "; ")
    ) -join " "
    throw $diagnostic
  }
  Set-Content -LiteralPath $recoveryFile -Value $code -NoNewline
  $code = $null
  Invoke-DialogButton $recoveryDialog "I have saved the recovery code"

  $encryptedDb = Join-Path $userData "shekh-stock.encrypted.sqlite"
  $keyFile = Join-Path $userData "security\database-key.json"
  $recoveryRecord = Join-Path $userData "security\database-key-recovery.json"
  $confirmation = Join-Path $userData "security\recovery-code-confirmed.json"
  $deadline = (Get-Date).AddSeconds(45)
  while ((Get-Date) -lt $deadline -and
      (-not (Test-Path $encryptedDb) -or -not (Test-Path $keyFile) -or
       -not (Test-Path $recoveryRecord) -or -not (Test-Path $confirmation))) {
    if ($process.HasExited) { throw "App exited during first-run database setup." }
    Start-Sleep -Milliseconds 300
  }
  foreach ($path in @($encryptedDb,$keyFile,$recoveryRecord,$confirmation)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "First-run setup did not create required security file: $path" }
  }
  $header = [System.IO.File]::ReadAllBytes($encryptedDb)
  $plainHeader = [System.Text.Encoding]::ASCII.GetString($header,0,[Math]::Min(16,$header.Length))
  if ($plainHeader -eq "SQLite format 3") { throw "First-run database was unexpectedly created as plaintext SQLite." }
  Stop-ShekhStock

  # Simulate loss of the Windows-protected key while retaining the encrypted
  # database and separately saved owner recovery code.
  Remove-Item -LiteralPath $keyFile -Force
  Start-ShekhStock
  $picker = Find-Window "Choose the separate Shekh Stock recovery-code file"
  $edit = $null
  foreach ($element in (Get-Descendants $picker)) {
    try {
      if ($element.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit) {
        $edit = $element
        break
      }
    } catch {}
  }
  if (-not $edit) { throw "Recovery file picker filename field was not found." }
  $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($recoveryFile)
  Invoke-DialogButton $picker "Open"

  $deadline = (Get-Date).AddSeconds(45)
  while ((Get-Date) -lt $deadline -and -not (Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    if ($process.HasExited) { throw "App exited during recovery-code restore." }
    Start-Sleep -Milliseconds 300
  }
  if (-not (Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    throw "Windows-protected database key was not recreated from the owner recovery code."
  }
  if ($process.HasExited) { throw "Shekh Stock did not remain open after first-run and recovery." }

  Write-Host "WINDOWS FIRST-RUN AND RECOVERY SMOKE PASSED: native role chooser, owner recovery-code confirmation, encrypted database creation, simulated DPAPI-key loss, recovery-file picker, and key re-protection."
}
finally {
  Stop-ShekhStock
  $env:APPDATA = $originalAppData
  if (Test-Path -LiteralPath $root) {
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
  }
}
) {
      $code = $Matches[1]
      break
    }
  }
  if (-not $code) {
    $diagnostic = @(
      "Recovery dialog was found and its confirmation button was available, but UI Automation did not expose the recovery code text.",
      "Descendant controls: " + ((Get-Descendants $recoveryDialog | ForEach-Object {
        try { "$($_.Current.ControlType.ProgrammaticName):nameLength=$(([string]$_.Current.Name).Length)" } catch { "unavailable" }
      }) -join "; ")
    ) -join " "
    throw $diagnostic
  }
  Set-Content -LiteralPath $recoveryFile -Value $code -NoNewline
  $code = $null
  Invoke-DialogButton $recoveryDialog "I have saved the recovery code"

  $encryptedDb = Join-Path $userData "shekh-stock.encrypted.sqlite"
  $keyFile = Join-Path $userData "security\database-key.json"
  $recoveryRecord = Join-Path $userData "security\database-key-recovery.json"
  $confirmation = Join-Path $userData "security\recovery-code-confirmed.json"
  $deadline = (Get-Date).AddSeconds(45)
  while ((Get-Date) -lt $deadline -and
      (-not (Test-Path $encryptedDb) -or -not (Test-Path $keyFile) -or
       -not (Test-Path $recoveryRecord) -or -not (Test-Path $confirmation))) {
    if ($process.HasExited) { throw "App exited during first-run database setup." }
    Start-Sleep -Milliseconds 300
  }
  foreach ($path in @($encryptedDb,$keyFile,$recoveryRecord,$confirmation)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "First-run setup did not create required security file: $path" }
  }
  $header = [System.IO.File]::ReadAllBytes($encryptedDb)
  $plainHeader = [System.Text.Encoding]::ASCII.GetString($header,0,[Math]::Min(16,$header.Length))
  if ($plainHeader -eq "SQLite format 3") { throw "First-run database was unexpectedly created as plaintext SQLite." }
  Stop-ShekhStock

  # Simulate loss of the Windows-protected key while retaining the encrypted
  # database and separately saved owner recovery code.
  Remove-Item -LiteralPath $keyFile -Force
  Start-ShekhStock
  $picker = Find-Window "Choose the separate Shekh Stock recovery-code file"
  $edit = $null
  foreach ($element in (Get-Descendants $picker)) {
    try {
      if ($element.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit) {
        $edit = $element
        break
      }
    } catch {}
  }
  if (-not $edit) { throw "Recovery file picker filename field was not found." }
  $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($recoveryFile)
  Invoke-DialogButton $picker "Open"

  $deadline = (Get-Date).AddSeconds(45)
  while ((Get-Date) -lt $deadline -and -not (Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    if ($process.HasExited) { throw "App exited during recovery-code restore." }
    Start-Sleep -Milliseconds 300
  }
  if (-not (Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    throw "Windows-protected database key was not recreated from the owner recovery code."
  }
  if ($process.HasExited) { throw "Shekh Stock did not remain open after first-run and recovery." }

  Write-Host "WINDOWS FIRST-RUN AND RECOVERY SMOKE PASSED: native role chooser, owner recovery-code confirmation, encrypted database creation, simulated DPAPI-key loss, recovery-file picker, and key re-protection."
}
finally {
  Stop-ShekhStock
  $env:APPDATA = $originalAppData
  if (Test-Path -LiteralPath $root) {
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
  }
}
