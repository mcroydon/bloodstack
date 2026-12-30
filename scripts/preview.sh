#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SITE="${1:-bloodstack}"
PORT="${2:-4173}"

if [ ! -d "dist/$SITE" ]; then
  echo "dist/$SITE not found; run ./scripts/build.sh first." >&2
  exit 1
fi

echo "Serving dist/$SITE (https://$SITE.bloodstack.org) on http://127.0.0.1:$PORT/"
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "dist/$SITE"
