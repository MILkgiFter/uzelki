// Точка входа сборки для CrazyGames (vite.config.js подменяет main.js на этот файл): сначала их SDK
// и хранилище прогресса, потом игра. Остальные сборки грузят main.js напрямую.
import { initPortal, useCrazyData } from './portal.js';

initPortal()
  .then(useCrazyData)
  .finally(() => import('./main.js'));
