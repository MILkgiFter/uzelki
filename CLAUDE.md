# Проект: «Узелки» (головоломка с верёвками)

> Общие правила работы — в `~/.claude/CLAUDE.md`. Здесь только то, что про этот проект.

## Стек и команды
- Чистый JavaScript (ES-модули) + Canvas 2D + Vite, тесты на Vitest, Android через Capacitor. Без игровых движков.
- Экран: портрет 390×844 основной, десктоп 1280×800.
- `npm install` · запуск `npm run dev` → `http://localhost:5173` · сборка `npm run build` · тесты `npm test`
- Ролик: открыть `http://localhost:5173/?demo&level=9&lang=ru` (`hook=hard|big|heart|bomb` — зацепка, `gap` — пауза между ходами, мс), дождаться заголовка «DEMO: готово», затем `sh tools/make-video.sh <имя> [mute]` → `video/<имя>.mp4` (с музыкой игры).
- Заставка (логотип студии → «Узелки» с загрузкой) идёт при каждом запуске; `?nosplash` — без неё, в `?demo` её нет.
- Android: `sh tools/build-debug.sh` (APK), `sh tools/make-upload-key.sh` (ключ, один раз), `sh tools/build-release.sh` (AAB для Play). Нужен JDK 21. Иконка: открыть `/icon.html`, затем `sh tools/make-icons.sh`.
- Язык: по системе, в разработке `?lang=en`. Тексты — только через `tr()` из `src/i18n.js` (оба языка).
- Скриншоты для Play: кадры через `/__frames/shot-<lang>-<n>` (см. HISTORY), затем `python3 -I tools/make-store-shots.py`.
- Пульт звуков: `http://localhost:5173/soundboard.html`.

## Структура
`src/config.js` (все числа и цвета) · `src/level.js` (модель, генератор, логика, без DOM) · `src/render.js` (рисование) · `src/main.js` (ввод, состояние, экраны) · `tests/`

## Источники правды
`PLAN.md` → `SPEC.md` → `refs/` (референсы стиля). Журнал — `docs/HISTORY.md`.

## Переиспользование из «Стрелок»
Репозиторий `github.com/MILkgiFter/strelki`: реклама (`ads.js`), магазин, бустеры, серия дней, задания, ивенты, звук, i18n, скрипты сборки Android и сторов (`tools/`). Переносить на этапе 3, адаптируя, а не копируя вслепую.

## Выученные уроки
—
