// Copies the Omar Sharif Tamil of every dua and quote that is a whole Quran verse into
// js/data/ta-verses.js, unchanged as QuranEnc's terms require
import fs from 'node:fs';
import { DUAS } from '../js/data/duas.js';
import { INSPIRATION_QUOTES } from '../js/data/quotes.js';

const root = new URL('../', import.meta.url);
const letters = (s) => s.replace(/[^\u0621-\u064A]/g, '');
const out = {};
for (const item of [...DUAS, ...INSPIRATION_QUOTES]) {
  const m = item.source.match(/^Quran (\d+):(\d+)$/);
  if (!m || !item.arabic) continue;
  const surah = JSON.parse(fs.readFileSync(new URL(`data/quran/ta.omar/${m[1]}.json`, root), 'utf8'));
  const verse = surah.verses.find((v) => v.numberInSurah === Number(m[2]));
  if (letters(item.arabic).length / letters(verse.arabic).length > 0.9) out[item.id] = verse.english;
}
for (const [id, n] of [['salah-fatiha', 1], ['salah-ikhlas', 112]]) {
  const surah = JSON.parse(fs.readFileSync(new URL(`data/quran/ta.omar/${n}.json`, root), 'utf8'));
  out[id] = surah.verses.map((v) => v.english).join(' ');
}
fs.writeFileSync(new URL('js/data/ta-verses.js', root),
  `// Made by scripts/build-tamil-verses.mjs - do not edit (QuranEnc.com, Omar Sharif)\nexport const TA_VERSES = ${JSON.stringify(out, null, 1)};\n`);
console.log(Object.keys(out).length, 'whole verses');
