# Общие настройки для сборки Android (подключается из других скриптов: . tools/env-android.sh)
# Capacitor 8 требует JDK 21 — берём установленный Temurin 21
JDK21=$(/usr/libexec/java_home -v 21 2>/dev/null || true)
[ -z "$JDK21" ] && JDK21=$(ls -d "$HOME"/Library/Java/JavaVirtualMachines/jdk-21*/Contents/Home 2>/dev/null | head -1)
[ -z "$JDK21" ] && { echo "Нет JDK 21 (нужен для Capacitor 8)"; exit 1; }
export JAVA_HOME="$JDK21"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
