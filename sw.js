// The service worker: keeps a full copy of the app on the phone.
// The version and file list come from offline-files.js, which
// tools/prepare.ps1 writes. Don't edit that list by hand.
importScripts('offline-files.js');

const PREFIX = 'game-on-';
const CACHE = PREFIX + self.OFFLINE_VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // "reload" skips the browser's old copies, so a version is never a mix.
    await cache.addAll(self.OFFLINE_FILES.map((file) => new Request(file, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'use-new-version') self.skipWaiting();
});

// Saved copy first, so a weak signal never makes anyone wait.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? './' : request;
    return (await cache.match(key, { ignoreSearch: true })) ?? fetch(request);
  })());
});
