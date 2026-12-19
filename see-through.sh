#!/bin/bash
set -eu
exec "$(dirname "$(realpath "$0")")/manga" ai "$2" "$1"
