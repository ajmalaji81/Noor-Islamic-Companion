/**
 * "Listen" buttons for duas and quotes.
 * Quran text: Alafasy's recitation, cut to the words shown.
 * Other duas: the device's Arabic text-to-speech voice.
 */
import { audioSource } from './quran-store.js';
import { DUAS } from './data/duas.js';
import { INSPIRATION_QUOTES } from './data/quotes.js';
import { RECITATIONS } from './data/recitations.js';

const ARABIC = new Map([...DUAS, ...INSPIRATION_QUOTES].filter((x) => x.arabic).map((x) => [x.id, x.arabic]));

let playingId = null;
let audio = null;
let timer = null;

const label = (id) =>
  id === playingId ? '⏹ Stop' : RECITATIONS[id] ? '🔊 Listen' : '🔊 Listen (computer voice)';

/** Adds words from another screen; entries with a `cut` use the recitation. */
export function registerRecitations(items) {
  for (const { id, arabic, cut } of items) {
    ARABIC.set(id, arabic);
    if (cut) RECITATIONS[id] = cut;
  }
}

const arabicVoice = () => globalThis.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith('ar'));
export const canRecite = (id) => Boolean(RECITATIONS[id] || arabicVoice());
export const recitingId = () => playingId;

export function startRecite(id, showToast) {
  stopRecite();
  globalThis.dispatchEvent?.(new Event('noor:other-audio'));
  playingId = id;
  refreshButtons();
  if (RECITATIONS[id]) playRecitation(id, RECITATIONS[id], showToast);
  else speak(id, showToast);
}

export function reciteButton(id) {
  if (!ARABIC.has(id)) return '';
  const title = RECITATIONS[id] ? 'Recited by Mishary Alafasy' : 'Read by your device voice, not a reciter';
  return `<button type="button" class="btn btn-soft btn-sm" data-recite="${id}" title="${title}">${label(id)}</button>`;
}

function refreshButtons() {
  document.querySelectorAll('[data-recite]').forEach((btn) => {
    btn.textContent = label(btn.dataset.recite);
  });
}

export function stopRecite() {
  clearInterval(timer);
  if (audio) {
    audio.onpause = audio.onended = audio.onerror = null;
    audio.pause();
    audio = null;
  }
  if (playingId) {
    playingId = null;
    globalThis.speechSynthesis?.cancel();
    refreshButtons();
  }
}

// If the bundled file is missing, play the whole verse(s) from the online CDN
function playOnline(id, ayahs, showToast, index = 0) {
  if (playingId !== id) return;
  if (index >= ayahs.length) return stopRecite();
  audio = new Audio(`https://cdn.islamic.network/quran/audio/128/ar.alafasy/${ayahs[index]}.mp3`);
  audio.onended = () => playOnline(id, ayahs, showToast, index + 1);
  const fail = () => {
    stopRecite();
    showToast('Recitation could not be played. Check your connection.');
  };
  audio.onerror = fail;
  audio.play().catch((err) => err.name !== 'AbortError' && playingId === id && fail());
}

function playRecitation(id, { surah, startMs, endMs, ayahs }, showToast) {
  const end = endMs / 1000;
  const player = new Audio(`${audioSource(`/audio/quran/${surah}.mp3`)}#t=${startMs / 1000},${end}`);
  audio = player;
  let fellBack = false;
  const fallback = () => {
    if (fellBack || audio !== player) return;
    fellBack = true;
    clearInterval(timer);
    player.onpause = player.onended = player.onerror = null;
    showToast('Playing the full verse online');
    playOnline(id, ayahs, showToast);
  };
  player.onerror = fallback;
  player.onended = player.onpause = () => audio === player && stopRecite();
  timer = setInterval(() => player.currentTime >= end && stopRecite(), 50);
  player.play().catch((err) => {
    if (err.name === 'AbortError' || audio !== player) return;
    if (err.name !== 'NotAllowedError') return fallback();
    stopRecite();
    showToast('Tap Listen again to allow sound');
  });
}

function speak(id, showToast) {
  const synth = globalThis.speechSynthesis;
  const voices = synth?.getVoices() || [];
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
  if (!synth || (voices.length && !voice)) {
    stopRecite();
    showToast('This device has no Arabic voice. Add Arabic in its text-to-speech settings.');
    return;
  }
  const utterance = new SpeechSynthesisUtterance(ARABIC.get(id));
  utterance.lang = voice?.lang || 'ar-SA';
  if (voice) utterance.voice = voice;
  utterance.rate = 0.75;
  utterance.onend = () => playingId === id && stopRecite();
  utterance.onerror = () => {
    if (playingId !== id) return;
    stopRecite();
    showToast('The Arabic voice could not play on this device');
  };
  synth.cancel();
  synth.speak(utterance);
}

export function bindReciteButtons(root, showToast) {
  globalThis.speechSynthesis?.getVoices(); // voices load lazily
  root.querySelectorAll('[data-recite]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.recite;
      const wasPlaying = playingId === id;
      if (wasPlaying) stopRecite();
      else startRecite(id, showToast);
    });
  });
}
