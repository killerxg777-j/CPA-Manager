@echo off
setlocal

set "ROOT=%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root='%ROOT%'; " ^
  "$envFile=Join-Path $root '.env'; " ^
  "if (Test-Path $envFile) { Get-Content $envFile | ForEach-Object { $line=$_.Trim(); if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) { $name,$value=$line.Split('=',2); if ($name -and -not [Environment]::GetEnvironmentVariable($name,'Process')) { [Environment]::SetEnvironmentVariable($name,$value,'Process') } } } }; " ^
  "$port=$env:DASHBOARD_PORT; if (-not $port) { $port='8787' }; " ^
  "$listeners=Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue; " ^
  "if ($listeners) { $listeners | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }; Write-Host ('CPA Pool Console stopped on port ' + $port + '.'); } else { Write-Host ('CPA Pool Console is not running on port ' + $port + '.'); }"

pause
endlocal
