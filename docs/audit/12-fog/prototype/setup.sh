#!/bin/bash
# Builds the game with the prototype in it, outside the repository's own tree: ./setup.sh /some/empty/dir
# Leaves <dir>/game (a git worktree at a23e3a4) and <dir>/dist. Remove with: git worktree remove --force <dir>/game
set -e
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(git -C "$here" rev-parse --show-toplevel)"; to="${1:?where to}"; mkdir -p "$to"; to="$(cd "$to" && pwd)"
[ -d "$repo/node_modules" ] || (cd "$repo" && npm ci)
git -C "$repo" worktree add --detach "$to/game" a23e3a4
git -C "$to/game" apply "$here/game.patch"
cp -r "$here/air" "$to/game/src/air"; cp "$here/lab.html" "$to/game/lab.html"; ln -s "$repo/node_modules" "$to/game/node_modules"
cd "$to/game"
# The public edition, made the way docs/audit/13-hardware-suite/tools/build.mjs makes it, so that its page can measure this build too.
VITE_HOSTED=1 node node_modules/vite/bin/vite.js build --base=./
rm -rf dist/models/avatar dist/models/lib dist/models/metro
node tools/bake-city.mjs; node tools/offline-list.mjs
cp "$here/options.json" dist/options.json; ln -s "$to/game/dist" "$to/dist"
node -e 'require("fs").writeFileSync("dist/bench-build.json", JSON.stringify({ commit: process.argv[1], pinned: "a23e3a499d14946fe640531d6e19a2651a273ee8", samePinnedGame: false, prototype: "12-fog", edition: "public (VITE_HOSTED=1)", builtAt: new Date().toISOString() }, null, 1))' "$(git -C "$repo" rev-parse HEAD)"
echo "Look at it:  cd $to/game && npx vite preview --port 4174 --host"
echo "Measure it:  node docs/audit/13-hardware-suite/tools/serve.mjs --phone --game $to/dist     (from the branch audit/13-hardware-suite)"
