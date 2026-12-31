#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ALL_SITES=(bloodstack bloodmist bloodbal petard bloodkey b4 bloodrow bloodpact bloodwrk bloodhound)
MODE="dry-run"
TARGETS=()

for arg in "$@"; do
  case "$arg" in
    --live|--deploy)
      MODE="live"
      ;;
    --dry-run)
      MODE="dry-run"
      ;;
    --all)
      TARGETS=("${ALL_SITES[@]}")
      ;;
    -h|--help)
      echo "Usage: $0 [--dry-run | --live] [--all | site1 site2 ...]"
      echo "Sites: ${ALL_SITES[*]}"
      echo "Defaults to --dry-run across all 10 sites. Pass --live to deploy to Cloudflare Workers."
      exit 0
      ;;
    *)
      TARGETS+=("$arg")
      ;;
  esac
done

if [ "${#TARGETS[@]}" -eq 0 ]; then
  TARGETS=("${ALL_SITES[@]}")
fi

for s in "${TARGETS[@]}"; do
  CFG="deploy/$s/wrangler.jsonc"
  if [ ! -f "$CFG" ]; then
    echo "Unknown site '$s' (missing $CFG)" >&2
    exit 1
  fi
  if [ ! -d "dist/$s" ]; then
    echo "Missing dist/$s — run ./scripts/build.sh first." >&2
    exit 1
  fi
done

for s in "${TARGETS[@]}"; do
  CFG="deploy/$s/wrangler.jsonc"
  echo ""
  echo "==> [$MODE] Deploying $s ($CFG)..."
  if [ "$MODE" = "live" ]; then
    WRANGLER_HIDE_BANNER=true npx --yes wrangler deploy --config "$CFG"
  else
    WRANGLER_HIDE_BANNER=true npx --yes wrangler deploy --config "$CFG" --dry-run
  fi
done

echo ""
if [ "$MODE" = "live" ]; then
  echo "All ${#TARGETS[@]} site(s) deployed live to Cloudflare Workers."
else
  echo "Dry-run passed for all ${#TARGETS[@]} site(s). Run '$0 --live' to publish to Cloudflare Workers."
fi
