#!/bin/bash
# Double-click this on the Mac. It builds the game once, then opens the benchmark. Close the window to stop it.
cd "$(dirname "$0")/../../.." || exit 1
if ! command -v node >/dev/null 2>&1; then echo "Node.js is missing. Get the LTS installer from https://nodejs.org (free), then double-click this again."; read -r -p "Press Enter to close."; exit 1; fi
BENCH=docs/audit/13-hardware-suite/tools
if [ "$1" = "haze" ]; then
  node "$BENCH/build.mjs" --haze || { read -r -p "The build failed; see the lines above. Press Enter to close."; exit 1; }
  GAME=docs/audit/13-hardware-suite/haze-build/dist; a=ready
elif [ -f dist/bench-build.json ] && [ "$1" != "--rebuild" ]; then read -r -p "The game is already built. Press Enter to use it, or type b and Enter to build it again: " a; else a=b; fi
if [ "$a" = "b" ]; then node "$BENCH/build.mjs" || { read -r -p "The build failed; see the lines above. Press Enter to close."; exit 1; }; fi
( sleep 2; open "http://localhost:8813/" 2>/dev/null || echo "No browser could be opened. Open Chrome or Safari yourself and type:  http://localhost:8813/" ) &
command -v caffeinate >/dev/null 2>&1 && exec caffeinate -dims node "$BENCH/serve.mjs" --phone --game "${GAME:-dist}"
exec node "$BENCH/serve.mjs" --phone --game "${GAME:-dist}"
