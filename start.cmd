@echo off
rem Starts the Intentora dev server in its own minimized window.
setlocal
cd /d "%~dp0"
set PORT=5173

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul && (
  echo Intentora is already running at http://localhost:%PORT%
  exit /b 0
)

if not exist node_modules (
  echo Installing dependencies...
  call npm ci || exit /b 1
)

start "Intentora" /min cmd /c "node_modules\.bin\vite.cmd --port %PORT% --strictPort > .intentora.log 2>&1"
echo Intentora is starting at http://localhost:%PORT% (logs: .intentora.log)
