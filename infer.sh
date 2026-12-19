#!/bin/bash
set -eu
root=$(dirname "$(realpath "$0")")
if [[ -n ${APPIMAGE:-} && -n ${APPDIR:-} ]];then root=$(dirname "$(dirname "$APPIMAGE")");fi
src=$(realpath -e "$1")
repo="$root/upstream/see-through"
python=${SEE_THROUGH_PYTHON:-"$root/.venv/bin/python"}
if [[ ! -d "$repo/common/modules" || ! -f "$repo/inference/scripts/inference_psd_quantized.py" ]];then
 echo "Missing upstream/see-through/common/modules or inference scripts" >&2;exit 1
fi
if [[ ! -x "$python" ]];then
 echo "See-through requires Python 3.12 with CUDA, torch and NF4. Run ./setup-ai.sh from $root after checking disk space." >&2;exit 1
fi
export PYTHONPATH="$repo/common:$repo/annotators${PYTHONPATH:+:$PYTHONPATH}"
export HF_HOME="$root/work/huggingface"
export PYTHONDONTWRITEBYTECODE=1
"$python" -c 'import torch, bitsandbytes, diffusers; assert torch.cuda.is_available(), "CUDA unavailable"' >&2
mkdir -p "$root/work/seethrough"
out=$(mktemp -d "$root/work/seethrough/run.XXXXXXXX")
ln -s "$repo/common/assets" "$out/assets"
cd "$out"
"$python" "$repo/inference/scripts/inference_psd_quantized.py" --srcp "$src" --resolution "${SEE_THROUGH_RESOLUTION:-768}" --tblr_split --save_dir "$out" >&2
name=$(basename "$src")
printf '%s\n' "$out/${name%.*}/optimized"
