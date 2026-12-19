#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node packaging/stage.mjs "$tmp/app"
cp -R "$tmp/app" "$tmp/source"
cp README.md CONTRIBUTING.md CHANGELOG.md AGENTS.md .gitmodules .gitignore .gitattributes build-web.sh bundle.mjs package.sh install.sh runtime.c test.mjs setup-ai.sh see-through.sh parts.py raster.py "$tmp/source/"
cp -R tests packaging docs .github "$tmp/source/"
tar czf dist/MotionManga-source.tar.gz -C "$tmp/source" .
cp start "$tmp/app/AppRun"
gcc -Os -s runtime.c -o "$tmp/run"
test "$(stat -c %s "$tmp/run")" -lt 32768
printf 'AI\001' | dd of="$tmp/run" bs=1 seek=8 conv=notrunc status=none
out="$tmp/MotionManga.AppImage"
bsdtar --format iso9660 -cf "$out" -C "$tmp/app" .
dd if="$tmp/run" of="$out" conv=notrunc status=none
chmod +x "$out"
"$out" --cli help
mv -f "$out" dist/MotionManga.AppImage
cp BAN-GIAO.md dist/
(
  cd dist
  sha256sum MotionManga.AppImage MotionManga-source.tar.gz BAN-GIAO.md > SHA256SUMS
)
