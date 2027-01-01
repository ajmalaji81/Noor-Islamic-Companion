const CACHE_NAME = 'noor-app-v65';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/css/styles.css',
  '/css/animations.css',
  '/js/characters.js',
  '/js/recite.js',
  '/js/salah.js',
  '/js/salah3d.js',
  '/js/vendor/three.module.min.js',
  '/js/views/salah.js',
  '/js/data/salah-surahs.js',
  '/js/data/salah-shots.js',
  '/media/salah/manifest.json',
  '/js/data/recitations.js',
  '/js/app.js',
  '/js/i18n.js',
  '/js/update.js',
  '/js/location.js',
  '/js/translit.js',
  '/js/translit-ta.js',
  '/js/data/ta-ui.js',
  '/js/data/ta-content.js',
  '/js/data/ta-verses.js',
  '/js/prayer-calc.js',
  '/js/alarm.js',
  '/js/data/cities.js',
  '/js/data/surahs-meta.js',
  '/js/data/duas.js',
  '/js/data/duas-quran.js',
  '/js/data/rakat.js',
  '/js/data/quotes.js',
  '/js/data/quotes-quran.js',
  '/js/views/home.js',
  '/js/views/prayers.js',
  '/js/views/qibla.js',
  '/js/qibla-ar.js',
  '/js/views/quran.js',
  '/js/quran-store.js',
  '/js/media-controls.js',
  '/js/widgets.js',
  '/js/data/tamil-source.js',
  '/js/version.js',
  '/js/online-quotes.js',
  '/js/views/settings.js',
  '/js/views/rakat.js',
  '/js/views/duas.js',
  '/js/views/tasbih.js',
  '/js/views/quotes.js',
  '/js/views/mosques.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(// downloaded surahs must survive app updates
        keys.filter((k) => k !== CACHE_NAME && k !== 'noor-quran-audio').map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Audio is large and fetched in parts: let the browser handle it
  if (url.pathname.startsWith('/audio/') || /\.(mp4|webm)$/.test(url.pathname)) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () =>
        (await caches.match(event.request)) || caches.match(event.request, { ignoreSearch: true })
      )
  );
});
