// Downloads the full Quran (Arabic + 4 English translations + transliteration)
// and writes one JSON per Surah per edition to data/quran/<edition>/<n>.json
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDITIONS = ['en.sahih', 'en.asad', 'en.yusufali', 'en.pickthall'];

async function getEdition(id) {
  const res = await fetch(`https://api.alquran.cloud/v1/quran/${id}`);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200) throw new Error(`${id}: bad response`);
  return json.data.surahs;
}

const arabic = await getEdition('quran-uthmani');
const translit = await getEdition('en.transliteration');
for (const ed of EDITIONS) {
  const eng = await getEdition(ed);
  const dir = path.join(root, 'data', 'quran', ed);
  await fs.mkdir(dir, { recursive: true });
  for (let i = 0; i < 114; i++) {
    const verses = arabic[i].ayahs.map((a, idx) => ({
      numberInSurah: a.numberInSurah,
      globalNumber: a.number,
      juz: a.juz,
      page: a.page,
      arabic: a.text,
      english: eng[i].ayahs[idx]?.text || '',
      transliteration: translit[i].ayahs[idx]?.text || ''
    }));
    await fs.writeFile(path.join(dir, `${i + 1}.json`), JSON.stringify({ number: i + 1, edition: ed, verses }));
  }
  console.log('wrote', ed);
}
