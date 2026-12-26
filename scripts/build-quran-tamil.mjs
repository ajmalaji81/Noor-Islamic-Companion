// Downloads the Tamil translation (Omar Sharif, abridged) from QuranEnc.com, unmodified.
// Their terms: no changes to the content, name the source, show the version, keep up to date.
// Run again to pick up a newer version.
import fs from 'node:fs/promises';

const KEY = 'tamil_omar_brief';
const API = 'https://quranenc.com/api/v1';
const get = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'quran-app-build' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

const info = (await get(`${API}/translations/list/ta`)).translations.find((t) => t.key === KEY);
await fs.mkdir('data/quran/ta.omar', { recursive: true });
let total = 0;
for (let n = 1; n <= 114; n++) {
  const base = JSON.parse(await fs.readFile(`data/quran/en.sahih/${n}.json`, 'utf8'));
  const { result } = await get(`${API}/translation/sura/${KEY}/${n}`);
  if (result.length !== base.verses.length) throw new Error(`surah ${n}: verse count differs`);
  const verses = base.verses.map((v, i) => {
    const t = result[i];
    if (Number(t.aya) !== v.numberInSurah || !t.translation.trim()) throw new Error(`surah ${n}: verse ${v.numberInSurah} is wrong`);
    total++;
    // "english" is the field the reader shows as the translation
    return { ...v, english: t.translation.trim(), ...(t.footnotes ? { footnotes: t.footnotes.trim() } : {}) };
  });
  await fs.writeFile(`data/quran/ta.omar/${n}.json`, JSON.stringify({ number: n, edition: 'ta.omar', verses }));
}
await fs.writeFile('js/data/tamil-source.js', `// Written by scripts/build-quran-tamil.mjs\nexport const TAMIL_VERSION = '${info.version}';\n`);
console.log(total, 'verses, version', info.version);
