#!/usr/bin/env bash
# Starts the Intentora dev server in the background and records its PID.
set -euo pipefail
cd "$(dirname "$0")"

PID_FILE=".intentora.pid"
LOG_FILE=".intentora.log"
PORT="${PORT:-5173}"

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Intentora is already running (PID $(cat "$PID_FILE")) at http://localhost:$PORT"
  exit 0
fi

if [[ ! -d node_modules ]]; then
  echo "Installing dependencies..."
  npm ci
fi

nohup node_modules/.bin/vite --port "$PORT" --strictPort > "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"

for _ in {1..30}; do
  if curl -fs "http://localhost:$PORT" > /dev/null 2>&1; then
    echo "Intentora is running at http://localhost:$PORT (logs: $LOG_FILE)"
    exit 0
  fi
  sleep 0.5
done

echo "The server did not respond yet; check $LOG_FILE" >&2
