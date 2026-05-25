$ErrorActionPreference = "Stop"

$appName = "Ubumwe Scanner Bridge"
$installRoot = Join-Path $env:LOCALAPPDATA "UbumweArchive\ScannerBridge"
$sourceNode = Join-Path $PSScriptRoot "node.exe"
$sourceApp = Join-Path $PSScriptRoot "app"
$sourceLauncher = Join-Path $PSScriptRoot "ubumwe-scanner-bridge.vbs"
$installedNode = Join-Path $installRoot "node.exe"
$installedApp = Join-Path $installRoot "app"
$installedLauncher = Join-Path $installRoot "ubumwe-scanner-bridge.vbs"
$iconPath = Join-Path $installRoot "ubumwe-scanner-bridge.ico"
$startMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Ubumwe Archive"
$startShortcut = Join-Path $startMenuDir "Start Scanner Bridge.lnk"
$healthShortcut = Join-Path $startMenuDir "Scanner Bridge Health.lnk"
$taskName = "Ubumwe Scanner Bridge"

function New-BridgeIcon {
  param([string]$Path)

  Add-Type -AssemblyName System.Drawing
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public class NativeIconMethods {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool DestroyIcon(IntPtr hIcon);
}
"@

  $bitmap = New-Object System.Drawing.Bitmap 32, 32
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $background = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 8, 81, 119))
  $accent = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 0, 154, 154))
  $whitePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 2.4
  $accentPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 122, 240, 220)), 2.2

  $graphics.FillRectangle($background, 3, 3, 26, 26)
  $graphics.FillRectangle($accent, 22, 3, 7, 7)
  $graphics.DrawLine($whitePen, 8, 17, 13, 17)
  $graphics.DrawLine($whitePen, 13, 17, 16, 10)
  $graphics.DrawLine($whitePen, 16, 10, 20, 23)
  $graphics.DrawLine($whitePen, 20, 23, 23, 17)
  $graphics.DrawLine($whitePen, 23, 17, 27, 17)
  $graphics.DrawEllipse($accentPen, 7, 7, 18, 18)

  $handle = $bitmap.GetHicon()
  $icon = [System.Drawing.Icon]::FromHandle($handle)
  $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Create)
  try {
    $icon.Save($stream)
  } finally {
    $stream.Dispose()
    $icon.Dispose()
    [NativeIconMethods]::DestroyIcon($handle) | Out-Null
    $graphics.Dispose()
    $background.Dispose()
    $accent.Dispose()
    $whitePen.Dispose()
    $accentPen.Dispose()
    $bitmap.Dispose()
  }
}

if (-not (Test-Path -LiteralPath $sourceNode)) {
  throw "Could not find packaged node.exe. Run 'pnpm run package:windows' before installing."
}
if (-not (Test-Path -LiteralPath $sourceApp)) {
  throw "Could not find packaged app folder. Run 'pnpm run package:windows' before installing."
}
if (-not (Test-Path -LiteralPath $sourceLauncher)) {
  throw "Could not find packaged bridge launcher. Run 'pnpm run package:windows' before installing."
}

New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
New-Item -ItemType Directory -Force -Path $startMenuDir | Out-Null
Copy-Item -LiteralPath $sourceNode -Destination $installedNode -Force
if (Test-Path -LiteralPath $installedApp) {
  Remove-Item -LiteralPath $installedApp -Recurse -Force
}
Copy-Item -LiteralPath $sourceApp -Destination $installedApp -Recurse -Force
Copy-Item -LiteralPath $sourceLauncher -Destination $installedLauncher -Force
New-BridgeIcon -Path $iconPath

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($startShortcut)
$shortcut.TargetPath = $installedLauncher
$shortcut.WorkingDirectory = $installRoot
$shortcut.IconLocation = $iconPath
$shortcut.Description = "Start the local Ubumwe scanner bridge"
$shortcut.Save()

$health = $shell.CreateShortcut($healthShortcut)
$health.TargetPath = "http://127.0.0.1:4157/health"
$health.IconLocation = $iconPath
$health.Description = "Open scanner bridge health check"
$health.Save()

$action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$installedLauncher`"" -WorkingDirectory $installRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Days 0)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName $taskName

Write-Host "$appName installed."
Write-Host "Health check: http://127.0.0.1:4157/health"
