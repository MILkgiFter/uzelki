#!/bin/sh
# Отладочный APK для эмулятора/телефона: веб-сборка → android → app-debug.apk. Запуск: sh tools/build-debug.sh
set -e
cd "$(dirname "$0")/.."
. tools/env-android.sh
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug -q)
echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"
