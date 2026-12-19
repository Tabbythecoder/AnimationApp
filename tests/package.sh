#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app=$PWD/dist/MotionManga.AppImage
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
XDG_DATA_HOME="$dir" ./install.sh
desktop-file-validate "$dir/applications/motion-manga.desktop"
grep -Fxq "Icon=$PWD/motion-manga.png" "$dir/applications/motion-manga.desktop"
bsdtar -xOf "$app" ./motion-manga.png | cmp - motion-manga.png
python tests/sample.py "$dir/s.png"
cd "$dir"
"$app" --cli import t.json s.png
"$app" --cli preview t.json out.png
"$app" --cli clone t.json 0 120 0 '[[140,70],[160,70],[160,100],[140,100]]'
"$app" --cli preview t.json clone.png
python - <<'PY'
from PIL import Image
assert Image.open('out.png').getpixel((150,90))==(0,0,0,255)
assert Image.open('clone.png').getpixel((150,90))==(255,255,255,255)
PY
