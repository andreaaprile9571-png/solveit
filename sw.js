// Cache per giocare offline. Cambia VERSION a ogni rilascio, così i telefoni scaricano i file nuovi.
const VERSION = 'solveit-v6';
const SHELL = ['./', 'index.html', 'style.css', 'banda.css', 'motore.js', 'gioco.js', 'manifest.webmanifest',
  'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts/fonts.css',
  'fonts/special-elite-latin-400-normal.woff2', 'fonts/courier-prime-latin-400-normal.woff2', 'fonts/courier-prime-latin-700-normal.woff2',
  'fonts/source-serif-4-latin-400-normal.woff2', 'fonts/source-serif-4-latin-600-normal.woff2', 'fonts/source-serif-4-latin-400-italic.woff2'];
// 'reload' salta la cache del browser: senza, la versione nuova potrebbe salvare file vecchi
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// lo stesso indirizzo github.io può ospitare altre app: si cancellano solo le cache di SolveIt
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('solveit-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) c.put(e.request, res.clone());
    return res;
  }))));
});
