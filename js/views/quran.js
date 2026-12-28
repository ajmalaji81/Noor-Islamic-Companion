import { translitFor } from '../translit.js';
import { t as tr } from '../i18n.js';
import { SURAHS_META, OFFLINE_STARTER_SURAHS } from '../data/surahs-meta.js';
import { escapeHtml } from './home.js';
import {
  getResume, saveResume, clearResume, parseVerseNumber, findTimestampAtMs,
  isInApp, audioSource, downloadedSurahs, readDownload, downloadSurah,
  tamilAudioUrl, downloadedTamil, downloadTamilAudio
} from '../quran-store.js';
import { onMediaAction, showMedia, hideMedia } from '../media-controls.js';

const LISTEN_LANGUAGES = { ar: 'العربية', en: 'English', ta: 'தமிழ்' };
const READER_NAMES = { ar: 'Mishary Alafasy', en: 'English • Ibrahim Walk', ta: 'தமிழ் • QuranEnc.com' };

// Recorded translations, one file per verse
const TRANSLATION_AUDIO = {
  en: { name: 'English', url: (surah, ayah, globalNum) => `https://cdn.islamic.network/quran/audio/192/en.walk/${globalNum}.mp3` },
  ta: { name: 'Tamil', url: tamilAudioUrl }
};

let currentSurahData = null;
let isLoadingSurah = false;
let surahError = '';
let surahSearchQuery = '';
let showBookmarksOnly = false;
let audioEl = null;
let playingGlobalAyah = null;
let playingSurahNum = null;
let playingAyahNum = null;
let activeWordIndex = 0; // 1-based Arabic word index
let activeWordFillPct = 100;
let playContinuous = false;
let playbackRate = 1;
let isAudioPaused = false;
let rafId = null;
let readerOpen = false;
let listScrollY = 0;
let downloaded = null; // Set of surah numbers saved for offline use
let download = null; // { num, pct } while one is in progress
let tamilSaved = null; // Set of surah numbers whose Tamil audio is saved
let tamilDownload = null; // { num, pct } while one is in progress
let ui = null; // the latest app callbacks, for the notification buttons
let playingLang = 'ar'; // language of the current playback
let playToken = 0; // cancels a playback that is still loading
let audioSurah = null; // surah whose chapter file is loaded
let audioBlobUrl = null;
let playerTucked = false; // the player bar slides away so it does not cover the verses
let tuckTimer = null;
let positionLive = false; // true once the player is really at the listening position
// Cache Quran.com chapter recitation timestamps keyed by surah number
const chapterTimingsCache = new Map();
let activeChapterAudioMeta = null; // { surahNumber, audioUrl, timestampsByAyah: Map<number, ts> }
let currentSingleAyahStopMs = null;

const DB_NAME = 'noor-quran-cache';
const STORE_NAME = 'surahs';

function openQuranDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'cacheKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedSurah(surahNumber, edition) {
  try {
    const db = await openQuranDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(`${surahNumber}:${edition}`);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveCachedSurah(surahNumber, edition, payload) {
  try {
    const db = await openQuranDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        cacheKey: `${surahNumber}:${edition}`,
        surahNumber,
        edition,
        verses: payload.verses,
        savedAt: Date.now()
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage errors
  }
}

async function fetchSurahFromApi(surahNumber, edition) {
  // Downloaded or bundled copy (works fully offline)
  try {
    const path = `data/quran/${edition}/${surahNumber}.json`;
    const local = (await readDownload(path)) || (await fetch(path));
    if (local.ok) {
      const data = await local.json();
      if (Array.isArray(data.verses) && data.verses.length) return data;
    }
  } catch {
    // fall through to the live API
  }
  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,${edition},en.transliteration`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200 || !Array.isArray(json.data) || json.data.length < 2) {
    throw new Error('Unexpected Quran API response');
  }
  const arabicEd = json.data[0];
  const englishEd = json.data[1];
  const translitEd = json.data[2];

  const verses = arabicEd.ayahs.map((a, idx) => ({
    numberInSurah: a.numberInSurah,
    globalNumber: a.number,
    juz: a.juz,
    page: a.page,
    arabic: a.text,
    english: englishEd.ayahs[idx]?.text || '',
    transliteration: translitEd?.ayahs[idx]?.text || ''
  }));
  return { number: surahNumber, edition, verses };
}

/**
 * Fetches word-by-word segment timestamps for a Surah from Quran.com API v4 (Reciter 7 = Alafasy).
 */
async function fetchChapterTimings(surahNumber) {
  if (chapterTimingsCache.has(surahNumber)) {
    return chapterTimingsCache.get(surahNumber);
  }
  try {
    // Prefer the copy bundled in the app (offline), then the live API
    let json = null;
    try {
      const path = `data/timings/${surahNumber}.json`;
      const local = (await readDownload(path)) || (await fetch(path));
      if (local.ok) json = await local.json();
    } catch {
      json = null;
    }
    if (!json) {
      const res = await fetch(
        `https://api.quran.com/api/v4/chapter_recitations/7/${surahNumber}?segments=true`
      );
      if (!res.ok) return null;
      json = await res.json();
    }
    const audioFile = json?.audio_file;
    if (!audioFile?.audio_url || !Array.isArray(audioFile?.timestamps)) return null;

    const timestampsByAyah = new Map();
    const orderedTimestamps = [];
    for (const ts of audioFile.timestamps) {
      const ayahNum = Number(String(ts.verse_key || '').split(':')[1]);
      if (!ayahNum) continue;
      const entry = {
        ayahNum,
        from: Number(ts.timestamp_from || 0),
        to: Number(ts.timestamp_to || 0),
        segments: Array.isArray(ts.segments) ? ts.segments : []
      };
      timestampsByAyah.set(ayahNum, entry);
      orderedTimestamps.push(entry);
    }
    orderedTimestamps.sort((a, b) => a.from - b.from);

    const parsed = {
      surahNumber,
      audioUrl: audioFile.audio_url,
      timestampsByAyah,
      orderedTimestamps
    };
    chapterTimingsCache.set(surahNumber, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function ensureSurahLoaded(state, rerender) {
  const num = state.quran.lastSurah || 1;
  const edition = state.quran.translationEdition || 'en.sahih';
  if (
    currentSurahData &&
    currentSurahData.number === num &&
    currentSurahData.edition === edition
  ) {
    return;
  }
  if (isLoadingSurah) return;

  isLoadingSurah = true;
  surahError = '';
  rerender();

  // Pre-warm word timings in the background
  fetchChapterTimings(num);

  // Check IndexedDB cache first
  const cached = await getCachedSurah(num, edition);
  if (cached && Array.isArray(cached.verses) && cached.verses.length) {
    currentSurahData = { number: num, edition, verses: cached.verses, source: 'offline-cache' };
    isLoadingSurah = false;
    rerender();
    return;
  }

  // Try fetching live from AlQuran Cloud API
  try {
    const fresh = await fetchSurahFromApi(num, edition);
    await saveCachedSurah(num, edition, fresh);
    currentSurahData = { ...fresh, source: 'online' };
    isLoadingSurah = false;
    rerender();
    return;
  } catch {
    if (OFFLINE_STARTER_SURAHS[num]) {
      currentSurahData = {
        number: num,
        edition: 'en.sahih',
        verses: OFFLINE_STARTER_SURAHS[num].verses,
        source: 'built-in'
      };
      surahError = '';
    } else {
      currentSurahData = null;
      surahError =
        'Connect to the internet once to load this Surah (it will automatically be saved offline afterward). Surahs 1, 112, 113, and 114 are pre-bundled offline.';
    }
    isLoadingSurah = false;
    rerender();
  }
}

/** The Quran tab always opens on the list of surah titles */
export function showSurahList() {
  readerOpen = false;
  showBookmarksOnly = false;
}

/** Shows the surah that is playing, at the verse being recited (used by the notification) */
export function openPlayingSurah() {
  const surah = playingSurahNum;
  if (!surah || !ui) return;
  readerOpen = true;
  showBookmarksOnly = false;
  ui.updateState((s) => { s.quran.lastSurah = surah; });
  // the verses may still be loading
  let tries = 20;
  const scroll = () => {
    const card = ayahCard(playingAyahNum);
    if (card) showVerse(card);
    else if (--tries > 0 && playingSurahNum === surah) setTimeout(scroll, 150);
  };
  setTimeout(scroll, 50);
}

export function pauseQuranForAlarm() {
  if (playingSurahNum && positionLive && !isAudioPaused) handleMediaAction('pause');
}

const isSaved = (n) => isInApp(n) || Boolean(downloaded?.has(n));

function downloadButton(n, name) {
  if (isSaved(n)) return `<span class="dl-btn is-saved" title="Available offline" aria-label="${name} is available offline">✓</span>`;
  if (download?.num === n) {
    return `<span class="dl-btn dl-ring" data-dl="${n}" style="--pct:${download.pct}" role="progressbar" aria-label="Downloading ${name}" aria-valuenow="${download.pct}"><span>${download.pct}%</span></span>`;
  }
  return `<button class="dl-btn" data-download="${n}" title="Download for offline" aria-label="Download ${name} for offline">⬇</button>`;
}

function tamilDownloadButton(n) {
  if (tamilSaved?.has(n)) return '<span class="source-pill" id="tamil-saved">✓ Tamil audio saved offline</span>';
  if (tamilDownload?.num === n) {
    return `<button class="btn btn-soft btn-sm" id="btn-download-tamil" disabled>Downloading Tamil audio… ${tamilDownload.pct}%</button>`;
  }
  return '<button class="btn btn-soft btn-sm" id="btn-download-tamil">⬇ Download Tamil audio</button>';
}

export function renderQuranView({ state }) {
  return readerOpen ? renderReader(state) : renderSurahList(state);
}

function renderSurahList(state) {
  const q = surahSearchQuery.toLowerCase();
  const list = SURAHS_META.filter(
    (s) =>
      !q ||
      s.english.toLowerCase().includes(q) ||
      s.meaning.toLowerCase().includes(q) ||
      tr(s.english).includes(q) || tr(s.meaning).includes(q) ||
      s.arabic.includes(surahSearchQuery) ||
      String(s.number) === q
  );
  return `
    <div class="view-stack">
      <div class="section-header-bar"><div><h2>The Noble Quran</h2></div></div>
      <input type="text" id="surah-search-input" class="input-control" placeholder="Search 114 Surahs..." value="${escapeHtml(surahSearchQuery)}" />
      <div class="surah-grid">
        ${list
          .map((s) => {
            const resume = getResume(s.number);
            return `
          <div class="surah-row ${s.number === state.quran.lastSurah ? 'is-active' : ''}">
            <button class="surah-item" data-surah-num="${s.number}">
              <span class="surah-num">${s.number}</span>
              <span class="surah-names">
                <strong>${escapeHtml(s.english)}</strong>
                <small>${resume ? `Continue from verse ${resume.ayah}` : `${escapeHtml(s.meaning)} • ${s.ayahs} Ayahs`}</small>
              </span>
              <span class="surah-ar">${escapeHtml(s.arabic)}</span>
            </button>
            ${downloadButton(s.number, escapeHtml(s.english))}
          </div>`;
          })
          .join('') || '<div class="empty-state">No surah found.</div>'}
      </div>
    </div>
  `;
}

function renderReader(state) {
  const activeMeta = SURAHS_META.find((s) => s.number === state.quran.lastSurah) || SURAHS_META[0];
  const verses = currentSurahData?.number === activeMeta.number ? currentSurahData.verses : [];
  const bookmarkedSet = new Set(state.quran.bookmarks || []);
  const visibleVerses = showBookmarksOnly
    ? verses.filter((v) => bookmarkedSet.has(`${activeMeta.number}:${v.numberInSurah}`))
    : verses;
  const isActiveAudioInSurah = playingSurahNum === activeMeta.number && playingAyahNum != null;
  const resume = getResume(activeMeta.number);
  const playLabel = isActiveAudioInSurah
    ? !positionLive ? 'Loading… (tap to cancel)' : isAudioPaused ? '▶ Resume' : '⏸ Pause Recitation'
    : resume ? `▶ Continue from verse ${resume.ayah}` : `▶ Listen (${LISTEN_LANGUAGES[listenLanguage(state)]})`;

  return `
    <div class="view-stack">
      <section class="card quran-reader" data-surah="${activeMeta.number}">
        <div class="reader-top">
          <button class="btn btn-soft btn-sm" id="btn-surah-back">← All Surahs</button>
          ${downloadButton(activeMeta.number, escapeHtml(activeMeta.english))}
        </div>
        <div class="surah-banner">
          <div>
            <span class="pill-badge">${activeMeta.type} • Surah ${activeMeta.number} of 114 • ${activeMeta.ayahs} Ayahs</span>
            <h2 class="surah-title-line">
              <span>${escapeHtml(activeMeta.english)} — ${escapeHtml(activeMeta.meaning)}</span>
              <span class="surah-title-ar">${escapeHtml(activeMeta.arabic)}</span>
            </h2>
          </div>
          <div class="inline-actions">
            <button class="btn btn-primary btn-sm" id="btn-play-surah" ${!verses.length ? 'disabled' : ''}>${playLabel}</button>
            ${resume || isActiveAudioInSurah ? '<button class="btn btn-soft btn-sm" id="btn-restart-surah">⏮ Start from beginning</button>' : ''}
            <button class="btn btn-soft btn-sm ${showBookmarksOnly ? 'is-active' : ''}" id="btn-quran-bookmarks">★ Bookmarks (${bookmarkedSet.size})</button>
          </div>
        </div>

        <div class="chip-row listen-row">
          <span class="muted-label">Listen in</span>
          ${Object.entries(LISTEN_LANGUAGES)
            .map(([id, name]) => `<button class="filter-pill ${listenLanguage(state) === id ? 'is-active' : ''}" data-listen="${id}">${name}</button>`)
            .join('')}
          ${listenLanguage(state) === 'ta' ? tamilDownloadButton(activeMeta.number) : ''}
        </div>

        <form class="ayah-jump" id="ayah-jump-form">
          <label for="ayah-jump">Play from verse</label>
          <input type="text" inputmode="numeric" id="ayah-jump" class="input-control compact" placeholder="1–${activeMeta.ayahs}" autocomplete="off" />
          <button class="btn btn-soft btn-sm" type="submit">Go</button>
        </form>

        <div class="quran-player-bar ${isActiveAudioInSurah ? 'is-visible' : ''} ${playerTucked ? 'is-tucked' : ''}" id="quran-player-bar">
          <div class="player-bar-info">
            <span class="dot-live"></span>
            <div>
              <strong id="player-bar-title">${isActiveAudioInSurah ? `${escapeHtml(activeMeta.english)} • Ayah ${playingAyahNum}` : 'Recitation Ready'}</strong>
              <small id="player-bar-word" class="player-word-preview">${READER_NAMES[listenLanguage(state)]}</small>
            </div>
          </div>
          <form class="player-jump" id="player-jump-form">
            <input type="text" inputmode="numeric" id="player-jump" class="input-control compact" placeholder="Verse 1–${activeMeta.ayahs}" aria-label="Play from verse" autocomplete="off" />
            <button class="btn btn-soft btn-sm" type="submit">Go</button>
          </form>
          <div class="player-bar-controls">
            <button class="btn btn-soft btn-sm" id="btn-player-prev" title="Previous Ayah">⏮</button>
            <button class="btn btn-primary btn-sm" id="btn-player-toggle">${isAudioPaused ? '▶ Resume' : '⏸ Pause'}</button>
            <button class="btn btn-soft btn-sm" id="btn-player-next" title="Next Ayah">⏭</button>
            <select id="btn-player-speed" class="input-control compact" title="Playback Speed">
              ${[0.75, 1, 1.25].map((r) => `<option value="${r}" ${playbackRate === r ? 'selected' : ''}>${r}×</option>`).join('')}
            </select>
            <button class="btn btn-soft btn-sm" id="btn-player-stop" title="Stop">✕</button>
          </div>
        </div>

        ${activeMeta.number !== 1 && activeMeta.number !== 9 ? '<div class="bismillah-banner" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}

        ${
          surahError
            ? `<div class="empty-state"><p>${escapeHtml(surahError)}</p><button class="btn btn-primary btn-sm" id="btn-retry-surah">Retry Load</button></div>`
            : !verses.length
            ? `<div class="empty-state">Loading Surah ${activeMeta.english}...</div>`
            : !visibleVerses.length
            ? '<div class="empty-state">No bookmarked verses in this Surah yet. Tap ☆ on any verse to bookmark it.</div>'
            : `<div class="ayah-list" id="quran-ayah-list" data-highlight-style="${escapeHtml(state.quran.highlightStyle || 'text')}" style="--hl-color:${escapeHtml(state.quran.highlightColor || '#0e7a65')}">
                ${visibleVerses
                  .map((v) => {
                    const key = `${activeMeta.number}:${v.numberInSurah}`;
                    const isBookmarked = bookmarkedSet.has(key);
                    const isPlaying = playingSurahNum === activeMeta.number && playingAyahNum === v.numberInSurah;
                    return `
                      <article class="ayah-card ${isPlaying ? 'is-playing' : ''}" id="ayah-${v.numberInSurah}" data-ayah-num="${v.numberInSurah}">
                        <div class="ayah-meta-row">
                          <span class="ayah-badge">${key}</span>
                          <div class="ayah-actions">
                            <button class="icon-mini-btn ${isPlaying && !isAudioPaused ? 'is-on' : ''}" data-play-ayah="${v.numberInSurah}" data-global-ayah="${v.globalNumber}" title="Play verse with word tracking">${isPlaying && !isAudioPaused ? '⏸' : '▶'}</button>
                            <button class="icon-mini-btn ${isBookmarked ? 'is-on' : ''}" data-bookmark-ayah="${key}" title="Bookmark verse">${isBookmarked ? '★' : '☆'}</button>
                            <button class="icon-mini-btn" data-copy-ayah="${v.numberInSurah}" title="Copy verse">📋</button>
                          </div>
                        </div>
                        <p class="ayah-arabic" dir="rtl" style="font-size:${state.quran.arabicSize}px">
                          ${renderArabicWordsHtml(v.arabic, v.numberInSurah, isPlaying && state.quran.colorArabic !== false ? activeWordIndex : 0)}
                          <span class="ayah-end-mark">﴿${toArabicIndic(v.numberInSurah)}﴾</span>
                        </p>
                        ${state.quran.showTransliteration && v.transliteration ? `<p class="ayah-translit">${renderSubWordsHtml(translitFor(state, 'quran', v.arabic, v.transliteration), 'tr')}</p>` : ''}
                        <p class="ayah-english" lang="${state.quran.translationEdition === 'ta.omar' ? 'ta' : 'en'}">${renderSubWordsHtml(v.english, 'en')}</p>${v.footnotes ? `
                        <p class="ayah-footnote">${escapeHtml(v.footnotes)}</p>` : ''}
                      </article>`;
                  })
                  .join('')}
              </div>`
        }
      </section>
    </div>
  `;
}

function renderArabicWordsHtml(arabicText, ayahNum, activeIdx) {
  const tokens = String(arabicText || '').trim().split(/\s+/).filter(Boolean);
  let wordCounter = 0;
  return tokens
    .map((tok) => {
      // Standalone waqf/sajdah pause marks should not shift 1-based word indices
      const isMarkOnly = /^[\u06D6-\u06ED\u06DE]+$/.test(tok);
      if (isMarkOnly) {
        return `<span class="q-waqf">${escapeHtml(tok)}</span>`;
      }
      wordCounter += 1;
      const cls =
        activeIdx > 0 && wordCounter === activeIdx
          ? 'q-word is-word-active'
          : activeIdx > 0 && wordCounter < activeIdx
          ? 'q-word is-word-passed'
          : 'q-word';
      return `<span class="${cls}" data-ayah-word="${ayahNum}:${wordCounter}" title="Click to play from word ${wordCounter}">${escapeHtml(tok)}</span>`;
    })
    .join(' ');
}

function renderSubWordsHtml(text, kind) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  return tokens
    .map((tok, i) => `<span class="q-sub-word" data-${kind}-word="${i + 1}">${escapeHtml(tok)}</span>`)
    .join(' ');
}

