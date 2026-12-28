// The app in Tamil: screens are written in English and translated as they appear,
// so English stays exactly as it was when that language is chosen.
import { TA_UI, TA_SURAHS, TA_MEANINGS } from './data/ta-ui.js';
import * as content from './data/ta-content.js';
import { TA_VERSES } from './data/ta-verses.js';
import { DUAS } from './data/duas.js';
import { INSPIRATION_QUOTES } from './data/quotes.js';
import { DAILY_RAKATS, SPECIAL_RAKATS, PRAYER_POSTURE_STEPS } from './data/rakat.js';
import { SURAHS_META } from './data/surahs-meta.js';
import { buildSalah } from './salah.js';

let tamil = false;
let dictionary = null;
let patterns = null;

export const isTamil = () => tamil;

const squash = (s) => s.replace(/\s+/g, ' ').trim();

function build() {
  dictionary = new Map();
  const add = (en, ta) => en && ta && dictionary.set(squash(String(en)), ta);
  for (const d of DUAS) {
    const own = content.TA_DUAS[d.id];
    add(d.title, own ? own[0] : content.TA_VERSE_TITLES[d.id]);
    add(d.english, TA_VERSES[d.id] || own?.[1]);
  }
  for (const q of INSPIRATION_QUOTES) add(q.text, TA_VERSES[q.id] || content.TA_QUOTES[q.id]);
  DAILY_RAKATS.forEach((p, i) => {
    const t = content.TA_DAILY[i];
    add(p.timing, t.timing);
    add(p.summary, t.summary);
    p.segments.forEach((seg, j) => { add(seg.label, t.segments[j][0]); add(seg.note, t.segments[j][1]); });
  });
  SPECIAL_RAKATS.forEach((p, i) => content.TA_SPECIAL[i].forEach((ta, j) => add([p.name, p.rakats, p.description][j], ta)));
  PRAYER_POSTURE_STEPS.forEach((p, i) => content.TA_POSTURES[i].forEach((ta, j) => add([p.posture, p.english, p.instruction][j], ta)));
  for (const s of buildSalah(4)) {
    add(s.title, content.TA_STEPS[s.title]?.[0]);
    add(s.note, content.TA_STEPS[s.title]?.[1]);
    add(s.english, TA_VERSES[s.audioId] || content.TA_SALAH_MEANINGS[s.audioId?.slice(6)]);
  }
  SURAHS_META.forEach((s, i) => { add(s.english, TA_SURAHS[i]); add(s.meaning, TA_MEANINGS[i]); });
  // screen text wins over content where both have the same words
  patterns = [];
  for (const [en, ta] of Object.entries(TA_UI)) {
    if (!en.includes('{}')) { add(en, ta); continue; }
    const source = en.split('{}').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)');
    patterns.push({ re: new RegExp(`^${source}$`), ta, weight: en.replace(/\{\}/g, '').length });
  }
  // short sentences that need a stricter match than {}
  patterns.push({ re: /^(Fajr|Sunrise|Dhuhr|Asr|Maghrib|Isha) in ([\d:]+)$/, ta: '{} — இன்னும் {}', weight: 20 });
  patterns.push({ re: /^in ([\d:]+)$/, ta: 'இன்னும் {}', weight: 2 });
  patterns.push({ re: /^of (\d+)$/, ta: '/ {}', weight: 2 });
  // the most specific sentence is tried first
  patterns.sort((a, b) => b.weight - a.weight);
}

const DATE_WORDS = new Set(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Muharram', 'Safar',
  "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal',
  "Dhu al-Qi'dah", 'Dhu al-Hijjah', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'AM', 'PM', 'AH']);

function lookup(text, depth) {
  if (dictionary.has(text)) return dictionary.get(text);
  if (depth > 3 || !/[A-Za-z]/.test(text)) return text;
  // a quotation is looked up without its marks
  const quoted = text.match(/^([“"])(.+)([”"])$/s);
  if (quoted) return quoted[1] + lookup(quoted[2], depth + 1) + quoted[3];
  // "Abu Dawud 5088, At-Tirmidhi 3388": each reference on its own
  if (/^[^,.]+ \d[\d:]*, /.test(text)) return text.split(', ').map((p) => lookup(p, depth + 1)).join(', ');
  // icons, arrows, quote marks and punctuation around the words stay where they are
  const [, before, core, after] = text.match(/^([^A-Za-z0-9"']*)(.*?)([\s→←↗✓▶❚“”.…:]*)$/su) || [];
  if (core && (before || after)) {
    const inner = dictionary.get(core) ?? dictionary.get(core + after.trim());
    if (inner !== undefined) return before + inner + (dictionary.has(core) ? after : '');
  }
  for (const { re, ta } of patterns) {
    const m = text.match(re) || (core && core !== text && core.match(re));
    if (!m) continue;
    let i = 0;
    const done = ta.replace(/\{\}/g, () => lookup(m[++i], depth + 1));
    return m[0] === text ? done : before + done + after;
  }
  if (text.includes(' — ')) return text.split(' — ').map((p) => lookup(p, depth + 1)).join(' — ');
  if (text.includes(' • ')) return text.split(' • ').map((p) => lookup(p, depth + 1)).join(' • ');
  if (core && core !== text) {
    const inner = lookup(core, depth + 1);
    if (inner !== core) return before + inner + after;
  }
  // dates and times: "Monday, December 28, 2026", "3:17 PM", "Rajab 19, 1448 AH"
  if (/\d/.test(text)) {
    return text.replace(/Dhu al-Qi'dah|Dhu al-Hijjah|Rabi' al-Awwal|Rabi' al-Thani|Jumada al-Ula|Jumada al-Akhirah|Sha'ban|[A-Za-z]+/g,
      (word) => (DATE_WORDS.has(word) ? dictionary.get(word) : word));
  }
  return text;
}

/** The Tamil for a piece of English text; unknown text comes back unchanged. */
export function t(text) {
  if (!tamil || !text) return text;
  const value = String(text);
  const clean = squash(value);
  const done = lookup(clean, 0);
  if (done === clean) return value;
  return value.match(/^\s*/)[0] + done + value.match(/\s*$/)[0];
}

// Arabic, transliteration and what the reader typed are never touched
const LEAVE = '[lang="ar"],[dir="rtl"],script,style,textarea,.ayah-translit,.ayah-card .ayah-english,[data-no-translate]';
const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];

function translateNode(node) {
  if (node.nodeType === 3) {
    if (!node.parentElement || node.parentElement.closest(LEAVE)) return;
    const next = t(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const name of ATTRIBUTES) {
    const value = node.getAttribute(name);
    if (!value) continue;
    const next = t(value);
    if (next !== value) node.setAttribute(name, next);
  }
  if (!node.matches('script,style')) node.childNodes.forEach(translateNode);
}

export function initLanguage(language) {
  tamil = language === 'ta';
  if (typeof document === 'undefined') return;
  document.documentElement.lang = tamil ? 'ta' : 'en';
  if (!tamil) return;
  build();
  translateNode(document.body);
  document.title = t(document.title);
  // every later redraw, toast and countdown is translated before it is painted
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === 'childList') change.addedNodes.forEach(translateNode);
      else translateNode(change.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
}
