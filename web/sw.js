// Guarda la app para que abra sin internet.
const CACHE = 'jj-specific-training-{{version}}';
const ARCHIVOS = ['./', 'manifest.webmanifest', 'iconos/icono.svg', 'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ARCHIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  const viejas = (nombres) => nombres.filter((n) => n.startsWith('jj-specific-training-') && n !== CACHE);
  e.waitUntil(caches.keys().then((nombres) => Promise.all(viejas(nombres).map((n) => caches.delete(n)))));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((guardado) => guardado ?? fetch(e.request)));
});
