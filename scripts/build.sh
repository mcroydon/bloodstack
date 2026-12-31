#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BLOOD_BIN="${BLOOD_BIN:-$(command -v blood || echo "$HOME/.blood/bin/blood")}"

mkdir -p target
rm -rf dist

echo "==> Locking, checking, linting, and testing Bloodstack site generator..."
"$BLOOD_BIN" pkg lock
"$BLOOD_BIN" check --all-errors
"$BLOOD_BIN" lint
"$BLOOD_BIN" test

echo "==> Building bloodstack sitegen binary..."
"$BLOOD_BIN" build sitegen.main --opt 2 -o target/sitegen

echo "==> Generating all 10 static blood-web sites into dist/..."
./target/sitegen dist

echo "==> Built 10 static sites (Tier 1 blood-dom, 0 B WASM):"
ls -1 dist
