#!/bin/bash
# Builds the game with the prototype in it, outside the repository's own tree: ./setup.sh /some/empty/dir
# Leaves <dir>/game (a git worktree at a23e3a4) and <dir>/dist. Remove with: git worktree remove --force <dir>/game
set -e
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(git -C "$here" rev-parse --show-toplevel)"; to="${1:?where to}"; mkdir -p "$to"; to="$(cd "$to" && pwd)"
[ -d "$repo/node_modules" ] || (cd "$repo" && npm ci)
git -C "$repo" worktree add --detach "$to/game" a23e3a4
git -C "$to/game" apply "$here/game.patch"
cp -r "$here/air" "$to/game/src/air"; cp "$here/lab.html" "$to/game/lab.html"; ln -s "$repo/node_modules" "$to/game/node_modules"
cd "$to/game" && npx vite build --outDir "$to/dist" --emptyOutDir
echo "now:  cd $to/game && npx vite preview --outDir $to/dist --port 4174 --host"
