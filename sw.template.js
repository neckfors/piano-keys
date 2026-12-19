// Service worker. sw.js is generated from sw.template.js by `py -3 -I build-sw.py` (fills in VERSION and FILES).
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'piano-keys-' + VERSION;

self.addEventListener('install', (e) => {
  // No skipWaiting here: a new version waits until the page asks (after the user taps Update).
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('piano-keys-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  else if (e.data === 'version') e.source.postMessage({ version: VERSION });
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // The page itself is cached as './', never 'index.html' (Cloudflare Pages redirects that one).
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true }))
    .then((hit) => hit || fetch(req)));
});
