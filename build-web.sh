#!/bin/bash
set -eu
cd "$(dirname "$0")"
builder=${ESBUILD:-esbuild}
if [[ -x node_modules/.bin/esbuild ]];then builder=node_modules/.bin/esbuild;fi
if command -v "$builder" >/dev/null;then "$builder" src/ui.js --bundle --external:onnxruntime-web --outfile=web-bundle.js;else node bundle.mjs;fi
sed 's|type="module" src="src/ui.js"|src="web-bundle.js"|' index.html > browser.html
