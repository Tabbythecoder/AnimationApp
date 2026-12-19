#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bash packaging/media.sh linux
npm run build
bash packaging/linux.sh
# Include only the five verified upstream archives and their build instructions.
mapfile -t archives < <(awk '{print "build/media-src/" $2}' packaging/media.sha256)
tar -czf dist/production/AnimationApp-media-source.tar.gz packaging/media.sh packaging/media.sha256 "${archives[@]}"
if command -v makepkg >/dev/null;then bash packaging/arch.sh;fi
