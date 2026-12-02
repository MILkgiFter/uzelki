#!/bin/sh
# Иконка приложения из assets/icon/fg.svg (передний слой) во все размеры Android + магазин + веб.
# Без внешних библиотек: SVG → PNG рисует встроенный в macOS QuickLook (qlmanage), размеры — sips.
# Запуск из корня проекта: sh tools/make-icons.sh
set -e
cd "$(dirname "$0")/.."
BG='#FFD27A'      # фон иконки (тёплый жёлтый)
BAND='#F7BE55'    # нижняя полоса фона — «тень ступенькой», как в интерфейсе
SRC=assets/icon
TMP=$(mktemp -d)
RES=android/app/src/main/res

body=$(sed -e '1d' -e '$d' "$SRC/fg.svg")   # содержимое без <svg ...> и </svg>
svg() { printf '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">%s</svg>\n' "$1" > "$TMP/$2.svg"; }
bg="<rect width=\"1024\" height=\"1024\" fill=\"$BG\"/><rect y=\"780\" width=\"1024\" height=\"244\" fill=\"$BAND\"/>"

# полная квадратная (магазин), со скруглением (старые Android), круглая; передний слой adaptive — уменьшен,
# чтобы кольца не срезала круглая маска лаунчера (видимая зона — центральные 66%)
svg "$bg$body" full
svg "<defs><clipPath id=\"c\"><rect width=\"1024\" height=\"1024\" rx=\"190\"/></clipPath></defs><g clip-path=\"url(#c)\">$bg$body</g>" legacy
svg "<defs><clipPath id=\"c\"><circle cx=\"512\" cy=\"512\" r=\"512\"/></clipPath></defs><g clip-path=\"url(#c)\">$bg<g transform=\"translate(512 512) scale(0.86) translate(-512 -512)\">$body</g></g>" round
svg "<g transform=\"translate(512 512) scale(0.74) translate(-512 -512)\">$body</g>" fore

for n in full legacy round fore; do qlmanage -t -s 1024 -o "$TMP" "$TMP/$n.svg" >/dev/null 2>&1; done

px() { sips -z "$2" "$2" "$TMP/$1.svg.png" --out "$3" >/dev/null; }
for d in mdpi:1 hdpi:1.5 xhdpi:2 xxhdpi:3 xxxhdpi:4; do
  name=${d%%:*}; k=${d##*:}
  s=$(echo "48*$k/1" | bc); f=$(echo "108*$k/1" | bc)
  px legacy "$s" "$RES/mipmap-$name/ic_launcher.png"
  px round "$s" "$RES/mipmap-$name/ic_launcher_round.png"
  px fore "$f" "$RES/mipmap-$name/ic_launcher_foreground.png"
done
printf '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">%s</color>\n</resources>\n' "$BG" > "$RES/values/ic_launcher_background.xml"

mkdir -p store public/icons
px full 512 store/icon-512.png
px full 512 public/icons/icon-512.png
px full 192 public/icons/icon-192.png
px full 180 public/icons/apple-touch-icon.png
rm -rf "$TMP"
echo "Иконки готовы: $RES/mipmap-*, store/icon-512.png, public/icons/"
