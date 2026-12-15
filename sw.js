const CACHE_NAME = 'noor-app-v7';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/css/styles.css',
  '/js/app.js',
  '/js/prayer-calc.js',
  '/js/alarm.js',
  '/js/data/cities.js',
  '/js/data/surahs-meta.js',
  '/js/data/duas.js',
  '/js/data/rakat.js',
  '/js/data/quotes.js',
  '/js/views/home.js',
  '/js/views/prayers.js',
  '/js/views/qibla.js',
  '/js/views/quran.js',
  '/js/views/rakat.js',
  '/js/views/duas.js',
  '/js/views/tasbih.js',
  '/js/views/quotes.js',
  '/js/views/mosques.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
