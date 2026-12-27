#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
d=dist/production
desktop-file-validate motion-manga.desktop
test -x "$d/AnimationApp-x86_64.AppImage"
test -s "$d/AnimationApp-amd64.deb"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
dpkg-deb -x "$d/AnimationApp-amd64.deb" "$dir"
cmp "$dir/usr/lib/animationapp/resources/media/ffmpeg" build/media-linux/ffmpeg
cmp "$dir/usr/lib/animationapp/resources/studio/motion-manga.png" motion-manga.png
test -f "$dir/usr/lib/animationapp/resources/studio/upstream/stretchystudio/LICENSE"
test ! -e "$dir/usr/lib/animationapp/resources/studio/.git"
tar -xzf "$d/AnimationApp-media-source.tar.gz" -C "$dir"
cmp "$dir/packaging/media.sh" packaging/media.sh
cmp "$dir/packaging/media.sha256" packaging/media.sha256
(cd "$dir/build/media-src" && sha256sum -c ../../packaging/media.sha256)
for notice in libvpx.txt libvpx-patents.txt; do
  cmp "build/media-linux/licenses/$notice" "$dir/usr/lib/animationapp/resources/media/licenses/$notice"
done
for module in src/vfx*.js; do
  cmp "$module" "$dir/usr/lib/animationapp/resources/studio/$module"
done
node tests/vfx-media.mjs "$dir/usr/lib/animationapp/resources/media/ffmpeg"
bash tests/media.sh "$dir/usr/lib/animationapp/resources/media/ffmpeg"
