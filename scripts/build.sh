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

BLOODMIST_DIR="${BLOODMIST_DIR:-$ROOT/../bloodmist}"
if [ -f "$BLOODMIST_DIR/target/bloodmist_browser.wasm" ] && [ -f "$BLOODMIST_DIR/target/console_island.wasm" ] && [ -d "$BLOODMIST_DIR/web/try" ]; then
    echo "==> Bundling Bloodmist In-Browser WASM Sandbox into dist/bloodmist/try/..."
    mkdir -p dist/bloodmist/try
    cp "$BLOODMIST_DIR/web/try/index.html" dist/bloodmist/try/index.html
    cp "$BLOODMIST_DIR/web/try/worker.js" dist/bloodmist/try/worker.js
    cp "$BLOODMIST_DIR/web/try/bridge.js" dist/bloodmist/try/bridge.js
    cp "$BLOODMIST_DIR/web/site/styles.css" dist/bloodmist/try/styles.css
    cp "$BLOODMIST_DIR/web/runtime/blood-dom.min.js" dist/bloodmist/try/blood-dom.min.js
    cp "$ROOT/assets/favicon.svg" dist/bloodmist/try/favicon.svg
    cp "$BLOODMIST_DIR/target/console_island.wasm" dist/bloodmist/try/console_island.wasm
    cp "$BLOODMIST_DIR/target/bloodmist_browser.wasm" dist/bloodmist/try/bloodmist_browser.wasm
else
    echo "WARN: skipping dist/bloodmist/try/ (missing built bloodmist_browser.wasm or console_island.wasm in $BLOODMIST_DIR)" >&2
fi

echo "==> Built 10 static sites (plus bloodmist /try/ browser sandbox):"
ls -1 dist
