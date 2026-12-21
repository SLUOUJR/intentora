@echo off
rem Stops the Intentora dev server window started by start.cmd.
taskkill /FI "WINDOWTITLE eq Intentora*" /T /F >nul 2>&1 && echo Stopped Intentora. || echo Intentora is not running.
