/**
 * Phaser — Zero-Dependency Offline Field Service Worker (sw.js)
 * Precaches the complete vanilla HTML, CSS, ES modules, AudioWorklet, and PWA icons
 * so field recording works reliably with zero cellular or Wi-Fi signal.
 */

const CACHE_NAME = 'phaser-field-wave2-261-pages';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './fonts/bricolage-grotesque-latin-wght-normal.woff2',
  './fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  './fonts/ibm-plex-mono-latin-500-normal.woff2',
  './js/app.js',
  './js/key-hint.js',
  './js/key-estimator.js',
  './js/transport.js',
  './js/capture-engine.js',
  './js/dsp-worklet.js',
  './js/lumen-renderer.js',
  './js/data-contract.js',
  './js/instrument-engine.js',
  './js/midi-manager.js',
  './js/sequencer-engine.js',
  './js/forge-sketches.js',
  './js/forge-view.js',
  './icon.svg',
  './apple-touch-icon.png',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && (key.startsWith('phaser-field-') || key === 'phaser-fonts-v1'))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Same-origin app shell & ES modules: Network-first with offline cache fallback
  // Prevents stale HTML/JS split-brain after upgrades while staying 100% offline-capable.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
  }
});
