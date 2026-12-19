// Service worker. sw.js is generated from sw.template.js by `py -3 -I build-sw.py` (fills in VERSION and FILES).
const VERSION = '2026.12.19.7';
const FILES = [
 "./",
 "manifest.webmanifest",
 "css/app.css",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon.svg",
 "js/app.js",
 "js/audio.js",
 "js/keys.js",
 "js/lesson.js",
 "js/lessons.js",
 "js/midi.js",
 "js/piano.js",
 "js/pitch.js",
 "js/play.js",
 "js/practice.js",
 "js/staff.js",
 "js/store.js",
 "samples/A3.mp3",
 "samples/A4.mp3",
 "samples/A5.mp3",
 "samples/C4.mp3",
 "samples/C5.mp3",
 "samples/C6.mp3",
 "samples/Ds4.mp3",
 "samples/Ds5.mp3",
 "samples/Fs4.mp3",
 "samples/Fs5.mp3"
];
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
  // The page itself is cached as './', never 'index.html'.
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true }))
    .then((hit) => hit || fetch(req)));
});