export function bindQuranEvents({ root, state, updateState, rerender: appRerender, showToast }) {
  // playback goes on in other tabs; only redraw while the Quran screen is showing
  const rerender = () => {
    if (document.activeElement?.id === 'player-jump') return;
    if (document.querySelector('.quran-reader, #surah-search-input')) appRerender();
  };
  ui = { state, updateState, rerender, showToast };
  onMediaAction(handleMediaAction);
  if (downloaded === null) {
    downloaded = new Set(); // prevents loading twice
    downloadedSurahs().then((set) => { downloaded = set; rerender(); }).catch(() => {});
  }
  if (tamilSaved === null) {
    tamilSaved = new Set();
    downloadedTamil().then((set) => { tamilSaved = set; rerender(); }).catch(() => {});
  }
  root.querySelector('#btn-download-tamil')?.addEventListener('click', () => startTamilDownload(state.quran.lastSurah, rerender, showToast));

  root.querySelectorAll('[data-download]').forEach((btn) => {
    btn.addEventListener('click', () => startDownload(Number(btn.dataset.download), rerender, showToast));
  });
  if (readerOpen) ensureSurahLoaded(state, rerender);

  // A tap anywhere in the reader brings the player back
  root.querySelector('.quran-reader')?.addEventListener('click', showPlayerBriefly, true);
  if (!playerTucked) schedulePlayerTuck();

  root.querySelector('#btn-surah-back')?.addEventListener('click', () => {
    showSurahList();
    rerender();
    window.scrollTo(0, listScrollY);
  });

  root.querySelector('#btn-restart-surah')?.addEventListener('click', () => {
    const first = currentSurahData?.verses?.[0];
    if (!first) return;
    stopQuranAudio();
    clearResume(state.quran.lastSurah);
    playContinuous = true;
    startPlayback(state.quran.lastSurah, first.numberInSurah, first.globalNumber, 0, rerender, showToast);
  });

  const playFromVerse = (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const verses = currentSurahData?.verses || [];
    const num = parseVerseNumber(input.value, verses.length);
    const v = verses.find((item) => item.numberInSurah === num);
    if (!v) {
      showToast(`Type a verse number from 1 to ${verses.length}`);
      return;
    }
    showBookmarksOnly = false;
    playContinuous = true;
    input.value = '';
    input.blur();
    startPlayback(state.quran.lastSurah, num, v.globalNumber, 0, rerender, showToast);
  };
  root.querySelector('#ayah-jump-form')?.addEventListener('submit', playFromVerse);
  root.querySelector('#player-jump-form')?.addEventListener('submit', playFromVerse);

  const searchInput = root.querySelector('#surah-search-input');
  searchInput?.addEventListener('input', (e) => {
    surahSearchQuery = e.target.value;
    const pos = e.target.selectionStart;
    rerender();
    const nextInput = document.querySelector('#surah-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
  });

  root.querySelectorAll('[data-surah-num]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const num = Number(btn.dataset.surahNum);
      listScrollY = window.scrollY;
      readerOpen = true;
      showBookmarksOnly = false;
      surahError = '';
      if (currentSurahData?.number !== num) currentSurahData = null;
      updateState((s) => { s.quran.lastSurah = num; });
      window.scrollTo(0, 0);
    });
  });

  root.querySelector('#btn-retry-surah')?.addEventListener('click', () => {
    currentSurahData = null;
    ensureSurahLoaded(state, rerender);
  });

  root.querySelectorAll('[data-listen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.listen === listenLanguage(state)) return;
      // if something is playing, carry on from the same verse in the new language
      const restart = playingSurahNum === state.quran.lastSurah && !isAudioPaused && positionLive;
      const verse = currentSurahData?.verses?.find((v) => v.numberInSurah === playingAyahNum);
      const continuous = playContinuous;
      stopQuranAudio();
      updateState((s) => { s.quran.listenLanguage = btn.dataset.listen; });
      if (restart && verse) {
        playContinuous = continuous;
        startPlayback(state.quran.lastSurah, verse.numberInSurah, verse.globalNumber, 0, rerender, showToast);
      }
    });
  });

  root.querySelector('#btn-quran-bookmarks')?.addEventListener('click', () => {
    showBookmarksOnly = !showBookmarksOnly;
    rerender();
  });

  root.querySelectorAll('[data-bookmark-ayah]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.bookmarkAyah;
      updateState((s) => {
        const idx = s.quran.bookmarks.indexOf(key);
        if (idx >= 0) s.quran.bookmarks.splice(idx, 1);
        else s.quran.bookmarks.push(key);
      });
    });
  });

  root.querySelectorAll('[data-copy-ayah]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const num = Number(btn.dataset.copyAyah);
      const v = currentSurahData?.verses?.find((item) => item.numberInSurah === num);
      if (!v) return;
      const meta = SURAHS_META.find((s) => s.number === state.quran.lastSurah);
      const text = `${v.arabic}\n${v.english}\n— Quran (${meta?.english || ''} ${state.quran.lastSurah}:${v.numberInSurah})`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Ayah copied to clipboard');
      } catch {
        showToast('Unable to copy');
      }
    });
  });

  // Play single ayah (with word-by-word highlight)
  root.querySelectorAll('[data-play-ayah]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ayahNum = Number(btn.dataset.playAyah);
      const globalNum = Number(btn.dataset.globalAyah);
      if (playingSurahNum === state.quran.lastSurah && playingAyahNum === ayahNum && !isAudioPaused) {
        pauseQuranAudio();
        rerender();
      } else {
        playContinuous = false;
        startPlayback(state.quran.lastSurah, ayahNum, globalNum, 0, rerender, showToast);
      }
    });
  });

  // Click any Arabic word to jump directly to that word's audio timestamp!
  root.querySelectorAll('[data-ayah-word]').forEach((wordEl) => {
    wordEl.addEventListener('click', () => {
      const [ayahStr, wordStr] = wordEl.dataset.ayahWord.split(':');
      const ayahNum = Number(ayahStr);
      const wordIdx = Number(wordStr);
      const verse = currentSurahData?.verses?.find((v) => v.numberInSurah === ayahNum);
      if (!verse) return;
      playContinuous = true;
      startPlayback(state.quran.lastSurah, ayahNum, verse.globalNumber, wordIdx, rerender, showToast);
    });
  });

  root.querySelector('#btn-play-surah')?.addEventListener('click', () => {
    const verses = currentSurahData?.verses || [];
    if (!verses.length) return;
    const surah = state.quran.lastSurah;
    if (playingSurahNum === surah && playingAyahNum != null && audioEl) {
      if (!positionLive) {
        stopQuranAudio();
        rerender();
        return;
      }
      if (isAudioPaused) {
        playContinuous = true;
        currentSingleAyahStopMs = null;
        resumeQuranAudio(rerender);
      } else {
        pauseQuranAudio();
        rerender();
      }
      return;
    }
    const resume = getResume(surah);
    const v = verses.find((item) => item.numberInSurah === resume?.ayah) || verses[0];
    playContinuous = true;
    startPlayback(surah, v.numberInSurah, v.globalNumber, 0, rerender, showToast, resume?.ms);
  });

  // Sticky player bar controls
  root.querySelector('#btn-player-toggle')?.addEventListener('click', () => {
    if (!audioEl) return;
    if (!positionLive) {
      stopQuranAudio();
      rerender();
    } else if (isAudioPaused) resumeQuranAudio(rerender);
    else {
      pauseQuranAudio();
      rerender();
    }
  });

  root.querySelector('#btn-player-stop')?.addEventListener('click', () => {
    stopQuranAudio();
    rerender();
  });

  root.querySelector('#btn-player-prev')?.addEventListener('click', () => {
    const verses = currentSurahData?.verses || [];
    if (!verses.length || !playingAyahNum) return;
    const prev = verses.find((v) => v.numberInSurah === playingAyahNum - 1);
    if (prev) startPlayback(state.quran.lastSurah, prev.numberInSurah, prev.globalNumber, 0, rerender, showToast);
  });

  root.querySelector('#btn-player-next')?.addEventListener('click', () => {
    const verses = currentSurahData?.verses || [];
    if (!verses.length || !playingAyahNum) return;
    const next = verses.find((v) => v.numberInSurah === playingAyahNum + 1);
    if (next) startPlayback(state.quran.lastSurah, next.numberInSurah, next.globalNumber, 0, rerender, showToast);
  });

  root.querySelector('#btn-player-speed')?.addEventListener('change', (e) => {
    playbackRate = Number(e.target.value) || 1;
    if (audioEl) audioEl.playbackRate = playbackRate;
  });

  // Restore highlight loop if audio is already playing across rerenders
  if (audioEl && !audioEl.paused && playingSurahNum === state.quran.lastSurah) {
    startHighlightLoop();
  }
}

