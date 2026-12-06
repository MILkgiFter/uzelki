# Промпты для нейросетей (картинки)

Сгенерированный файл положить в `assets/incoming/` (или кинуть в чат). Дальше я обрезаю, убираю фон, ужимаю в webp и вставляю.

## Маскот студии MILkgiFter Games (заставка)

Где: заставка при запуске, сцена студии, на жёлто-оранжевом фоне с лучами, на экране ~230 px.
Лучше всего: ChatGPT (картинки) — он умеет прозрачный фон. Midjourney — с зелёным фоном (вариант 2), фон я вырежу сам.

**Промпт (вариант 1, прозрачный фон):**

```
A cute 3D cartoon mascot character: a small milk carton, game asset, full body, centered, 3/4 front view.
Soft rounded chubby carton shape, smooth matte vinyl toy / clay look, Pixar-style 3D render, soft studio lighting, gentle ambient occlusion.
Carton body is white on top with a light sky-blue wavy "milk" band around the bottom; light sky-blue gable roof with a white folded top fin; a light-blue bendy straw sticking out of the roof.
Face on the front: big glossy black eyes with white highlights, soft pink blush cheeks, open happy smile with a small pink tongue.
Tiny light-blue mitten arms — the right arm raised and waving hello, the left arm relaxed; short stubby light-blue legs.
A small red gift ribbon bow on the top corner of the roof.
Friendly, joyful, premium mobile game quality.
Transparent background, PNG, 1024x1024, no text, no logo, no watermark, no ground shadow, no frame.
```

**Вариант 2 (если нет прозрачного фона, напр. Midjourney):** тот же текст, но последнюю строку заменить на:

```
Plain solid flat bright green background (#00B140), evenly lit, no gradient, 1024x1024, no text, no logo, no watermark, no ground shadow, no frame. --ar 1:1
```

Сгенерировать 3–4 штуки и выбрать одну, где: всё тело целиком в кадре, руки и ножки не обрезаны, трубочка и бантик видны.
