// Extra quotes read from quotes-online.json in the GitHub repository, so they need no new APK
import { INSPIRATION_QUOTES } from './data/quotes.js';

export const QUOTES_URL = 'https://raw.githubusercontent.com/ajmalaji81/Noor-Islamic-Companion/main/quotes-online.json';
const KEY = 'noor_online_quotes_v1';
const builtIn = INSPIRATION_QUOTES.length;

const text = (v) => typeof v === 'string' && v.trim().length > 0;

/** Keeps only complete entries; a mistake in the file never breaks the app */
export function validQuotes(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(INSPIRATION_QUOTES.slice(0, builtIn).map((q) => q.id));
  return list
    .filter((q) => {
      if (!q || !/^[\w-]+$/.test(q.id) || seen.has(q.id)) return false;
      if (![q.arabic, q.text, q.source].every(text)) return false;
      seen.add(q.id);
      return true;
    })
    .map((q) => ({
      id: q.id,
      topic: text(q.topic) ? q.topic : 'New',
      arabic: q.arabic,
      text: q.text,
      source: q.source,
      ...(/^\d{4}-\d{2}-\d{2}$/.test(q.date) ? { date: q.date } : {})
    }));
}

export function applyQuotes(list) {
  INSPIRATION_QUOTES.splice(builtIn, INSPIRATION_QUOTES.length, ...validQuotes(list));
}

/** Uses the saved copy at once, then looks for a newer file */
export async function loadOnlineQuotes(onChange) {
  let saved = '[]';
  try {
    saved = localStorage.getItem(KEY) || '[]';
    applyQuotes(JSON.parse(saved));
  } catch {
    // unreadable copy: the built-in quotes remain
  }
  try {
    const res = await fetch(QUOTES_URL, { cache: 'no-cache' });
    if (!res.ok) return;
    const fresh = JSON.stringify(await res.json());
    if (fresh === saved) return;
    applyQuotes(JSON.parse(fresh));
    localStorage.setItem(KEY, fresh);
    onChange();
  } catch {
    // offline, or the file has a typing mistake: keep what we have
  }
}
