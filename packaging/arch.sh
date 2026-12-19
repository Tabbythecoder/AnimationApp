#!/bin/bash
# Run as an unprivileged user with Arch base-devel, after linux.sh.
set -euo pipefail
cd "$(dirname "$0")/../dist/production/arch"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp PKGBUILD layout.tar "$tmp/"
(
  cd "$tmp"
  PACKAGER="AnimationApp" makepkg --nodeps --clean --noconfirm
  bsdtar -tf ./*.pkg.tar.zst > contents
  grep -Fxq 'usr/lib/animationapp/resources/studio/upstream/stretchystudio/LICENSE' contents
  grep -Fxq 'usr/lib/animationapp/resources/media/ffmpeg' contents
)
cp "$tmp/"*.pkg.tar.zst ../AnimationApp-x86_64.pkg.tar.zst