function schedulePlayerTuck() {
  clearTimeout(tuckTimer);
  tuckTimer = setTimeout(() => {
    const bar = document.getElementById('quran-player-bar');
    if (!bar?.classList.contains('is-visible')) return;
    // not while the speed list or the verse box is being used
    if (bar.contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName)) return schedulePlayerTuck();
    playerTucked = true;
    bar.classList.add('is-tucked');
  }, 3000);
}

function showPlayerBriefly() {
  playerTucked = false;
  document.getElementById('quran-player-bar')?.classList.remove('is-tucked');
  schedulePlayerTuck();
}

function syncMedia() {
  const meta = SURAHS_META.find((s) => s.number === playingSurahNum);
  if (!meta) return;
  let ayah = playingAyahNum;
  // worked out from the clock, because the screen is not updated while the phone is locked
  if (positionLive && activeChapterAudioMeta) {
    ayah = findTimestampAtMs(activeChapterAudioMeta.orderedTimestamps, audioEl.currentTime * 1000)?.ayahNum || ayah;
  }
  showMedia({ title: `${meta.number}. ${meta.english}`, subtitle: `Verse ${ayah} • ${READER_NAMES[playingLang]}`, playing: !isAudioPaused });
}

/** Next or previous surah, from its first verse */
function skipSurah(step) {
  if (!playingSurahNum || !ui) return;
  const num = ((playingSurahNum - 1 + step + 114) % 114) + 1;
  const firstGlobal = SURAHS_META.filter((s) => s.number < num).reduce((sum, s) => sum + s.ayahs, 0) + 1;
  const following = document.querySelector(`.quran-reader[data-surah="${playingSurahNum}"]`);
  playContinuous = true;
  startPlayback(num, 1, firstGlobal, 0, ui.rerender, ui.showToast);
  if (following) ui.updateState((s) => { s.quran.lastSurah = num; });
}

