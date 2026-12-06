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

export default defineConfig({
  base: './', // относительные пути — сборка работает и на GitHub Pages (/uzelki/), и в Capacitor
  plugins: [frameSink()],
  // кадры ролика и картинки иконки пишутся в проект — не перезагружать из-за них страницу
  server: { watch: { ignored: ['**/video/**', '**/assets/icon/*.png', '**/store/**'] } },
});
