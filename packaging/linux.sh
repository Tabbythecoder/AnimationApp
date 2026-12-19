#!/usr/bin/env bash
# Convert the same electron-builder payload to installed Linux layouts.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
out=$PWD/dist/production
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
root="$tmp/root"
mkdir -p "$root/usr/"{bin,share/applications,share/icons/hicolor/256x256/apps,lib} "$out/arch"
(
  cd "$tmp"
  "$out/AnimationApp-x86_64.AppImage" --appimage-extract AppRun
  cmp squashfs-root/AppRun "$OLDPWD/packaging/AppRun"
)
cp -R "$out/linux-unpacked" "$root/usr/lib/animationapp"
app="$root/usr/lib/animationapp"
test -x "$app/resources/media/ffmpeg"
test -s "$app/resources/studio/upstream/stretchystudio/LICENSE"
test -s "$app/resources/app.asar"
ln -s ../lib/animationapp/animationapp "$root/usr/bin/animationapp"
install -m644 motion-manga.desktop "$root/usr/share/applications/animationapp.desktop"
desktop-file-validate "$root/usr/share/applications/animationapp.desktop"
install -m644 build/icons/256x256.png "$root/usr/share/icons/hicolor/256x256/apps/animationapp.png"
# Only root-owned package installations get the Chromium sandbox helper mode.
chmod 4755 "$app/chrome-sandbox"
tar cf "$out/arch/layout.tar" -C "$root" usr
sed -e "s/@VERSION@/${version//-/_}/" -e "s/@HASH@/$(sha256sum "$out/arch/layout.tar"|cut -d' ' -f1)/" packaging/PKGBUILD.in >"$out/arch/PKGBUILD"
mkdir "$root/DEBIAN"
cat > "$root/DEBIAN/control" <<CONTROL
Package: animationapp
Version: ${version/-/\~}
Architecture: amd64
Maintainer: AnimationApp <240026180+Tabbythecoder@users.noreply.github.com>
Depends: libc6, libgtk-3-0 | libgtk-3-0t64, libnss3, libatk-bridge2.0-0 | libatk-bridge2.0-0t64, libasound2 | libasound2t64, libgbm1, libxss1, libx11-xcb1, libxkbcommon0, libdrm2, libnotify4, libxtst6, xdg-utils
Description: Offline motion manga editor with integrated video export
CONTROL
DPKG_DEB_THREADS_MAX=3 dpkg-deb -Zxz -z3 --root-owner-group --build "$root" "$out/AnimationApp-amd64.deb"