function handleMediaAction(action) {
  if (!playingSurahNum) return;
  if (action === 'next') skipSurah(1);
  else if (action === 'prev') skipSurah(-1);
  else if (action === 'stop') {
    stopQuranAudio();
    ui?.rerender();
  } else if (!positionLive) return;
  else if (action === 'pause') {
    pauseQuranAudio();
    ui?.rerender();
  } else if (action === 'play' && isAudioPaused) {
    resumeQuranAudio(ui.rerender);
  }
}

async function startTamilDownload(num, rerender, showToast) {
  if (tamilDownload) {
    showToast('Please wait for the current download to finish');
    return;
  }
  if (!globalThis.caches) {
    showToast('Downloads need the app to be opened over HTTPS');
    return;
  }
  const meta = SURAHS_META.find((s) => s.number === num);
  tamilDownload = { num, pct: 0 };
  rerender();
  try {
    await downloadTamilAudio(num, meta.ayahs, (pct) => {
      if (pct === tamilDownload.pct) return;
      tamilDownload.pct = pct;
      const btn = document.getElementById('btn-download-tamil');
      if (btn) btn.textContent = `Downloading Tamil audio… ${pct}%`;
    });
    tamilSaved.add(num);
    showToast(`Tamil audio for ${meta.english} saved for offline`);
  } catch (e) {
    showToast(e?.name === 'QuotaExceededError'
      ? 'Not enough storage space on this device'
      : 'Download stopped. Check your connection and tap again to continue.');
  }
  tamilDownload = null;
  rerender();
}

