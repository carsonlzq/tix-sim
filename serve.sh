#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
PORT="${1:-8080}"

echo "One Way Ticket demo"
echo "Local:   http://localhost:${PORT}"
echo "LAN:     http://$(ipconfig getifaddr en0 2>/dev/null || echo '<your-ip>'):${PORT}"
echo "PWA offline caching requires localhost or HTTPS."
echo "Press Ctrl+C to stop."
echo

exec python3 -m http.server "${PORT}"
