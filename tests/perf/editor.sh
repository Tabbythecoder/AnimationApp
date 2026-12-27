#!/bin/bash
# Optional real-browser suite. Requires the local 776 x 376 fixture and bench project.
set -euo pipefail
cd "$(dirname "$0")/../.."
D=${1:-work/quality-preview}
out=${2:-"$D/editor"}
mkdir -p "$out"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node bundle.mjs
python tests/sample.py "$tmp/art.png"
node tests/perf/headless.mjs . "$tmp/art.png" "$out/character" character
bash tests/perf/character-video.sh "$out/character"
node tests/perf/headless.mjs . "$tmp/art.png" "$out/shared" shared
./manga import "$tmp/test.json" "$tmp/art.png"
./manga trace "$tmp/test.json" 0 150 90 > "$out/anchors.json"
node tests/perf/headless.mjs . "$tmp/test.json" "$out/proposal" proposal
for test in home recovery comps tools context learn large; do
  node tests/perf/headless.mjs . "$D/Guitar.png" "$out/$test" "$test"
done
node tests/perf/headless.mjs . "$D/bench.json" "$out/rig-ui" rig-ui
