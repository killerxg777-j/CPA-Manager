@echo off
setlocal

set "ROOT=%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command ^
  "$root='%ROOT%'; " ^
  "$envFile=Join-Path $root '.env'; " ^
  "if (Test-Path $envFile) { Get-Content $envFile | ForEach-Object { $line=$_.Trim(); if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) { $name,$value=$line.Split('=',2); if ($name -and -not [Environment]::GetEnvironmentVariable($name,'Process')) { [Environment]::SetEnvironmentVariable($name,$value,'Process') } } } }; " ^
  "$hostName=$env:DASHBOARD_HOST; if (-not $hostName) { $hostName='127.0.0.1' }; " ^
  "$port=$env:DASHBOARD_PORT; if (-not $port) { $port='8787' }; " ^
  "$running=Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; " ^
  "if (-not $running) { Start-Process -FilePath 'node' -ArgumentList 'server.js' -WorkingDirectory $root -WindowStyle Hidden; Start-Sleep -Milliseconds 800 }; " ^
  "Start-Process ('http://' + $hostName + ':' + $port + '/')"

endlocal
