// Arabic written out in Tamil letters, worked out from the vowel marks. It is a reading aid:
// Tamil cannot show every Arabic sound, so the recitation remains the guide.

const CONSONANTS = {
  'ب': 'ப', 'ت': 'த', 'ث': 'ஸ', 'ج': 'ஜ', 'ح': 'ஹ', 'خ': 'ஃக', 'د': 'த', 'ذ': 'த', 'ر': 'ர', 'ز': 'ஸ',
  'س': 'ஸ', 'ش': 'ஷ', 'ص': 'ஸ', 'ض': 'ள', 'ط': 'த', 'ظ': 'ள', 'غ': 'ஃக', 'ف': 'ஃப', 'ق': 'க', 'ك': 'க',
  'ل': 'ல', 'م': 'ம', 'ن': 'ன', 'ه': 'ஹ', 'و': 'வ', 'ي': 'ய', 'ی': 'ய', 'ة': 'த'
};
// hamza and ayn carry the vowel themselves
const CARRIERS = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'ع']);
const LETTER_NAMES = {
  'ا': 'அலிஃப்', 'ل': 'லாம்', 'م': 'மீம்', 'ص': 'ஸாத்', 'ر': 'ரா', 'ك': 'காஃப்', 'ه': 'ஹா', 'ي': 'யா',
  'ع': 'ஐன்', 'ط': 'தா', 'س': 'ஸீன்', 'ح': 'ஹா', 'ق': 'காஃப்', 'ن': 'நூன்'
};
const SIGNS = { a: '', aa: 'ா', i: 'ி', ii: 'ீ', u: 'ு', uu: 'ூ', ai: 'ை', au: 'ௌ' };
const ALONE = { a: 'அ', aa: 'ஆ', i: 'இ', ii: 'ஈ', u: 'உ', uu: 'ஊ', ai: 'ஐ', au: 'ஔ' };

const MARK = /[\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F2]/;
const VOWELLED = /[\u064B-\u0652\u0670\u06E1]/;

/** Splits a word into letters, each with the marks written on it */
function letters(word) {
  const list = [];
  for (const ch of word.replace(/\u0640/g, '').normalize('NFC')) {
    if (MARK.test(ch)) {
      const last = list.at(-1);
      // a small hamza, waw or ya written on its own is a letter or a long vowel
      if (ch === '\u0654' || ch === '\u0655') {
        if (last && 'اوىي'.includes(last.ch)) last.ch = 'أ';
        else list.push({ ch: 'ء', marks: '' });
      } else if (last) last.marks += ch;
    } else if (ch === 'آ') {
      // after "a" it only draws the vowel out; otherwise it is a hamza with a long "a"
      if (list.at(-1)?.marks.includes('\u064E')) list.push({ ch: 'ا', marks: '' });
      else list.push({ ch: 'أ', marks: '\u064E' }, { ch: 'ا', marks: '' });
    }
    else list.push({ ch, marks: '' });
  }
  // everyday spelling writes the silent alif as a plain one
  list.forEach((letter, i) => {
    if (letter.ch !== 'ا' || letter.marks) return;
    const next = list[i + 1];
    if (!next) return;
    const article = next.ch === 'ل' && (next.marks.includes('\u0652') || list[i + 2]?.marks.includes('\u0651'));
    const atStart = i === 0 && (next.ch === 'ل' || next.marks.includes('\u0652'));
    const afterPrefix = i === 1 && 'وفبك'.includes(list[0].ch) && article;
    if (atStart || afterPrefix) letter.ch = 'ٱ';
  });
  return list;
}

