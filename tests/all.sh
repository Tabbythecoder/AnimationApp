#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
./build-web.sh
npm test
./package.sh
bash tests/package.sh
