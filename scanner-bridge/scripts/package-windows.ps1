$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$releaseRoot = Join-Path $root "release"
$packageDir = Join-Path $releaseRoot "ubumwe-scanner-bridge-windows"
$appDir = Join-Path $packageDir "app"
$zipPath = Join-Path $releaseRoot "ubumwe-scanner-bridge-windows.zip"
$frontendDownloadDir = Join-Path (Split-Path -Parent $root) "frontend\public\downloads"
$frontendZipPath = Join-Path $frontendDownloadDir "ubumwe-scanner-bridge-windows.zip"
$nodeCommand = Get-Command node -ErrorAction Stop

if (Test-Path -LiteralPath $packageDir) {
  Remove-Item -LiteralPath $packageDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $appDir | Out-Null

Copy-Item -LiteralPath $nodeCommand.Source -Destination (Join-Path $packageDir "node.exe") -Force
Copy-Item -LiteralPath (Join-Path $root "src\server.js") -Destination (Join-Path $appDir "server.js") -Force
Copy-Item -LiteralPath (Join-Path $root "installer\install.ps1") -Destination (Join-Path $packageDir "install.ps1") -Force
Copy-Item -LiteralPath (Join-Path $root "installer\uninstall.ps1") -Destination (Join-Path $packageDir "uninstall.ps1") -Force

$launcher = @'
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
base = fs.GetParentFolderName(WScript.ScriptFullName)
command = """" & base & "\node.exe"" """ & base & "\app\server.js"""
shell.Run command, 0, False
'@
Set-Content -LiteralPath (Join-Path $packageDir "ubumwe-scanner-bridge.vbs") -Value $launcher -Encoding ASCII

$readme = @'
# Ubumwe Scanner Bridge For Windows

Run `install.ps1` to install the local scanner bridge for the current Windows user.

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

The bridge runs locally at `http://127.0.0.1:4157` and starts automatically when
the user logs in. Run `uninstall.ps1` to remove it.
'@
Set-Content -LiteralPath (Join-Path $packageDir "README.md") -Value $readme -Encoding ASCII

if (Test-Path -LiteralPath $zipPath) {
  Remove-Item -LiteralPath $zipPath -Force
}
Compress-Archive -Path (Join-Path $packageDir "*") -DestinationPath $zipPath -Force
if (Test-Path -LiteralPath (Split-Path -Parent $frontendDownloadDir)) {
  New-Item -ItemType Directory -Force -Path $frontendDownloadDir | Out-Null
  Copy-Item -LiteralPath $zipPath -Destination $frontendZipPath -Force
}

Write-Host "Created package folder: $packageDir"
Write-Host "Created package zip: $zipPath"
if (Test-Path -LiteralPath $frontendZipPath) {
  Write-Host "Copied web download: $frontendZipPath"
}
