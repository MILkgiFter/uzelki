#!/bin/sh
# Иконка приложения из настоящей 3D-сцены игры во все размеры Android + магазин + веб.
# 1) открыть http://localhost:5173/icon.html (npm run dev) и дождаться «ICON: готово» —
#    появятся assets/icon/icon-full.png (полная) и icon-adaptive.png (главное в центральных 66%);
# 2) sh tools/make-icons.sh
# Без внешних библиотек: SVG → PNG рисует встроенный в macOS QuickLook (qlmanage), размеры — sips.
set -e
cd "$(dirname "$0")/.."
SRC=assets/icon
[ -f "$SRC/icon-full.png" ] && [ -f "$SRC/icon-adaptive.png" ] || { echo "Сначала открой /icon.html"; exit 1; }
TMP=$(mktemp -d)
RES=android/app/src/main/res
FULL="data:image/png;base64,$(base64 -i "$SRC/icon-full.png" | tr -d '\n')"
ADAPT="data:image/png;base64,$(base64 -i "$SRC/icon-adaptive.png" | tr -d '\n')"

svg() { printf '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 1024 1024">%s</svg>\n' "$1" > "$TMP/$2.svg"; }
img="<image width=\"1024\" height=\"1024\" xlink:href=\"$FULL\"/>"
# скруглённая (старые Android) и круглая
svg "<defs><clipPath id=\"c\"><rect width=\"1024\" height=\"1024\" rx=\"190\"/></clipPath></defs><g clip-path=\"url(#c)\">$img</g>" legacy
# круглая — из уменьшенной сцены, чтобы кольца в углах не срезало
svg "<defs><clipPath id=\"c\"><circle cx=\"512\" cy=\"512\" r=\"512\"/></clipPath></defs><g clip-path=\"url(#c)\"><g transform=\"translate(512 512) scale(1.1) translate(-512 -512)\"><image width=\"1024\" height=\"1024\" xlink:href=\"$ADAPT\"/></g></g>" round
svg "" empty
for n in legacy round empty; do qlmanage -t -s 1024 -o "$TMP" "$TMP/$n.svg" >/dev/null 2>&1; done
cp "$SRC/icon-full.png" "$TMP/full.svg.png"
cp "$SRC/icon-adaptive.png" "$TMP/adaptive.svg.png"

px() { sips -z "$2" "$2" "$TMP/$1.svg.png" --out "$3" >/dev/null; }
for d in mdpi:1 hdpi:1.5 xhdpi:2 xxhdpi:3 xxxhdpi:4; do
  name=${d%%:*}; k=${d##*:}
  s=$(echo "48*$k/1" | bc); f=$(echo "108*$k/1" | bc)
  px legacy "$s" "$RES/mipmap-$name/ic_launcher.png"
  px round "$s" "$RES/mipmap-$name/ic_launcher_round.png"
  # adaptive: вся картинка — задний слой, передний прозрачный (лаунчер сам обрежет по своей маске)
  px adaptive "$f" "$RES/mipmap-$name/ic_launcher_background.png"
  px empty "$f" "$RES/mipmap-$name/ic_launcher_foreground.png"
done
for n in ic_launcher ic_launcher_round; do
  printf '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n' > "$RES/mipmap-anydpi-v26/$n.xml"
done

mkdir -p store public/icons
px full 512 store/icon-512.png
px full 512 public/icons/icon-512.png
px full 192 public/icons/icon-192.png
px full 180 public/icons/apple-touch-icon.png
rm -rf "$TMP"
echo "Иконки готовы: $RES/mipmap-*, store/icon-512.png, public/icons/"
