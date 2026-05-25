# Ubumwe Scanner Bridge

Local helper service for scanner discovery and direct scan-to-upload.

The bridge runs on each scanning laptop or workstation. It listens only on the
local machine at `http://127.0.0.1:4157`, so the Ubumwe web app can talk to the
scanner attached to that same device.

Users who only upload files already saved on their computer do not need this
bridge.

## Run

```powershell
cd scanner-bridge
npm run start
```

The bridge listens on `http://127.0.0.1:4157`.

## Endpoints

- `GET /health` returns bridge status.
- `GET /scanners` returns scanner-like devices detected on the local machine.
- `POST /scan` captures one page from a Windows WIA scanner and returns a
  base64-encoded image payload for the web upload page to add to the batch.

## Package For Windows

Build the Windows package:

```powershell
cd scanner-bridge
pnpm run package:windows
```

This creates:

- `release\ubumwe-scanner-bridge-windows\`
- `release\ubumwe-scanner-bridge-windows.zip`
- `..\frontend\public\downloads\ubumwe-scanner-bridge-windows.zip`

Install it for the current Windows user from the package folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\release\ubumwe-scanner-bridge-windows\install.ps1
```

The installer copies the bridge runtime into the current user's local app data
folder, creates a generated Ubumwe icon, registers a logon startup task, starts
the bridge, and adds Start Menu shortcuts. Uninstall with:

```powershell
powershell -ExecutionPolicy Bypass -File .\release\ubumwe-scanner-bridge-windows\uninstall.ps1
```

## Notes

This first bridge phase is intentionally dependency-free. On Windows it uses
PowerShell device discovery to find scanner/imaging devices, and Windows WIA for
single-page scan capture. Multi-page scanning and PDF assembly can be added on
top of this bridge without changing the main document upload route.

macOS and Linux can use the same bridge/API shape later, but they need different
scanner adapters and packages:

- Windows: WIA/TWAIN
- macOS: Image Capture/ICA or SANE
- Linux: SANE/`scanimage`
