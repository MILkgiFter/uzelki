#!/bin/sh
# Архив для Яндекс Игр: веб-сборка → store/yandex/uzelki-yandex.zip (index.html в корне архива).
# Загрузить в консоли разработчика Яндекс Игр (Черновик → Файлы игры). SDK (/sdk.js) Яндекс отдаёт сам.
set -e
cd "$(dirname "$0")/.."
npm run build
mkdir -p store/yandex
rm -f store/yandex/uzelki-yandex.zip
(cd dist && zip -qr ../store/yandex/uzelki-yandex.zip . -x '.DS_Store')
echo "Готово: store/yandex/uzelki-yandex.zip ($(du -h store/yandex/uzelki-yandex.zip | cut -f1))"