async function startDownload(num, rerender, showToast) {
  if (download) {
    showToast('Please wait for the current download to finish');
    return;
  }
  if (!globalThis.caches) {
    showToast('Downloads need the app to be opened over HTTPS');
    return;
  }
  download = { num, pct: 0 };
  rerender();
  const name = SURAHS_META.find((s) => s.number === num)?.english;
  try {
    await downloadSurah(num, (pct) => {
      if (pct === download.pct) return;
      download.pct = pct;
      // paint the circle directly: re-drawing the page would disturb reading
      document.querySelectorAll(`[data-dl="${num}"]`).forEach((el) => {
        el.style.setProperty('--pct', pct);
        el.setAttribute('aria-valuenow', pct);
        el.firstElementChild.textContent = `${pct}%`;
      });
    });
    downloaded.add(num);
    showToast(`${name} saved for offline`);
  } catch (err) {
    showToast(
      err?.name === 'QuotaExceededError'
        ? 'Not enough storage space on this device'
        : `Could not download ${name}. Check your connection.`
    );
  }
  download = null;
  rerender();
}

/** Remembers the verse and the exact moment, so Continue starts there next time */
function savePosition() {
  if (!positionLive || !playingSurahNum || !audioEl) return;
  if (!activeChapterAudioMeta) {
    saveResume(playingSurahNum, playingAyahNum, 0);
    return;
  }
  const ms = audioEl.currentTime * 1000;
  const ts = findTimestampAtMs(activeChapterAudioMeta.orderedTimestamps, ms);
  if (ts) saveResume(playingSurahNum, ts.ayahNum, ms);
}

function loadChapter(src) {
  return new Promise((resolve, reject) => {
    const done = (fn) => () => {
      audioEl.removeEventListener('loadedmetadata', ok);
      audioEl.removeEventListener('error', fail);
      fn();
    };
    const ok = done(resolve);
    const fail = done(() => reject(new Error('audio failed to load')));
    audioEl.addEventListener('loadedmetadata', ok);
    audioEl.addEventListener('error', fail);
    audioEl.src = src;
    audioEl.load();
  });
}

async function startPlayback(surahNum, ayahNum, globalNum, startWordIdx, rerender, showToast, resumeMs) {
  if (!audioEl) {
    audioEl = new Audio();
    // keeps saving while the screen is off or the app is in the background
    audioEl.addEventListener('timeupdate', () => {
      if (audioEl.paused) return;
      savePosition();
      syncMedia();
    });
    // a phone call or unplugged headphones pauses the audio without going through our buttons
    audioEl.addEventListener('pause', () => {
      if (!positionLive || isAudioPaused || audioEl.ended) return;
      isAudioPaused = true;
      stopHighlightLoop();
      syncMedia();
      ui?.rerender();
    });
    // Listen buttons and the adhan take over from the recitation
    window.addEventListener('noor:other-audio', () => {
      if (!playingSurahNum || isAudioPaused) return;
      if (!positionLive) stopQuranAudio();
      else pauseQuranAudio();
      ui?.rerender();
    });
    window.addEventListener('pagehide', savePosition);
  }
  savePosition();
  positionLive = false;
  const token = ++playToken;
  audioEl.pause();
  playingLang = listenLanguage(ui.state);
  audioEl.onended = null;
  audioEl.onerror = null;

  showPlayerBriefly();
  playingSurahNum = surahNum;
  playingAyahNum = ayahNum;
  playingGlobalAyah = globalNum;
  activeWordIndex = startWordIdx || 1;
  isAudioPaused = false;
  syncMedia();
  rerender();

  if (playingLang !== 'ar') {
    activeChapterAudioMeta = null;
    activeWordIndex = 0;
    playTranslation(surahNum, ayahNum, globalNum, token, rerender, showToast);
    return;
  }

  const timingMeta = await fetchChapterTimings(surahNum);
  if (token !== playToken) return;

  // Use exact chapter recitation stream with word segments when available
  if (timingMeta && timingMeta.timestampsByAyah.has(ayahNum)) {
    activeChapterAudioMeta = timingMeta;
    const ts = timingMeta.timestampsByAyah.get(ayahNum);
    currentSingleAyahStopMs = playContinuous ? null : ts.to;

    let seekMs = resumeMs >= ts.from && resumeMs < ts.to ? resumeMs : ts.from;
    if (startWordIdx > 0 && Array.isArray(ts.segments)) {
      const seg = ts.segments.find((s) => s[0] === startWordIdx);
      if (seg) seekMs = seg[1];
    }

    try {
      if (audioSurah !== surahNum) {
        audioSurah = null;
        const saved = await readDownload(timingMeta.audioUrl);
        const blobUrl = saved ? URL.createObjectURL(await saved.blob()) : null;
        if (token !== playToken) return;
        await loadChapter(blobUrl || audioSource(timingMeta.audioUrl));
        if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl);
        audioBlobUrl = blobUrl;
        audioSurah = surahNum;
      }
    } catch {
      if (token !== playToken) return;
      activeChapterAudioMeta = null;
      playPerAyahFallback(surahNum, ayahNum, globalNum, rerender, showToast);
      return;
    }
    if (token !== playToken) return;

    audioEl.currentTime = Math.max(0, seekMs / 1000);
    audioEl.playbackRate = playbackRate;

    audioEl.onended = () => {
      positionLive = false;
      clearResume(surahNum); // finished: next time starts from the beginning
      stopQuranAudio();
      rerender();
    };

    try {
      await audioEl.play();
      if (token !== playToken) return;
      positionLive = true;
      savePosition();
      rerender();
      updateActiveAyahCardInDom(ayahNum);
      startHighlightLoop(rerender);
    } catch {
      if (token !== playToken) return;
      stopQuranAudio();
      rerender();
      showToast('Tap play again to allow audio playback');
    }
    return;
  }

  // Fallback: per-ayah MP3 with proportional word-sweep highlighting
  activeChapterAudioMeta = null;
  playPerAyahFallback(surahNum, ayahNum, globalNum, rerender, showToast);
}

const listenLanguage = (state) => (LISTEN_LANGUAGES[state.quran.listenLanguage] ? state.quran.listenLanguage : 'ar');

/** English or Tamil, one verse after another */
async function playTranslation(surahNum, ayahNum, globalNum, token, rerender, showToast) {
  currentSingleAyahStopMs = null;
  audioSurah = null;
  const last = SURAHS_META.find((s) => s.number === surahNum).ayahs;

  const started = () => {
    positionLive = true;
    savePosition();
    rerender();
    updateActiveAyahCardInDom(ayahNum);
  };
  const finished = () => {
    if (token !== playToken) return;
    if (playContinuous && ayahNum < last) {
      startPlayback(surahNum, ayahNum + 1, globalNum + 1, 0, rerender, showToast);
      return;
    }
    positionLive = false;
    if (ayahNum < last) saveResume(surahNum, ayahNum + 1, 0);
    else clearResume(surahNum);
    stopQuranAudio();
    rerender();
  };
  const failed = (message) => {
    if (token !== playToken) return;
    positionLive = false;
    stopQuranAudio();
    rerender();
    showToast(message);
  };

  const { name, url } = TRANSLATION_AUDIO[playingLang];
  const remote = url(surahNum, ayahNum, globalNum);
  const saved = await readDownload(remote);
  const blobUrl = saved ? URL.createObjectURL(await saved.blob()) : null;
  if (token !== playToken) {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    return;
  }
  if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl);
  audioBlobUrl = blobUrl;
  audioEl.src = blobUrl || remote;
  audioEl.playbackRate = playbackRate;
  audioEl.onended = finished;
  audioEl.onerror = () => failed(`${name} audio needs an internet connection`);
  try {
    await audioEl.play();
    if (token !== playToken) return;
    started();
    startHighlightLoop(rerender);
  } catch {
    failed(`${name} audio could not be played. Check your connection.`);
  }
}

