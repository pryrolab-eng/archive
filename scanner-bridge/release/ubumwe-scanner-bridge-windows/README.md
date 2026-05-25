# Ubumwe Scanner Bridge For Windows

Run `install.ps1` to install the local scanner bridge for the current Windows user.

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

The bridge runs locally at `http://127.0.0.1:4157` and starts automatically when
the user logs in. Run `uninstall.ps1` to remove it.
