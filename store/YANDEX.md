# «Узелки» в Яндекс Играх — тексты страницы

Игра: ID 666760 в консоли. Картинки: иконка `store/play-upload/icon-512.png`, обложки `store/yandex/cover-{ru,en}.png` (800×470, не в git: ffmpeg из `store/play-upload/banners/feature-*.png` с размытым фоном), скриншоты `store/shots-raw/shot-yd-*.png`, вертикальное видео `video/ru-1-classic.mp4` / `video/en-1-classic.mp4`.

## Русский

**Название (до 50):** Узелки: распутай верёвки

**Описание для SEO (до 160):** Головоломка с верёвками: перетаскивай концы и распутывай узлы. Сотни уровней, испытание дня, бустеры. Играй бесплатно онлайн!

**Короткое описание (до 70):** Перетаскивай концы верёвок и распутай все узлы

**Об игре (до 1000):**
На доске натянуты разноцветные верёвки — и они безнадёжно перепутались. Перетащи конец верёвки на свободную лунку: как только верёвка ни с кем не пересекается, она слетает с доски и наматывается на катушку своего цвета.

Правила понятны за пару секунд, но каждый уровень заставляет подумать: какую верёвку снять первой и куда переставить кольцо, чтобы не затянуть узел ещё сильнее?

• Бесконечные уровни — от трёх верёвок до огромных досок с 18 верёвками
• Новые механики: камни, замки на кольцах, бомбы с фитилём, цветные лунки
• Сложный уровень каждые 10 — ходов впритык, двойная награда
• Доски-фигуры: сердце, ромб, крест, кольцо
• Испытание дня и звёзды за каждый уровень
• Бустеры: отмена хода, +1 место в буфере, ножницы
• Без таймера — играй в своём темпе

**Как играть (до 1000):**
Перетаскивай конец верёвки (кольцо) на свободную лунку. Верёвка, которая ни с кем не пересекается, сама слетает с доски на катушку своего цвета. Если подходящей катушки нет, верёвка ждёт в буфере — следи, чтобы он не переполнился. Распутай все верёвки, пока не кончились ходы. Застрял — используй бустеры: отмену хода, дополнительное место в буфере или ножницы.

## English

**Title:** Knots: Untangle Rope Puzzle

**SEO description:** Rope puzzle: drag the ends and untangle every knot. Hundreds of levels, daily challenge and boosters. Play free online!

**Short description:** Drag rope ends and untangle every knot

**About:**
Colorful ropes are stretched across the board — and they're hopelessly tangled. Drag a rope end to a free hole: as soon as a rope crosses nothing, it flies off the board and winds onto a spool of its color.

The rules click in seconds, but every level makes you think: which rope goes first, and where do you move a ring so the knot doesn't get even tighter?

• Endless levels — from three ropes to huge boards with 18 ropes
• New mechanics: stones, locked rings, bombs with a fuse, color holes
• A hard level every 10 — just enough moves, double reward
• Shaped boards: heart, diamond, cross, ring
• Daily Challenge and stars on every level
• Boosters: undo, +1 buffer slot, scissors
• No timer — play at your own pace

**How to play:**
Drag a rope end (a ring) to a free hole. A rope that crosses nothing flies off the board onto a spool of its color. If there is no matching spool, the rope waits in the buffer — don't let it overflow. Untangle all ropes before you run out of moves. Stuck? Use boosters: undo, an extra buffer slot or scissors.

## Общие поля
- Платформы: компьютер, телефон, планшет. Ориентация: любая. Языки: русский, английский.
- Возраст: 0+. Категория: головоломки. Облачные сохранения: нет (прогресс в браузере).
- Ключевые слова: верёвки, узлы, распутать, головоломка, логика

## Покупки (консоль Яндекс Игр → «Покупки в игре»)
Id должны совпадать с кодом (`src/config.js` → `products`), цены в янах (1 ян ≈ 1 ₽). Код сам берёт цены из каталога Яндекса,
выдаёт невыданные покупки при запуске и «гасит» расходуемые (`consumePurchase`).

| id | Название (ru / en) | Цена, ян | Тип |
|---|---|---|---|
| starter_pack | Стартовый набор / Starter Pack | 199 | разовая |
| starter_offer | Стартовый набор −50% / Starter Pack −50% | 99 | разовая |
| no_ads | Без рекламы / No Ads | 149 | разовая |
| coins_small | Горсть монет / Handful of Coins | 79 | расходуемая |
| coins_big | Мешок монет / Bag of Coins | 299 | расходуемая |
| coins_huge | Сундук монет / Chest of Coins | 599 | расходуемая |
| piggy_bank | Копилка / Piggy Bank | 149 | расходуемая (выдаёт накопленное) |

Иконки товаров: 128×128 из `store/play-upload/` (или кадры магазина). Платежи включаются после модерации игры; нужен договор с Яндексом (в консоли «Монетизация»).
