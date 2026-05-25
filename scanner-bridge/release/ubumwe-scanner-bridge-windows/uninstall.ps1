$ErrorActionPreference = "Stop"

$installRoot = Join-Path $env:LOCALAPPDATA "UbumweArchive\ScannerBridge"
$startMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Ubumwe Archive"
$taskName = "Ubumwe Scanner Bridge"

if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
  Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -like "*UbumweArchive*ScannerBridge*server.js*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

if (Test-Path -LiteralPath $installRoot) {
  Remove-Item -LiteralPath $installRoot -Recurse -Force
}

if (Test-Path -LiteralPath $startMenuDir) {
  Get-ChildItem -LiteralPath $startMenuDir -Filter "*Scanner Bridge*.lnk" -ErrorAction SilentlyContinue |
    Remove-Item -Force
  if (-not (Get-ChildItem -LiteralPath $startMenuDir -ErrorAction SilentlyContinue)) {
    Remove-Item -LiteralPath $startMenuDir -Force
  }
}

Write-Host "Ubumwe Scanner Bridge uninstalled."