function playPerAyahFallback(surahNum, ayahNum, globalNum, rerender, showToast) {
  currentSingleAyahStopMs = null;
  audioSurah = null;
  const token = playToken;
  audioEl.src = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`;
  audioEl.playbackRate = playbackRate;
  audioEl.onended = () => {
    if (playContinuous && currentSurahData?.number === surahNum) {
      const idx = currentSurahData.verses.findIndex((v) => v.numberInSurah === playingAyahNum);
      const next = currentSurahData.verses[idx + 1];
      if (next) {
        startPlayback(surahNum, next.numberInSurah, next.globalNumber, 0, rerender, showToast);
        return;
      }
      positionLive = false;
      clearResume(surahNum);
    }
    stopQuranAudio();
    rerender();
  };
  audioEl.onerror = () => {
    positionLive = false;
    stopQuranAudio();
    rerender();
    showToast('Download this surah, or connect to the internet, to listen');
  };
  audioEl.play().then(() => {
    positionLive = true;
    savePosition();
    rerender();
    startHighlightLoop(rerender);
  }).catch(() => {
    if (token !== playToken) return;
    stopQuranAudio();
    rerender();
  });
}

function pauseQuranAudio() {
  savePosition();
  isAudioPaused = true;
  if (audioEl) audioEl.pause();
  stopHighlightLoop();
  syncMedia();
}

function resumeQuranAudio(rerender) {
  if (!audioEl) return;
  isAudioPaused = false;
  audioEl.playbackRate = playbackRate;
  syncMedia();
  audioEl.play().then(() => {
    rerender();
    startHighlightLoop(rerender);
  }).catch(() => {});
}

function startHighlightLoop(rerender) {
  stopHighlightLoop();
  if (playingLang !== 'ar') {
    // recordings have no word timings: the translation is coloured at the pace of the audio
    const sweep = () => {
      if (!audioEl || audioEl.paused || isAudioPaused) return;
      const card = ayahCard(playingAyahNum);
      const sameLanguage = card?.querySelector('.ayah-english')?.lang === playingLang;
      if (sameLanguage && audioEl.duration > 0 && colours('colorTranslation')) {
        followWord(sweepWords(card, '[data-en-word]', Math.min(1, audioEl.currentTime / audioEl.duration)));
      }
      rafId = requestAnimationFrame(sweep);
    };
    rafId = requestAnimationFrame(sweep);
    return;
  }

  const tick = () => {
    if (!audioEl || audioEl.paused || isAudioPaused) return;

    const currentMs = audioEl.currentTime * 1000;

    if (activeChapterAudioMeta) {
      // Single-ayah stop guard
      if (!playContinuous && currentSingleAyahStopMs != null && currentMs >= currentSingleAyahStopMs) {
        // the single verse is done: continue from the one after it next time
        const next = activeChapterAudioMeta.timestampsByAyah.get(playingAyahNum + 1);
        positionLive = false;
        if (next) saveResume(playingSurahNum, next.ayahNum, next.from);
        else clearResume(playingSurahNum);
        stopQuranAudio();
        if (rerender) rerender();
        return;
      }

      // Find which ayah is currently playing
      const ts = findTimestampAtMs(activeChapterAudioMeta.orderedTimestamps, currentMs);
      if (ts) {
        if (ts.ayahNum !== playingAyahNum) {
          playingAyahNum = ts.ayahNum;
          const v = currentSurahData?.verses?.find((item) => item.numberInSurah === ts.ayahNum);
          if (v) playingGlobalAyah = v.globalNumber;
          updateActiveAyahCardInDom(ts.ayahNum);
        }
        const { wordIdx, fillPct } = findWordProgressInSegments(ts, currentMs);
        activeWordIndex = wordIdx;
        activeWordFillPct = fillPct;
        applyWordHighlightToDom(playingAyahNum, activeWordIndex, activeWordFillPct);
      }
    } else if (playingAyahNum && audioEl.duration > 0) {
      // Proportional character-weighted fallback for offline / non-segmented audio
      const { wordIdx, fillPct } = estimateWordProgressByDuration(
        playingAyahNum,
        audioEl.currentTime / audioEl.duration
      );
      activeWordIndex = wordIdx;
      activeWordFillPct = fillPct;
      applyWordHighlightToDom(playingAyahNum, activeWordIndex, activeWordFillPct);
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
}

function stopHighlightLoop() {
  if (rafId != null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function findWordProgressInSegments(ts, ms) {
  const segs = ts.segments;
  if (!Array.isArray(segs) || !segs.length) {
    const span = Math.max(1, ts.to - ts.from);
    return estimateWordProgressByDuration(ts.ayahNum, (ms - ts.from) / span);
  }
  let chosenSeg = segs[0];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (ms >= seg[1] && ms <= seg[2]) {
      const dur = Math.max(60, seg[2] - seg[1]);
      const fillPct = Math.min(100, Math.max(0, ((ms - seg[1]) / dur) * 100));
      return { wordIdx: seg[0], fillPct };
    }
    if (ms >= seg[1]) chosenSeg = seg;
  }
  const donePct = ms > chosenSeg[2] ? 100 : 0;
  return { wordIdx: chosenSeg[0] || 1, fillPct: donePct };
}

function estimateWordProgressByDuration(ayahNum, ratio) {
  const card = ayahCard(ayahNum);
  if (!card) return { wordIdx: 1, fillPct: 100 };
  const words = card.querySelectorAll('.q-word');
  if (!words.length) return { wordIdx: 1, fillPct: 100 };
  const clamped = Math.max(0, Math.min(0.999, ratio));
  const weights = Array.from(words).map((el) => Math.max(2, el.textContent.trim().length));
  const total = weights.reduce((a, b) => a + b, 0);
  let prev = 0;
  for (let i = 0; i < weights.length; i++) {
    const next = prev + weights[i] / total;
    if (clamped <= next) {
      const fillPct = Math.min(100, Math.max(0, ((clamped - prev) / (next - prev)) * 100));
      return { wordIdx: i + 1, fillPct };
    }
    prev = next;
  }
  return { wordIdx: words.length, fillPct: 100 };
}

let lastPaintKey = '';

// Which of the three texts is coloured while playing (Settings); all on unless switched off
const colours = (key) => ui?.state.quran[key] !== false;

// Keep the words being read on screen, but leave the page alone while the reader is scrolling it
let userScrolledAt = 0;
let followedAt = 0;
for (const type of ['wheel', 'touchmove']) {
  globalThis.addEventListener?.(type, () => { userScrolledAt = Date.now(); }, { passive: true });
}

/** The part of the screen not covered by the top bar, the player or the bottom menu */
function readingArea() {
  const bar = document.querySelector('.quran-player-bar.is-visible:not(.is-tucked)');
  const top = Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0, bar?.getBoundingClientRect().bottom || 0);
  const menu = document.getElementById('mobile-nav')?.getBoundingClientRect();
  return { top: top + 8, bottom: (menu?.height ? menu.top : window.innerHeight) - 8 };
}

/** A new verse: centred if it fits, otherwise from its first line */
function showVerse(card) {
  const { top, bottom } = readingArea();
  const box = card.getBoundingClientRect();
  const spare = Math.max(0, bottom - top - box.height);
  window.scrollBy({ top: box.top - top - spare / 2, behavior: 'smooth' });
  followedAt = Date.now();
}

/** A long verse: scroll on as the coloured word leaves the screen */
function followWord(word) {
  if (!word || Date.now() - userScrolledAt < 4000 || Date.now() - followedAt < 700) return;
  const { top, bottom } = readingArea();
  const box = word.getBoundingClientRect();
  if (box.top >= top && box.bottom <= bottom) return;
  window.scrollBy({ top: box.top - top - (bottom - top) / 4, behavior: 'smooth' });
  followedAt = Date.now();
}

/** Colours the words of transliteration or translation up to this point of the verse (0 to 1) */
function sweepWords(card, selector, ratio) {
  const words = card.querySelectorAll(selector);
  if (!words.length) return null;
  const exact = ratio * words.length;
  const active = Math.min(words.length, Math.max(1, Math.ceil(exact)));
  const fill = Math.round(Math.min(100, Math.max(0, (exact - (active - 1)) * 100)));
  words.forEach((el, idx) => {
    const pos = idx + 1;
    el.classList.toggle('is-sub-active', pos === active);
    el.classList.toggle('is-sub-passed', pos < active);
    if (pos === active) el.style.setProperty('--word-fill', `${fill}%`);
    else if (pos < active) el.style.setProperty('--word-fill', '100%');
    else el.style.removeProperty('--word-fill');
  });
  return words[active - 1];
}

const ayahCard = (ayahNum) =>
  document.querySelector(`.quran-reader[data-surah="${playingSurahNum}"] #ayah-${ayahNum}`);

function updateActiveAyahCardInDom(ayahNum) {
  lastPaintKey = '';
  document.querySelectorAll('.ayah-card.is-playing').forEach((el) => {
    el.classList.remove('is-playing');
    el.querySelectorAll('.q-word, .q-sub-word').forEach((w) => {
      w.classList.remove('is-word-active', 'is-word-passed', 'is-sub-active', 'is-sub-passed');
      w.style.removeProperty('--word-fill');
    });
  });
  const card = ayahCard(ayahNum);
  if (card) {
    card.classList.add('is-playing');
    showVerse(card);
  }
  const titleEl = document.getElementById('player-bar-title');
  const meta = SURAHS_META.find((s) => s.number === playingSurahNum);
  if (titleEl && meta && card) {
    titleEl.textContent = `${meta.english} • Ayah ${ayahNum}`;
  }
}

function applyWordHighlightToDom(ayahNum, wordIdx, fillPct = 100) {
  const roundedFill = Math.round(fillPct);
  const paintKey = `${ayahNum}:${wordIdx}:${roundedFill}`;
  if (paintKey === lastPaintKey) return;
  lastPaintKey = paintKey;

  const card = ayahCard(ayahNum);
  if (!card) return;

  const arWords = card.querySelectorAll('.q-word');
  const totalAr = arWords.length || 1;
  let activeArText = '';

  let followed = null;
  arWords.forEach((el, idx) => {
    if (!colours('colorArabic')) return;
    const pos = idx + 1;
    const isActive = pos === wordIdx;
    const isPassed = pos < wordIdx;
    if (el.classList.contains('is-word-active') !== isActive) {
      el.classList.toggle('is-word-active', isActive);
    }
    if (el.classList.contains('is-word-passed') !== isPassed) {
      el.classList.toggle('is-word-passed', isPassed);
    }
    if (isActive) {
      el.style.setProperty('--word-fill', `${roundedFill}%`);
      activeArText = el.textContent.trim();
      followed = el;
    } else if (isPassed) {
      el.style.setProperty('--word-fill', '100%');
    } else if (el.style.getPropertyValue('--word-fill')) {
      el.style.removeProperty('--word-fill');
    }
  });

  // Sweep highlight across transliteration and English sub-down translation smoothly
  const continuousPos = Math.max(0, wordIdx - 1 + roundedFill / 100);
  const progressRatio = Math.min(1, continuousPos / totalAr);
  for (const [key, selector] of [['colorTranslit', '[data-tr-word]'], ['colorTranslation', '[data-en-word]']]) {
    if (!colours(key)) continue;
    const word = sweepWords(card, selector, progressRatio);
    followed ||= word;
  }
  followWord(followed);

  const previewEl = document.getElementById('player-bar-word');
  if (previewEl && activeArText) {
    previewEl.textContent = `Reciting word ${wordIdx}/${totalAr}: ${activeArText}`;
  }
}

export function stopQuranAudio() {
  savePosition();
  positionLive = false;
  playToken += 1;
  hideMedia();
  stopHighlightLoop();
  lastPaintKey = '';
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  playingGlobalAyah = null;
  playingSurahNum = null;
  playingAyahNum = null;
  activeWordIndex = 0;
  playContinuous = false;
  isAudioPaused = false;
  currentSingleAyahStopMs = null;

  document.querySelectorAll('.ayah-card.is-playing').forEach((el) => el.classList.remove('is-playing'));
  document.querySelectorAll('.q-word, .q-sub-word').forEach((w) => {
    w.classList.remove('is-word-active', 'is-word-passed', 'is-sub-active', 'is-sub-passed');
    w.style.removeProperty('--word-fill');
  });
}

function toArabicIndic(num) {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('');
}
