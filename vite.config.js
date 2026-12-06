import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Только для разработки: принимает кадры ролика из src/demo.js и кладёт в video/frames/
function frameSink() {
  const dir = path.resolve('video/frames');
  return {
    name: 'frame-sink',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__frames', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        const name = req.url.replace(/^\//, '');
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          if (name === 'start') {
            fs.rmSync(dir, { recursive: true, force: true });
            fs.mkdirSync(dir, { recursive: true });
          } else if (name === 'done') {
            fs.writeFileSync(path.join(dir, 'done.json'), Buffer.concat(chunks));
          } else if (/^shot-[a-z0-9-]+$/.test(name)) {
            // сырой скриншот для стора → store/shots-raw/<name>.png
            fs.mkdirSync('store/shots-raw', { recursive: true });
            fs.writeFileSync(path.join('store/shots-raw', name + '.png'), Buffer.concat(chunks));
          } else if (/^icon-[a-z]+$/.test(name)) {
            // кадр для иконки приложения (icon.html) → assets/icon/<name>.png
            fs.mkdirSync('assets/icon', { recursive: true });
            fs.writeFileSync(path.join('assets/icon', name + '.png'), Buffer.concat(chunks));
          } else if (/^cover-[a-z0-9-]+$/.test(name)) {
            // обложка для веб-площадок (cover.html) → store/covers/<name>.png
            fs.mkdirSync('store/covers', { recursive: true });
            fs.writeFileSync(path.join('store/covers', name + '.png'), Buffer.concat(chunks));
          } else if (/^cap-[a-z0-9-]+$/.test(name)) {
            // надпись для ролика (прозрачный PNG поверх кадров) → video/frames/<name>.png
            fs.writeFileSync(path.join(dir, name + '.png'), Buffer.concat(chunks));
          } else if (/^\d+$/.test(name)) {
            fs.writeFileSync(path.join(dir, name.padStart(5, '0') + '.jpg'), Buffer.concat(chunks));
          } else {
            res.statusCode = 400;
            return res.end();
          }
          res.end('ok');
        });
      });
    },
  };
}

// Сборка для CrazyGames: `npm run build:crazy` → dist-crazy/ (__PORTAL__ = 'crazy').
// Вход — src/boot.js (сначала их SDK и хранилище прогресса, потом игра); язык по умолчанию английский
// (требование CrazyGames, русский — в настройках); AdMob заменён пустышкой —
// порталы разрешают только свою рекламу. Обычная сборка и Яндекс — как раньше (__PORTAL__ = '').
const NATIVE = ['@capacitor-community/admob', '@capacitor-firebase/analytics', '@capacitor/local-notifications'];
const stub = path.resolve('src/native-stub.js');
// JS-SDK Firebase не нужен ни в одной сборке (аналитика только нативная) — src/firebase-stub.js
const FIREBASE_WEB = { 'firebase/analytics': path.resolve('src/firebase-stub.js'), 'firebase/app': path.resolve('src/firebase-stub.js') };

export default defineConfig(({ mode }) => {
  const crazy = mode === 'crazy';
  // rustore — Android-сборка для RuStore: без покупок (RuStore платит только ИП/юрлицам), реклама Яндекса (src/shop.js, src/ads.js)
  const rustore = mode === 'rustore';
  return {
    base: './', // относительные пути — сборка работает и на GitHub Pages (/uzelki/), и в Capacitor
    define: { __PORTAL__: JSON.stringify(crazy ? 'crazy' : rustore ? 'rustore' : '') },
    resolve: { alias: { ...FIREBASE_WEB, ...(crazy ? Object.fromEntries(NATIVE.map((m) => [m, stub])) : {}) } },
    build: { outDir: crazy ? 'dist-crazy' : 'dist' },
    plugins: [
      frameSink(),
      ...(crazy ? [{ name: 'crazy-boot', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.js', '/src/boot.js').replace("(q || saved || navigator.language || 'ru')", "(q || saved || 'en')") } }] : []),
    ],
    // генератор уровней в тестах считает долго, особенно когда параллельно идёт сборка Android
    test: { testTimeout: 20000 },
    // кадры ролика и картинки иконки пишутся в проект — не перезагружать из-за них страницу
    server: { watch: { ignored: ['**/video/**', '**/assets/icon/*.png', '**/store/**'] } },
  };
});
