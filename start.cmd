@echo off
rem Starts the Intentora dev server in a new window on Windows.
cd /d "%~dp0"
if not exist node_modules call npm ci
start "Intentora" cmd /c "npx vite --port 5173 --strictPort"
echo Intentora is starting at http://localhost:5173
