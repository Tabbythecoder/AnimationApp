#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
./build-web.sh
npm test
./package.sh
MANGA_CLI=./dist/MotionManga.AppImage bash tests/manual.sh
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
tar -xzf dist/MotionManga-source.tar.gz -C "$dir"
cd "$dir"
test ! -e upstream/see-through
test -f upstream/stretchystudio/LICENSE
test -z "$(find . -name .git -print -quit)"
bash build-web.sh
test -f upstream/stretchystudio/src/renderer/transforms.js
echo 'All checks passed'
