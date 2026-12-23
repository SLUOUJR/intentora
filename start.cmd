@echo off
rem Builds Intentora and starts its server in a minimized window.
setlocal
cd /d "%~dp0"
if not defined PORT set PORT=5173

netstat -ano | findstr /r /c:"127.0.0.1:%PORT% .*LISTENING" /c:"\[::1\]:%PORT% .*LISTENING" /c:"0.0.0.0:%PORT% .*LISTENING" /c:"\[::\]:%PORT% .*LISTENING" >nul && (
  echo Port %PORT% is already in use. If this is an older Intentora, run stop.cmd first, then start.cmd.
  exit /b 0
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" || (
  echo Intentora needs Node.js 22.13 or newer: https://nodejs.org
  exit /b 1
)

rem Reinstalls after an update that changed the dependencies.
fc /b package-lock.json node_modules\.installed-lock.json >nul 2>&1 || (
  echo Installing dependencies...
  call npm ci || exit /b 1
  copy /y package-lock.json node_modules\.installed-lock.json >nul
)

echo Building...
call npm run build > .intentora.log 2>&1 || (
  echo The build failed; check .intentora.log
  exit /b 1
)

start "Intentora" /min cmd /c "node --disable-warning=ExperimentalWarning build\server\server\index.js > .intentora.log 2>&1"
echo Intentora is starting at http://localhost:%PORT% (logs: .intentora.log)
