#!/bin/sh
set -e

PORT=3001 HOSTNAME=127.0.0.1 node server.js &
NODE_PID=$!

# Wait briefly until Next.js standalone server is accepting connections
i=0
while [ "$i" -lt 30 ]; do
    if wget -qO- http://127.0.0.1:3001/ >/dev/null 2>&1; then
        break
    fi
    i=$((i + 1))
    sleep 0.2
done

trap 'kill -TERM "$NODE_PID" 2>/dev/null || true' TERM INT

caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
CADDY_PID=$!

wait "$CADDY_PID"
EXIT_CODE=$?
kill -TERM "$NODE_PID" 2>/dev/null || true
wait "$NODE_PID" 2>/dev/null || true
exit "$EXIT_CODE"
