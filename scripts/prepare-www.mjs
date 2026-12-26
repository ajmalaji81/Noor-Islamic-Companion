// Copies the web app (including bundled Quran data) into www/ for Capacitor
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');
const { APP_SURAHS } = await import('../js/quran-store.js');
await fs.rm(www, { recursive: true, force: true });
await fs.mkdir(www, { recursive: true });
for (const f of ['index.html', 'manifest.json', 'css', 'js', 'icons', 'data', 'audio', 'media']) {
  await fs.cp(path.join(root, f), path.join(www, f), {
    recursive: true,
    // Recitations are downloaded inside the app; only the short surahs ship with it
    filter: (src) => {
      const m = src.replace(/\\/g, '/').match(/\/audio\/quran\/(\d+)\.mp3$/);
      return !m || APP_SURAHS.includes(Number(m[1]));
    }
  });
}
await import('./setup-android-native.mjs');
console.log('www ready');
