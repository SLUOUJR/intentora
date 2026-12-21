#!/usr/bin/env bash
# Stops the dev server started by start.sh.
set -euo pipefail
cd "$(dirname "$0")"

PID_FILE=".intentora.pid"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Intentora is not running."
  exit 0
fi

PID="$(cat "$PID_FILE")"
if kill -0 "$PID" 2>/dev/null; then
  kill "$PID"
  echo "Stopped Intentora (PID $PID)."
else
  echo "No process with PID $PID; cleaning up."
fi
rm -f "$PID_FILE"
