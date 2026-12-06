#!/bin/sh
# Подписанный APK для RuStore: веб-сборка в режиме rustore (без покупок, реклама Яндекса) → android → APK.
# Пароль ключа спрашивается скрытым вводом и живёт только в этом процессе. Запуск из корня: sh tools/build-rustore.sh
# После сборки веб-часть android возвращается к обычной (Google Play), чтобы не перепутать.
set -e
cd "$(dirname "$0")/.."
. tools/env-android.sh
[ -f android/upload-key.jks ] || { echo "Нет ключа: сначала sh tools/make-upload-key.sh"; exit 1; }
printf 'Пароль ключа подписи: '
stty -echo; read -r UZELKI_KEY_PASS; stty echo; echo
export UZELKI_KEY_PASS
# что бы ни упало — вернуть в android обычную (Google Play) веб-сборку
restore() { npm run build >/dev/null && npx cap sync android >/dev/null; }
trap restore EXIT
npx vite build --mode rustore
npx cap sync android
(cd android && ./gradlew assembleRelease -q) || { unset UZELKI_KEY_PASS; echo "gradle упал (неверный пароль?)"; exit 1; }
unset UZELKI_KEY_PASS
mkdir -p store/rustore
cp android/app/build/outputs/apk/release/app-release.apk store/rustore/uzelki-rustore.apk
echo "APK для RuStore: store/rustore/uzelki-rustore.apk ($(du -h store/rustore/uzelki-rustore.apk | cut -f1))"
