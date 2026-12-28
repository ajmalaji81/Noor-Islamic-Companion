// Where the listener stopped in each surah, and surahs downloaded for offline use

const RESUME_KEY = 'noor_quran_resume_v1';
export const AUDIO_CACHE = 'noor-quran-audio';
export const EDITIONS = ['en.sahih', 'en.asad', 'en.yusufali', 'en.pickthall', 'ta.omar'];

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(RESUME_KEY)) || {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(RESUME_KEY, JSON.stringify(all));
  } catch {
    // storage full or blocked: resume is skipped
  }
}

export const getResume = (surah) => readAll()[surah] || null;

export function saveResume(surah, ayah, ms = 0) {
  writeAll({ ...readAll(), [surah]: { ayah, ms: Math.round(ms) } });
}

export function clearResume(surah) {
  const all = readAll();
  delete all[surah];
  writeAll(all);
}

/** Verse number typed by the user (Western or Arabic digits), or null if out of range */
export function parseVerseNumber(text, max) {
  const clean = String(text ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660);
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  return n >= 1 && n <= max ? n : null;
}

/** Verse playing at this time. A verse ends where the next one starts, so `to` is excluded. */
export function findTimestampAtMs(ordered, ms) {
  return ordered.find((t) => ms < t.to) || ordered[ordered.length - 1] || null;
}

// The Android app ships only these short surahs (see scripts/prepare-www.mjs); the rest are downloaded
export const APP_SURAHS = [1, 112, 113, 114];
const AUDIO_HOST = 'https://raw.githubusercontent.com/ajmalaji81/Noor-Islamic-Companion/main/';
export const isNativeApp = () => Boolean(globalThis.Capacitor?.isNativePlatform?.());
export const isInApp = (n) => isNativeApp() && APP_SURAHS.includes(n);

/** Where to get a recitation file that may not be inside the Android app */
export function audioSource(path, native = isNativeApp()) {
  const m = String(path).match(/^\/?audio\/quran\/(\d+)\.mp3$/);
  return native && m && !APP_SURAHS.includes(Number(m[1])) ? `${AUDIO_HOST}audio/quran/${m[1]}.mp3` : path;
}

export const tamilAudioUrl = (surah, ayah) =>
  `https://d.quranenc.com/data/audio/tamil_omar_brief/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;

const tamilMarker = (n) => `/offline/tamil/${n}`;

/** Surahs whose Tamil audio is fully saved */
export async function downloadedTamil() {
  const found = new Set();
  if (!globalThis.caches) return found;
  const cache = await caches.open(AUDIO_CACHE);
  for (const req of await cache.keys()) {
    const m = new URL(req.url).pathname.match(/^\/offline\/tamil\/(\d+)$/);
    if (m) found.add(Number(m[1]));
  }
  return found;
}

/** One file per verse. Files already saved are skipped, so a retry carries on where it stopped. */
export async function downloadTamilAudio(n, verses, onProgress) {
  const cache = await caches.open(AUDIO_CACHE);
  let next = 1;
  let done = 0;
  let failure = null;
  const worker = async () => {
    while (!failure && next <= verses) {
      const url = tamilAudioUrl(n, next++);
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await cache.put(url, res);
        }
        done += 1;
        onProgress(Math.min(99, Math.floor((done / verses) * 100)));
      } catch (e) {
        failure = e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, verses) }, worker));
  if (failure) throw failure;
  // Written last, so a half-finished download never shows as saved
  await cache.put(new URL(tamilMarker(n), location.origin + '/').href, new Response('ok'));
  navigator.storage?.persist?.();
}

const marker = (n) => `/offline/surah/${n}`;

export async function downloadedSurahs() {
  const found = new Set();
  if (!globalThis.caches) return found;
  const cache = await caches.open(AUDIO_CACHE);
  for (const req of await cache.keys()) {
    const m = new URL(req.url).pathname.match(/^\/offline\/surah\/(\d+)$/);
    if (m) found.add(Number(m[1]));
  }
  return found;
}

/** A downloaded copy of a file, or null */
export async function readDownload(path) {
  if (!globalThis.caches) return null;
  try {
    const cache = await caches.open(AUDIO_CACHE);
    return (await cache.match(new URL(path, location.origin + '/').href)) || null;
  } catch {
    return null;
  }
}

/** Saves one surah: audio, word timings and every translation */
export async function downloadSurah(n, onProgress) {
  const cache = await caches.open(AUDIO_CACHE);
  const url = (path) => new URL(path, location.origin + '/').href;
  const get = async (path) => {
    const res = await fetch(url(path));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  };

  const timingPath = `data/timings/${n}.json`;
  const timing = await (await get(timingPath)).clone().json();
  const { audio_url: audioUrl, file_size: fileSize } = timing.audio_file;

  const res = await get(audioSource(audioUrl));
  const exact = Number(res.headers.get('Content-Length')) || 0;
  const total = exact || Number(fileSize) || 0; // the listed size is only good enough for the progress circle
  let received = 0;
  const reader = res.body.getReader();
  const counted = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        if (exact && received < exact) controller.error(new Error('Download was cut short'));
        else controller.close();
        return;
      }
      received += value.byteLength;
      if (total) onProgress(Math.min(99, Math.floor((received / total) * 100)));
      controller.enqueue(value);
    }
  });
  await cache.put(url(`audio/quran/${n}.mp3`), new Response(counted, { headers: { 'Content-Type': 'audio/mpeg' } }));

  for (const path of [timingPath, ...EDITIONS.map((e) => `data/quran/${e}/${n}.json`)]) {
    await cache.put(url(path), await get(path));
  }
  // Written last, so a half-finished download never shows as saved
  await cache.put(url(marker(n)), new Response('ok'));
  navigator.storage?.persist?.();
}
