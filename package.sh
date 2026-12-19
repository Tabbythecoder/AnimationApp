#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/app"
cp *.js *.cjs *.css *.html motion-manga.png *.desktop package.json README.md BAN-GIAO.md manga start infer.sh "$tmp/app/"
mkdir -p "$tmp/app/upstream/stretchystudio/src/"{renderer,io}
cp upstream/stretchystudio/{LICENSE,package.json} "$tmp/app/upstream/stretchystudio/"
cp upstream/stretchystudio/src/renderer/{transforms,animationEngine}.js "$tmp/app/upstream/stretchystudio/src/renderer/"
cp upstream/stretchystudio/src/io/armatureOrganizer.js "$tmp/app/upstream/stretchystudio/src/io/"
mkdir "$tmp/source"
cp -r "$tmp/app/." "$tmp/source/"
cp -r tests *.sh *.c *.mjs "$tmp/source/"
for name in stretchystudio see-through; do
  dest="$tmp/source/upstream/$name"
  mkdir -p "$dest"
  if [[ -d upstream/$name/.git ]];then
    git -C "upstream/$name" archive HEAD | tar xf - -C "$dest"
  else
    cp -r "upstream/$name/." "$dest/"
  fi
done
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
