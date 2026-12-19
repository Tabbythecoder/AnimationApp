#!/bin/bash
# Build a shared filesystem tree for the DEB and Arch packages.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
root="$tmp/root"
mkdir -p "$root/usr/"{bin,share/applications,share/icons/hicolor/256x256/apps,lib} dist
node packaging/stage.mjs "$root/usr/lib/animationapp"
ln -s ../lib/animationapp/start "$root/usr/bin/animationapp"
ln -s ../lib/animationapp/manga "$root/usr/bin/animationapp-cli"
sed 's/^Exec=.*/Exec=animationapp/;s/^Name=.*/Name=AnimationApp/' motion-manga.desktop > "$root/usr/share/applications/motion-manga.desktop"
desktop-file-validate "$root/usr/share/applications/motion-manga.desktop"
ffmpeg -v error -i motion-manga.png -vf scale=256:256 -frames:v 1 -threads 1 "$root/usr/share/icons/hicolor/256x256/apps/motion-manga.png"
"$root/usr/bin/animationapp" --cli help >/dev/null
"$root/usr/bin/animationapp-cli" help >/dev/null
tar czf "$tmp/layout.tar.gz" -C "$root" usr
mkdir -p dist/arch
cp "$tmp/layout.tar.gz" dist/arch/
sed -e "s/@VERSION@/${version//-/_}/" -e "s/@HASH@/$(sha256sum "$tmp/layout.tar.gz"|cut -d' ' -f1)/" packaging/PKGBUILD.in >dist/arch/PKGBUILD
mkdir "$root/DEBIAN"
cat > "$root/DEBIAN/control" <<CONTROL
Package: animationapp
Version: ${version/-/\~}
Architecture: amd64
Maintainer: AnimationApp <240026180+Tabbythecoder@users.noreply.github.com>
Depends: nodejs (>= 22.16), ffmpeg
Description: Offline motion manga editor
 Requires an external Electron runtime in PATH to open the desktop UI.
CONTROL
deb="dist/AnimationApp-${version}-amd64.deb"
dpkg-deb --root-owner-group --build "$root" "$deb"
dpkg-deb -x "$deb" "$tmp/installed"
"$tmp/installed/usr/bin/animationapp" --cli help >/dev/null
