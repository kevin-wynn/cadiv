#!/bin/sh
set -e

echo "[cadiv] Running database migrations..."
cd /app/server
/app/node_modules/.bin/prisma migrate deploy

echo "[cadiv] Starting API server..."
cd /app/server
node dist/index.js &
SERVER_PID=$!

echo "[cadiv] Starting web client..."
cd /app/client
HOST=0.0.0.0 PORT=4321 node dist/server/entry.mjs &
CLIENT_PID=$!

# Wait for either process to exit, then report which one died
wait -n $SERVER_PID $CLIENT_PID
EXIT_CODE=$?

# Check which one is still running
if kill -0 $SERVER_PID 2>/dev/null; then
  echo "[cadiv] ERROR: Web client (PID $CLIENT_PID) exited with code $EXIT_CODE"
else
  echo "[cadiv] ERROR: API server (PID $SERVER_PID) exited with code $EXIT_CODE"
fi

exit $EXIT_CODE
