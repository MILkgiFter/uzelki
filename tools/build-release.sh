#!/bin/sh
# Подписанная сборка для Google Play: веб-сборка → android → app-release.aab.
# Пароль ключа спрашивается скрытым вводом и живёт только в этом процессе, на диск не пишется.
# Запуск из корня проекта: sh tools/build-release.sh
set -e
cd "$(dirname "$0")/.."
. tools/env-android.sh
[ -f android/upload-key.jks ] || { echo "Нет ключа: сначала sh tools/make-upload-key.sh"; exit 1; }
if grep -qE '^\s*testing:\s*true' src/config.js; then
  echo "ВНИМАНИЕ: CFG.ads.admob.testing = true — в сборке тестовая реклама (без дохода). Для выпуска поставь testing: false и свои id."
fi
if grep -q '3940256099942544' android/app/src/main/res/values/strings.xml; then
  echo "ВНИМАНИЕ: в strings.xml тестовый admob_app_id — для выпуска нужен id своего приложения из AdMob."
fi
printf 'Пароль ключа подписи: '
stty -echo; read -r UZELKI_KEY_PASS; stty echo; echo
export UZELKI_KEY_PASS
npm run build
npx cap sync android
(cd android && ./gradlew bundleRelease -q) || { unset UZELKI_KEY_PASS; echo "gradle упал (неверный пароль?)"; exit 1; }
unset UZELKI_KEY_PASS
AAB=android/app/build/outputs/bundle/release/app-release.aab
echo "AAB готов: $AAB ($(du -h "$AAB" | cut -f1))"
