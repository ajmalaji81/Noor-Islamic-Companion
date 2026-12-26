// Downloads Alafasy chapter recitations (+ word timings) and the Adhan files into the app
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const qdir = path.join(root, 'audio', 'quran');
const tdir = path.join(root, 'data', 'timings');
const adir = path.join(root, 'audio', 'adhan');
await Promise.all([qdir, tdir, adir].map((d) => fs.mkdir(d, { recursive: true })));

async function download(url, file) {
  try { if ((await fs.stat(file)).size > 1000) return; } catch {}
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (e) {
      if (attempt === 4) throw new Error(`${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

for (const n of ['a1', 'a4']) await download(`https://cdn.aladhan.com/audio/adhans/${n}.mp3`, path.join(adir, `${n}.mp3`));

const queue = Array.from({ length: 114 }, (_, i) => i + 1);
let done = 0;
async function worker() {
  while (queue.length) {
    const n = queue.shift();
    const res = await fetch(`https://api.quran.com/api/v4/chapter_recitations/7/${n}?segments=true`);
    if (!res.ok) throw new Error(`timings ${n}: HTTP ${res.status}`);
    const json = await res.json();
    const af = json.audio_file;
    await download(af.audio_url, path.join(qdir, `${n}.mp3`));
    af.audio_url = `audio/quran/${n}.mp3`;
    await fs.writeFile(path.join(tdir, `${n}.json`), JSON.stringify({ audio_file: af }));
    if (++done % 10 === 0) console.log(done, '/ 114');
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
console.log('audio done');
