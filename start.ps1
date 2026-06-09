$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#") -or -not $line.Contains("=")) { return }
    $name, $value = $line.Split("=", 2)
    if ($name -and -not [Environment]::GetEnvironmentVariable($name, "Process")) {
      [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
  }
}

$hostName = $env:DASHBOARD_HOST
if (-not $hostName) { $hostName = "127.0.0.1" }
$port = $env:DASHBOARD_PORT
if (-not $port) { $port = "8787" }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js was not found. Install Node.js 18+ first, then run start.ps1 again. Node.js 22.5+ enables native SQLite storage."
}

$listen = Get-NetTCPConnection -LocalPort ([int]$port) -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listen) {
  Write-Host "CPA Pool Console is already running on http://$hostName`:$port/"
  Start-Process "http://$hostName`:$port/"
  exit 0
}

Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory $root -WindowStyle Hidden
Start-Sleep -Milliseconds 800
Write-Host "CPA Pool Console started at http://$hostName`:$port/"
Start-Process "http://$hostName`:$port/"
