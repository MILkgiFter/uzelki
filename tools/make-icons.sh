#!/bin/sh
# Иконка приложения: настоящие 3D-верёвки и кольца игры на тёплом золотом фоне с лучами.
# 1) npm run dev, открыть http://localhost:5173/icon.html, дождаться «ICON: готово» —
#    появится assets/icon/icon-ropes.png (верёвки и кольца на прозрачном фоне);
# 2) sh tools/make-icons.sh — раскладывает по всем размерам Android, магазину и вебу.
# Без внешних библиотек: SVG → PNG рисует встроенный в macOS QuickLook (qlmanage), размеры — sips.
set -e
cd "$(dirname "$0")/.."
SRC=assets/icon/icon-ropes.png
[ -f "$SRC" ] || { echo "Сначала открой /icon.html"; exit 1; }
TMP=$(mktemp -d)
RES=android/app/src/main/res
ROPES="data:image/png;base64,$(base64 -i "$SRC" | tr -d '\n')"

# 16 лучей от центра
RAYS=$(python3 -c "
import math
for i in range(16):
  a0=math.radians(i*22.5); a1=math.radians(i*22.5+11.25)
  print(f'<path d=\"M512 512 L{512+900*math.cos(a0):.0f} {512+900*math.sin(a0):.0f} L{512+900*math.cos(a1):.0f} {512+900*math.sin(a1):.0f} Z\"/>', end='')
")
DEFS='<radialGradient id="g" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#FFF0A8"/><stop offset="0.55" stop-color="#FFC83D"/><stop offset="1" stop-color="#F28A12"/></radialGradient><radialGradient id="v" cx="50%" cy="50%" r="50%"><stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7A3A00" stop-opacity="0.18"/></radialGradient>'
BG="<rect width=\"1024\" height=\"1024\" fill=\"url(#g)\"/><g fill=\"#FFFFFF\" opacity=\"0.13\">$RAYS</g><rect width=\"1024\" height=\"1024\" fill=\"url(#v)\"/>"

# compose <имя> <масштаб верёвок> <обрезка: none|rounded|circle>
compose() {
  clip=''; open=''; close=''
  [ "$3" = rounded ] && clip='<clipPath id="c"><rect width="1024" height="1024" rx="190"/></clipPath>'
  [ "$3" = circle ] && clip='<clipPath id="c"><circle cx="512" cy="512" r="512"/></clipPath>'
  [ -n "$clip" ] && { open='<g clip-path="url(#c)">'; close='</g>'; }
  printf '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>%s%s</defs>%s%s<g transform="translate(512 512) scale(%s) translate(-512 -512)"><image width="1024" height="1024" xlink:href="%s"/></g>%s</svg>\n' \
    "$DEFS" "$clip" "$open" "$BG" "$2" "$ROPES" "$close" > "$TMP/$1.svg"
  qlmanage -t -s 1024 -o "$TMP" "$TMP/$1.svg" >/dev/null 2>&1
}
compose full 0.9 none        # магазин, веб
compose legacy 0.9 rounded   # старые Android
compose round 0.78 circle    # круглая — кольца в углах не срезает
compose adaptive 0.62 none   # adaptive: лаунчер показывает центральные ~66% и сам обрезает по маске
printf '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"></svg>\n' > "$TMP/empty.svg"
qlmanage -t -s 1024 -o "$TMP" "$TMP/empty.svg" >/dev/null 2>&1

px() { sips -z "$2" "$2" "$TMP/$1.svg.png" --out "$3" >/dev/null; }
for d in mdpi:1 hdpi:1.5 xhdpi:2 xxhdpi:3 xxxhdpi:4; do
  name=${d%%:*}; k=${d##*:}
  s=$(echo "48*$k/1" | bc); f=$(echo "108*$k/1" | bc)
  px legacy "$s" "$RES/mipmap-$name/ic_launcher.png"
  px round "$s" "$RES/mipmap-$name/ic_launcher_round.png"
  # adaptive: вся картинка — задний слой, передний прозрачный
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
