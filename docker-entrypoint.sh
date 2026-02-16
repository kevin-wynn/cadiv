#!/bin/sh
set -e

echo "[cadiv] Running database migrations..."
cd /app/server
./node_modules/.bin/prisma migrate deploy

echo "[cadiv] Starting API server..."
node dist/index.js &

echo "[cadiv] Starting web client..."
cd /app/client
HOST=0.0.0.0 PORT=4321 node dist/server/entry.mjs &

wait -n
