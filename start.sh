#!/usr/bin/env bash
# Builds Intentora, starts its server in the background and records the PID.
set -euo pipefail
cd "$(dirname "$0")"

PID_FILE=".intentora.pid"
LOG_FILE=".intentora.log"
export PORT="${PORT:-5173}"

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Intentora is already running (PID $(cat "$PID_FILE")) at http://localhost:$PORT"
  exit 0
fi

if ! node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"; then
  echo "Intentora needs Node.js 22.13 or newer: https://nodejs.org" >&2
  exit 1
fi

# Reinstalls after an update that changed the dependencies.
if ! cmp -s package-lock.json node_modules/.installed-lock.json; then
  echo "Installing dependencies..."
  npm ci
  cp package-lock.json node_modules/.installed-lock.json
fi

echo "Building..."
npm run build > "$LOG_FILE" 2>&1 || { echo "The build failed; check $LOG_FILE" >&2; exit 1; }

nohup node --disable-warning=ExperimentalWarning build/server/server/index.js > "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"

for _ in {1..30}; do
  if curl -fs "http://127.0.0.1:$PORT/api/auth/state" > /dev/null 2>&1; then
    echo "Intentora is running at http://localhost:$PORT (logs: $LOG_FILE)"
    exit 0
  fi
  sleep 0.5
done

echo "The server did not respond yet; check $LOG_FILE" >&2
exit 1
