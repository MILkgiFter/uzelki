#!/bin/sh
# Ключ подписи для Google Play — создаётся ОДИН раз: android/upload-key.jks (в git не попадает).
# Пароль вводишь сам (keytool спросит дважды). Придумай надёжный и сохрани в менеджере паролей.
# Ключ и пароль нужны для КАЖДОГО обновления игры — сделай копию файла (облако/флешка).
# Запуск из корня проекта: sh tools/make-upload-key.sh
set -e
cd "$(dirname "$0")/.."
. tools/env-android.sh
KEY=android/upload-key.jks
[ -f "$KEY" ] && { echo "Ключ уже есть: $KEY — второй не нужен"; exit 1; }
"$JAVA_HOME/bin/keytool" -genkeypair -v -keystore "$KEY" -storetype PKCS12 -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=MILkgiFter Games, O=MILkgiFter Games"
echo "Ключ создан: $KEY — сделай резервную копию файла и сохрани пароль."
