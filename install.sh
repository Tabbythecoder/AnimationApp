#!/bin/bash
set -eu
cd "$(dirname "$(realpath "$0")")"
target="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$target"
sed -e "s|^Exec=.*|Exec=\"$PWD/dist/MotionManga.AppImage\"|" -e "s|^Icon=.*|Icon=$PWD/motion-manga.png|" motion-manga.desktop > "$target/motion-manga.desktop"
