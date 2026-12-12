// Service worker: guarda as telas para abrir rápido; dados (API) sempre vêm do servidor.
const CACHE = 'taf-v10';
const TELAS = ['./', 'index.html', 'cadastro.html', 'avaliador.html', 'ranking.html', 'resultados.html', 'app.css', 'config.js', 'common.js', 'vendor/qrcode.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(TELAS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/rest/')) return;
  // rede primeiro (pega atualizações), cache se estiver sem sinal
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request))
  );
});