function syllables(word, first, pause) {
  const list = letters(word);
  const out = []; // { c: consonant or '' for a vowel on its own, v: vowel or null, extra }
  const last = () => out.at(-1);
  for (let i = 0; i < list.length; i++) {
    const { ch, marks } = list[i];
    const has = (code) => marks.includes(code);
    if (has('\u06DF')) continue; // written but not sounded
    const vowel = has('\u064E') ? 'a' : has('\u0650') ? 'i' : has('\u064F') ? 'u' : null;
    const tanween = has('\u064B') || has('\u08F0') ? 'a' : has('\u064D') || has('\u08F2') ? 'i' : has('\u064C') || has('\u08F1') ? 'u' : null;
    const still = has('\u0652') || has('\u06E1');
    const dagger = has('\u0670');
    const bare = !vowel && !tanween && !still && !has('\u0651');

    if (ch === 'ٱ') {
      if (first && !out.length) out.push({ c: '', v: list[i + 1]?.ch === 'ل' ? 'a' : 'i' });
      continue;
    }
    if ((ch === 'ا' || ch === 'ى') && !vowel && !tanween) {
      const prev = last();
      if (!prev) out.push({ c: '', v: 'a' });
      else if (prev.v === 'a' && !prev.tanween) prev.v = 'aa';
      continue;
    }
    if (ch === 'ا') { // hamza written as a plain alif at the start
      out.push({ c: '', v: vowel || tanween, tanween: Boolean(tanween) });
      continue;
    }
    if ((ch === 'و' || ch === 'ي' || ch === 'ی' || ch === 'ى') && dagger && !vowel) {
      if (last()) last().v = 'aa';
      continue;
    }
    // و and ي lengthen the vowel before them, or glide after "a"
    if ((ch === 'و' || ch === 'ي' || ch === 'ی') && !vowel && !tanween && !has('\u0651') && last()) {
      const prev = last();
      if (ch === 'و' && prev.v === 'u') { prev.v = 'uu'; continue; }
      if (ch !== 'و' && prev.v === 'i') { prev.v = 'ii'; continue; }
      if (still && prev.v === 'a') { prev.v = ch === 'و' ? 'au' : 'ai'; continue; }
    }
    // the l of "al-" melts into a doubled letter after it
    if (ch === 'ل' && bare && !dagger && list[i + 1]?.marks.includes('\u0651') && list[i - 1] && 'اٱ'.includes(list[i - 1].ch)) continue;

    const c = CARRIERS.has(ch) ? '' : CONSONANTS[ch];
    if (c === undefined) continue;
    const syllable = { c, ch, v: vowel || tanween, tanween: Boolean(tanween) };
    if (dagger) syllable.v = 'aa';
    if (has('\u06E5')) syllable.v = 'uu';
    if (has('\u06E6')) syllable.v = 'ii';
    if (has('\u0651')) {
      if (c) out.push({ c, v: null });
      // the name of Allah has a long "a" even when it is not written
      if (ch === 'ل' && syllable.v === 'a' && list[i + 1]?.ch === 'ه') syllable.v = 'aa';
    }
    out.push(syllable);
  }

  const end = last();
  if (pause && end) {
    if (end.tanween && end.v === 'a' && end.ch !== 'ة') { end.v = 'aa'; end.tanween = false; }
    else if (end.tanween || end.v === 'a' || end.v === 'i' || end.v === 'u') {
      if (end.ch === 'ة') end.c = 'ஹ';
      if (end.c) { end.v = null; end.tanween = false; }
    }
  }
  return out;
}

function write(list) {
  let text = '';
  list.forEach((s, i) => {
    if (!s.c) text += s.v ? ALONE[s.v] : 'ஃ';
    else {
      // Tamil starts a word, and precedes த, with ந rather than ன
      const c = s.c === 'ன' && (!text || (!s.v && list[i + 1]?.c === 'த')) ? 'ந' : s.c;
      text += c + (s.v ? SIGNS[s.v] : '்');
    }
    if (s.tanween) text += 'ன்';
  });
  return text.replace(/ஃஃ/g, 'ஃ');
}

export function tamilTranslit(arabic) {
  const words = String(arabic || '').split(/\s+/).filter(Boolean);
  const out = [];
  words.forEach((raw, index) => {
    const word = raw.replace(/[^\u0621-\u065F\u0670\u0671\u06CC\u06D6-\u06ED\u08F0-\u08F2\u0640]/g, '');
    const punctuation = raw.match(/[،.!؟:]$/)?.[0].replace('،', ',').replace('؟', '?') || '';
    const plain = word.replace(new RegExp(MARK, 'g'), '');
    if (!/[\u0621-\u064A\u0671]/.test(plain)) return;
    // the opening letters of some surahs are read by their names
    if (!VOWELLED.test(word) && word.includes('\u0653')) {
      out.push([...plain].map((ch) => LETTER_NAMES[ch] || '').join(' ') + punctuation);
      return;
    }
    const next = words[index + 1];
    const pause = !next || Boolean(punctuation);
    const text = write(syllables(word, !out.length, pause)) + punctuation;
    if (!text) return;
    // a word opening with a silent alif is read together with the one before
    if (letters(word)[0]?.ch === 'ٱ' && out.length) out[out.length - 1] += text;
    else out.push(text);
  });
  return out.join(' ');
}
