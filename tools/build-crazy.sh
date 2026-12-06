#!/bin/sh
# Архив для CrazyGames: сборка с их SDK (src/portal.js, вход src/boot.js) → store/crazy/uzelki-crazy.zip.
# Загрузить в developer.crazygames.com → Submit game → HTML5 (index.html в корне архива).
set -e
cd "$(dirname "$0")/.."
npm run build:crazy
mkdir -p store/crazy
rm -f store/crazy/uzelki-crazy.zip
(cd dist-crazy && zip -qr ../store/crazy/uzelki-crazy.zip . -x '.DS_Store')
echo "Готово: store/crazy/uzelki-crazy.zip ($(du -h store/crazy/uzelki-crazy.zip | cut -f1))"
