import { execFile } from "node:child_process";
import http from "node:http";
import os from "node:os";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const HOST = process.env.SCANNER_BRIDGE_HOST || "127.0.0.1";
const PORT = Number(process.env.SCANNER_BRIDGE_PORT || "4157");
const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_ORIGINS = new Set(
  (process.env.SCANNER_BRIDGE_ORIGINS ||
    "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const IMAGE_FORMATS = {
  jpeg: {
    extension: "jpg",
    mimeType: "image/jpeg",
    wiaFormatId: "{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}",
  },
  png: {
    extension: "png",
    mimeType: "image/png",
    wiaFormatId: "{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}",
  },
  tiff: {
    extension: "tif",
    mimeType: "image/tiff",
    wiaFormatId: "{B96B3CB1-0728-11D3-9D7B-0000F81EF32E}",
  },
};

function sendJson(req, res, status, payload) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.setHeader("Access-Control-Max-Age", "600");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.writeHead(status);
  res.end(JSON.stringify(payload));
}

function normalizeScanner(row, index) {
  const name = String(row.FriendlyName || row.Name || row.Caption || "").trim();
  const id = String(row.InstanceId || row.DeviceID || name || `scanner-${index + 1}`);
  return {
    id,
    name: name || `Scanner ${index + 1}`,
    manufacturer: String(row.Manufacturer || "").trim() || null,
    status: String(row.Status || row.Problem || "").trim() || "Unknown",
    source: String(row.Source || "").trim() || "windows-pnp",
  };
}

function escapePowerShellString(value) {
  return String(value ?? "").replace(/'/g, "''");
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Request body must be valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

async function listWindowsScanners() {
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue';",
    "$devices = @();",
    "try {",
    "  $manager = New-Object -ComObject WIA.DeviceManager;",
    "  $devices += @($manager.DeviceInfos | Where-Object { $_.Type -eq 1 } | ForEach-Object {",
    "    [pscustomobject]@{",
    "      FriendlyName = [string]$_.Properties('Name').Value;",
    "      InstanceId = [string]$_.DeviceID;",
    "      Manufacturer = [string]$_.Properties('Manufacturer').Value;",
    "      Status = 'Available';",
    "      Source = 'windows-wia';",
    "    }",
    "  });",
    "} catch {}",
    "$devices += Get-PnpDevice -Class Image | Select-Object FriendlyName,InstanceId,Manufacturer,Status;",
    "$devices += Get-PnpDevice | Where-Object {",
    "  $_.FriendlyName -match 'scanner|scan|mfp|imaging' -or $_.Name -match 'scanner|scan|mfp|imaging'",
    "} | Select-Object FriendlyName,InstanceId,Manufacturer,Status;",
    "$devices | Where-Object { $_.FriendlyName -or $_.Name } | Sort-Object InstanceId -Unique | ConvertTo-Json -Depth 3",
  ].join(" ");

  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
    { timeout: 5000, windowsHide: true },
  );

  const trimmed = stdout.trim();
  if (!trimmed) return [];

  const parsed = JSON.parse(trimmed);
  const rows = Array.isArray(parsed) ? parsed : [parsed];
  return rows.map(normalizeScanner);
}

async function listScanners() {
  if (process.platform === "win32") {
    return listWindowsScanners();
  }
  return [];
}

