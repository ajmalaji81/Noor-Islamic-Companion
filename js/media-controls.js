import { t as tr } from './i18n.js';
// The phone's media notification: a native plugin in the Android app, Media Session in browsers

let handler = () => {};
let listening = false;
let lastKey = '';

const native = () => globalThis.Capacitor?.Plugins?.NoorMedia;

export function onMediaAction(fn) {
  handler = fn;
  if (listening) return;
  listening = true;
  if (native()) {
    native().addListener('action', ({ action }) => handler(action));
    return;
  }
  const session = globalThis.navigator?.mediaSession;
  const map = { play: 'play', pause: 'pause', stop: 'stop', nexttrack: 'next', previoustrack: 'prev' };
  for (const [name, action] of Object.entries(map)) {
    try {
      session?.setActionHandler(name, () => handler(action));
    } catch {
      // this browser does not offer that button
    }
  }
}

export function showMedia({ title, subtitle, playing }) {
  const key = `${title}|${subtitle}|${playing}`;
  if (key === lastKey) return;
  lastKey = key;
  if (native()) {
    native().update({ title: tr(title), subtitle: tr(subtitle), playing }).catch(() => {});
    return;
  }
  const session = globalThis.navigator?.mediaSession;
  if (!session || !globalThis.MediaMetadata) return;
  session.metadata = new MediaMetadata({ title: tr(title), artist: tr(subtitle), artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  session.playbackState = playing ? 'playing' : 'paused';
}

export function hideMedia() {
  if (!lastKey) return;
  lastKey = '';
  if (native()) {
    native().stop().catch(() => {});
    return;
  }
  const session = globalThis.navigator?.mediaSession;
  if (session) {
    session.metadata = null;
    session.playbackState = 'none';
  }
}
