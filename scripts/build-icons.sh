#!/usr/bin/env bash
# Rasterises public/favicon.svg into the PNG icons that cannot be SVG
# (iOS home screen, web app manifest). Needs ImageMagick (magick).
set -euo pipefail

public="$(dirname "$0")/../public"
for spec in apple-touch-icon:180 icon-192:192 icon-512:512; do
  name="${spec%%:*}"
  size="${spec##*:}"
  magick -background none -density 768 "$public/favicon.svg" -resize "${size}x${size}" -strip "$public/$name.png"
done
# iOS paints transparent pixels black and rounds the corners itself: give it an opaque square.
magick "$public/apple-touch-icon.png" -background '#1f5aa6' -flatten "$public/apple-touch-icon.png"
ls -lh "$public"/*.png