async function scanWindowsPage(options = {}) {
  const requestedFormat = String(options.format || "jpeg").toLowerCase();
  const format = IMAGE_FORMATS[requestedFormat] || IMAGE_FORMATS.jpeg;
  const scannerId = escapePowerShellString(options.scannerId || "");
  const dpi = Number.isFinite(Number(options.dpi)) ? Math.max(75, Math.min(600, Number(options.dpi))) : 300;

  const script = [
    "$ErrorActionPreference = 'Stop';",
    `$scannerId = '${scannerId}';`,
    `$formatId = '${format.wiaFormatId}';`,
    `$extension = '${format.extension}';`,
    `$dpi = ${dpi};`,
    "$manager = New-Object -ComObject WIA.DeviceManager;",
    "$infos = @($manager.DeviceInfos | Where-Object { $_.Type -eq 1 });",
    "if ($infos.Count -eq 0) { throw 'No scanner devices were found by Windows WIA.' }",
    "if ($scannerId) {",
    "  $info = $infos | Where-Object { $_.DeviceID -eq $scannerId -or $_.Properties('Name').Value -eq $scannerId } | Select-Object -First 1;",
    "  if (-not $info) { throw 'The selected scanner is no longer available.' }",
    "} else {",
    "  $info = $infos | Select-Object -First 1;",
    "}",
    "$deviceName = [string]$info.Properties('Name').Value;",
    "$device = $info.Connect();",
    "$item = $device.Items.Item(1);",
    "foreach ($pair in @(@(6147,$dpi), @(6148,$dpi))) {",
    "  try { $item.Properties.Item($pair[0]).Value = $pair[1] } catch {}",
    "}",
    "$image = $item.Transfer($formatId);",
    "$path = Join-Path $env:TEMP ('ubumwe-scan-' + [guid]::NewGuid().ToString() + '.' + $extension);",
    "$image.SaveFile($path);",
    "$bytes = [System.IO.File]::ReadAllBytes($path);",
    "Remove-Item -LiteralPath $path -Force;",
    "[pscustomobject]@{",
    "  base64 = [Convert]::ToBase64String($bytes);",
    "  scannerName = $deviceName;",
    "} | ConvertTo-Json -Compress;",
  ].join(" ");

  let stdout = "";
  let stderr = "";
  try {
    const result = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      { timeout: 120000, maxBuffer: 50 * 1024 * 1024, windowsHide: true },
    );
    stdout = result.stdout;
    stderr = result.stderr;
  } catch (error) {
    const message =
      error instanceof Error && "stderr" in error
        ? String(error.stderr)
        : error instanceof Error
          ? error.message
          : "Windows WIA scan failed";
    if (message.includes("No scanner devices were found")) {
      throw new Error("No scanner devices were found by Windows WIA.");
    }
    if (message.includes("selected scanner is no longer available")) {
      throw new Error("The selected scanner is no longer available.");
    }
    throw new Error("Windows WIA scan failed. Check the scanner connection and try again.");
  }

  const raw = stdout.trim();
  if (!raw) {
    throw new Error(stderr.trim() || "Scanner did not return an image");
  }

  const scanned = JSON.parse(raw);
  const scannedAt = new Date().toISOString().replace(/[:.]/g, "-");
  return {
    fileName: `scan-${scannedAt}.${format.extension}`,
    mimeType: format.mimeType,
    base64: scanned.base64,
    scannerName: scanned.scannerName || null,
  };
}

async function scanPage(options) {
  if (process.platform !== "win32") {
    throw new Error("Scan capture is only implemented for Windows WIA in this phase.");
  }
  return scanWindowsPage(options);
}

async function handleRequest(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);

  if (req.method === "OPTIONS") {
    return sendJson(req, res, 204, {});
  }

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(req, res, 200, {
      ok: true,
      service: "ubumwe-scanner-bridge",
      version: "0.1.0",
      platform: process.platform,
      hostname: os.hostname(),
    });
  }

  if (req.method === "GET" && url.pathname === "/scanners") {
    try {
      const scanners = await listScanners();
      return sendJson(req, res, 200, {
        ok: true,
        scanners,
        count: scanners.length,
      });
    } catch (error) {
      return sendJson(req, res, 500, {
        ok: false,
        scanners: [],
        count: 0,
        message: error instanceof Error ? error.message : "Scanner discovery failed",
      });
    }
  }

  if (req.method === "POST" && url.pathname === "/scan") {
    try {
      const body = await readJsonBody(req);
      const scannedFile = await scanPage(body);
      return sendJson(req, res, 200, {
        ok: true,
        ...scannedFile,
      });
    } catch (error) {
      return sendJson(req, res, 500, {
        ok: false,
        message: error instanceof Error ? error.message : "Scan failed",
      });
    }
  }

  return sendJson(req, res, 404, {
    ok: false,
    message: "Not found",
  });
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    sendJson(req, res, 500, {
      ok: false,
      message: error instanceof Error ? error.message : "Unexpected bridge error",
    });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Ubumwe Scanner Bridge listening on http://${HOST}:${PORT}`);
});
