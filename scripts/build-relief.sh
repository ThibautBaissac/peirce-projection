#!/usr/bin/env bash
# Rebuilds src/assets/relief.webp from Natural Earth's cross-blended hypsometric raster
# (public domain): https://www.naturalearthdata.com/downloads/50m-raster-data/
#
#   scripts/build-relief.sh path/to/HYP_50M_SR_W.tif
#
# Needs ImageMagick (magick) and libwebp (cwebp).
set -euo pipefail

source_tif="${1:?usage: $0 path/to/HYP_50M_SR_W.tif}"
out="$(dirname "$0")/../src/assets/relief.webp"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Equirectangular, 2:1, power-of-two side: the largest texture most GPUs accept.
magick "$source_tif" -filter Lanczos -resize '8192x4096!' -strip "png24:$tmp/relief.png"
cwebp -quiet -q 85 -m 6 "$tmp/relief.png" -o "$out"
ls -lh "$out"
