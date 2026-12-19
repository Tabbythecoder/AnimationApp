#!/bin/bash
set -eu
cd "$(dirname "$(realpath "$0")")"
root=$PWD
df -h .
if ! command -v python3.12 >/dev/null;then echo 'Python 3.12 required' >&2;exit 1;fi
python3.12 -m venv .venv
export PIP_CACHE_DIR="$root/work/pip-cache"
pip="$root/.venv/bin/pip"
"$pip" install torch==2.8.0+cu128 torchvision==0.23.0+cu128 torchaudio==2.8.0+cu128 --index-url https://download.pytorch.org/whl/cu128
cd upstream/see-through
"$pip" install -r requirements.txt -r requirements-inference-bnb.txt
