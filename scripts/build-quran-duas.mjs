// Builds more duas by cutting them out of the bundled Quran text (nothing is typed by hand)
import fs from 'node:fs';

const read = (s) => JSON.parse(fs.readFileSync(new URL(`../data/quran/en.sahih/${s}.json`, import.meta.url), 'utf8'));
const skeleton = (w) =>
  w.replace(/\u0648\u0670/g, '').replace(/[^\u0621-\u064A\u0671]/g, '')
    .replace(/[\u0621-\u0627\u0671\u0640]/g, '').replace(/\u0649/g, '\u064A');

// [title, category, surah:ayah, first Arabic word, where the English starts, where the transliteration starts]
const LIST = [
  ['Accept Our Deeds', 'Family & Guidance', '2:127', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Make Us Submit to You', 'Family & Guidance', '2:128', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Patience and Firm Steps', 'Protection & Ease', '2:250', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Keep Our Hearts Guided', 'Family & Guidance', '3:8', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Forgive Us and Save Us from the Fire', 'Forgiveness', '3:16', 'ربنا', 'Our Lord', 'Rabbana'],
  ['For Good Children', 'Family & Guidance', '3:38', 'رب', 'My Lord', 'Rabbi'],
  ['Count Us among the Witnesses', 'Family & Guidance', '3:53', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Forgive Our Sins and Excesses', 'Forgiveness', '3:147', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Allah Is Sufficient for Us', 'Protection & Ease', '3:173', 'حسبنا', 'Sufficient', 'Hasbu'],
  ['Forgive Us and Remove Our Misdeeds', 'Forgiveness', '3:193', 'ربنا', 'Our Lord, so forgive', 'Rabbana faghfir'],
  ['Grant Us What You Promised', 'Forgiveness', '3:194', 'ربنا', 'Our Lord', 'Rabbana'],
  ['We Have Believed', 'Family & Guidance', '5:83', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Decide with Truth', 'Protection & Ease', '7:89', 'ربنا', 'Our Lord, decide', 'Rabbanaf'],
  ['Patience until the End', 'Protection & Ease', '7:126', 'ربنا', 'Our Lord, pour', 'Rabbana a', { last: true }],
  ['Protection from Asking without Knowledge', 'Forgiveness', '11:47', 'رب', 'My Lord', 'Rabbi'],
  ['Keep Me Establishing Prayer', 'Prayer & Mosque', '14:40', 'رب', 'My Lord', 'Rabbij'],
  ['Forgive Me, My Parents and the Believers', 'Forgiveness', '14:41', 'ربنا', 'Our Lord', 'Rabbanagh'],
  ['A Truthful Entrance and Exit', 'Travel', '17:80', 'رب', 'My Lord', 'Rabbi'],
  ['Mercy and Right Guidance', 'Protection & Ease', '18:10', 'ربنا', 'Our Lord', 'Rabbana'],
  ['In Times of Hardship or Illness', 'Protection & Ease', '21:83', 'أني', 'Indeed', 'annee'],
  ['For an Heir', 'Family & Guidance', '21:89', 'رب', 'My Lord', 'Rabbi'],
  ['A Blessed Place to Stay', 'Travel', '23:29', 'رب', 'My Lord', 'Rabbi'],
  ['Protection from the Whispers of Devils', 'Protection & Ease', '23:97', 'رب', 'My Lord', 'Rabbi'],
  ['Forgive and Have Mercy', 'Forgiveness', '23:118', 'رب', 'My Lord', 'Rabbigh'],
  ['Avert the Punishment of Hell', 'Forgiveness', '25:65', 'ربنا', 'Our Lord', 'Rabbanas'],
  ['Wisdom and Good Company', 'Family & Guidance', '26:83', 'رب', 'My Lord', 'Rabbi'],
  ['Gratitude for Blessings', 'Daily Life', '27:19', 'رب', 'My Lord', 'Rabbi'],
  ['I Have Wronged Myself', 'Forgiveness', '28:16', 'رب', 'My Lord', 'Rabbi', { words: 6, en: 'forgive me', tr: 'faghfir lee' }],
  ['In Need of Your Good', 'Daily Life', '28:24', 'رب', 'My Lord', 'Rabbi'],
  ['Help against Corruption', 'Protection & Ease', '29:30', 'رب', 'My Lord', 'Rabbin'],
  ['For a Righteous Child', 'Family & Guidance', '37:100', 'رب', 'My Lord', 'Rabbi'],
  ['For Brothers Who Came Before Us', 'Forgiveness', '59:10', 'ربنا', 'Our Lord', 'Rabbanagh'],
  ['We Rely upon You', 'Protection & Ease', '60:4', 'ربنا', 'Our Lord', 'Rabbana'],
  ['Perfect Our Light', 'Forgiveness', '66:8', 'ربنا', 'Our Lord, perfect', 'Rabbana'],
  ['Forgiveness for Parents and Believers', 'Forgiveness', '71:28', 'رب', 'My Lord', 'Rabbigh']
];

const out = LIST.map(([title, category, ref, first, enFrom, trFrom, stop = {}]) => {
  const [surah, ayah] = ref.split(':').map(Number);
  const v = read(surah).verses.find((x) => x.numberInSurah === ayah);
  const words = v.arabic.split(/\s+/);
  const starts = words.flatMap((w, i) => (skeleton(w) === skeleton(first) ? [i] : []));
  const start = (stop.last ? starts.at(-1) : starts[0]) ?? -1;
  const en = v.english.toLowerCase().indexOf(enFrom.toLowerCase());
  // the transliteration doubles long vowels
  const tr = v.transliteration.search(new RegExp(trFrom.replace(/a/g, 'a+').replace(/ /g, ' +'), 'i'));
  if (start < 0 || en < 0 || tr < 0) throw new Error(`${ref}: arabic ${start}, english ${en}, translit ${tr}: ${v.transliteration} | ${v.english}`);
  const clean = (t) => t.replace(/^["'\s]+|["'\s\]]+$/g, '').replace(/^./, (c) => c.toUpperCase());
  // some verses carry on with the story after the dua ends
  const upTo = (text, end) => (end ? text.slice(0, text.indexOf(end) + end.length) + '.' : text.replace(/,$/, '.'));
  return {
    id: `dua-q-${surah}-${ayah}`,
    title,
    category,
    arabic: words.slice(start, stop.words ? start + stop.words : undefined).join(' '),
    transliteration: upTo(clean(v.transliteration.slice(tr)), stop.tr),
    english: upTo(clean(v.english.slice(en).replace(/"/g, '')), stop.en),
    source: `Quran ${ref}`
  };
});

fs.writeFileSync(new URL('../js/data/duas-quran.js', import.meta.url),
  `// Generated by scripts/build-quran-duas.mjs\nexport const QURAN_DUAS = ${JSON.stringify(out, null, 1)};\n`);
for (const d of out) console.log(`${d.source} | ${d.english}`);
console.log(out.length, 'duas');
