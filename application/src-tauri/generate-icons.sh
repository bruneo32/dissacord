#!/bin/bash

## Generate all icons in all folders from source:
## /cherami.svg
## require: apt install imagemagick

SRCSVG="../cherami.svg"

# Copy to assets folder
cp -vf "$SRCSVG" "../src/assets/images/icon.svg"

_convert() {
    echo $1
    # Convert the original SVG to a specific size/format
    convert -strip -quality 100 -background none -density 600 -colorspace sRGB -type TrueColorAlpha -depth 8 -filter Sinc \
            -define png:compression-filter=2 -define png:compression-level=9 -define png:compression-strategy=1 \
            ${@:2} "$SRCSVG" "$1"
}

DEST="icons"
mkdir -p "$DEST"

# Convert self SVG to a WEBP for the frontend
_convert "../src/assets/images/icon.webp" -resize 500x500
cp -f "../src/assets/images/icon.webp" "$DEST/icon.png"

# Generate SquareXLogo PNGs
SIZES=(30 44 71 89 107 142 150 284 310)
for SIZE in "${SIZES[@]}"; do
    _convert "$DEST/Square${SIZE}x${SIZE}Logo.png" -resize ${SIZE}x${SIZE}
done

# Custom PNG filenames
_convert "$DEST/32x32.png" -resize 32x32
_convert "$DEST/128x128.png" -resize 128x128
_convert "$DEST/128x128@2x.png" -resize 256x256
_convert "$DEST/StoreLogo.png" -resize 50x50

# Generate .ico for Windows
_convert "$DEST/icon.ico" -define icon:auto-resize=16,48,32,64,96,128,192,256 -compress zip

# Generate Android icons
DEST="gen/android/app/src/main/res/"
mkdir -p "$DEST"

_convert "$DEST/mipmap-hdpi/ic_launcher_foreground.png" -resize 162x162
_convert "$DEST/mipmap-hdpi/ic_launcher.png" -resize 49x49
cp -f "$DEST/mipmap-hdpi/ic_launcher.png" "$DEST/mipmap-hdpi/ic_launcher_round.png"

_convert "$DEST/mipmap-mdpi/ic_launcher_foreground.png" -resize 108x108
_convert "$DEST/mipmap-mdpi/ic_launcher.png" -resize 48x48
cp -f "$DEST/mipmap-mdpi/ic_launcher.png" "$DEST/mipmap-mdpi/ic_launcher_round.png"

_convert "$DEST/mipmap-xhdpi/ic_launcher_foreground.png" -resize 216x216
_convert "$DEST/mipmap-xhdpi/ic_launcher.png" -resize 96x96
cp -f "$DEST/mipmap-xhdpi/ic_launcher.png" "$DEST/mipmap-xhdpi/ic_launcher_round.png"

_convert "$DEST/mipmap-xxhdpi/ic_launcher_foreground.png" -resize 324x324
_convert "$DEST/mipmap-xxhdpi/ic_launcher.png" -resize 144x144
cp -f "$DEST/mipmap-xxhdpi/ic_launcher.png" "$DEST/mipmap-xxhdpi/ic_launcher_round.png"

_convert "$DEST/mipmap-xxxhdpi/ic_launcher_foreground.png" -resize 432x432
_convert "$DEST/mipmap-xxxhdpi/ic_launcher.png" -resize 192x192
cp -f "$DEST/mipmap-xxxhdpi/ic_launcher.png" "$DEST/mipmap-xxxhdpi/ic_launcher_round.png"
