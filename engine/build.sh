#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
git clone --quiet --no-checkout https://github.com/alula/SpaceCadetPinball.git "$temp/src"
git -C "$temp/src" checkout --quiet --detach 0bc12d3ca97a30a61e1e325cfde1eeec379bb9b9
git -C "$temp/src" apply "$root/engine/xp-web.patch"
emcmake cmake -S "$temp/src" -B "$temp/build" -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build "$temp/build" --parallel 6
cp "$temp/src/bin/SpaceCadetPinball.js" "$temp/src/bin/SpaceCadetPinball.wasm" "$root/"
