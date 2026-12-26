// Copies the web app (including bundled Quran data) into www/ for Capacitor
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');
await fs.rm(www, { recursive: true, force: true });
await fs.mkdir(www, { recursive: true });
for (const f of ['index.html', 'manifest.json', 'css', 'js', 'icons', 'data', 'audio', 'media']) {
  await fs.cp(path.join(root, f), path.join(www, f), { recursive: true });
}
console.log('www ready');
