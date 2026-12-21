@echo off
rem Stops whatever start.cmd launched by freeing the dev server port.
setlocal
set PORT=5173
set FOUND=

for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do (
  taskkill /PID %%p /T /F >nul 2>&1
  set FOUND=1
)

if defined FOUND (echo Stopped Intentora.) else (echo Intentora is not running.)
