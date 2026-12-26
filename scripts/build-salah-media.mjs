// Lists the clips and photos in media/salah/{girl,boy} so the app can use them
import fs from 'node:fs';
import { SALAH_SHOTS, MEDIA_EXTENSIONS } from '../js/data/salah-shots.js';

const root = new URL('../media/salah/', import.meta.url);
const manifest = {};
for (const who of ['girl', 'boy']) {
  manifest[who] = {};
  const dir = new URL(`${who}/`, root);
  fs.mkdirSync(dir, { recursive: true });
  for (const file of fs.readdirSync(dir).sort()) {
    const [, shot, ext] = file.match(/^(.+)\.([^.]+)$/) || [];
    if (!SALAH_SHOTS[shot] || !MEDIA_EXTENSIONS.includes(ext.toLowerCase())) {
      console.log(`Skipped ${who}/${file}: name it like ruku.mp4`);
      continue;
    }
    manifest[who][shot] ??= file; // a video sorts after jpg, so prefer it explicitly
    if (/^(mp4|webm)$/i.test(ext)) manifest[who][shot] = file;
  }
  const missing = Object.keys(SALAH_SHOTS).filter((s) => !manifest[who][s]);
  console.log(`${who}: ${Object.keys(manifest[who]).length} found${missing.length ? `, still drawn: ${missing.join(', ')}` : ''}`);
}
fs.writeFileSync(new URL('manifest.json', root), JSON.stringify(manifest, null, 2));
