// Cambiare il numero quando cambia l'elenco FILES o una libreria in vendor/.
const CACHE = 'firma-v2';
const FILES = [
  './',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'vendor/pdfjs-3.11.174/pdf.min.js',
  'vendor/pdfjs-3.11.174/pdf.worker.min.js',
  'vendor/pdf-lib-1.17.1/pdf-lib.min.js',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function fromNetwork(e) {
  const r = await fetch(e.request);
  // I caratteri delle firme arrivano da un altro sito: la loro risposta è "opaque".
  if (r.ok || r.type === 'opaque') {
    const copy = r.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}));
  }
  return r;
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.protocol.startsWith('http')) return;
  const page = e.request.mode === 'navigate';
  const cached = () => caches.match(e.request, { ignoreSearch: page });
  // Le librerie hanno la versione nel percorso e non cambiano: prima la copia locale.
  if (url.origin === location.origin && url.pathname.includes('/vendor/')) {
    e.respondWith(cached().then(r => r || fromNetwork(e)));
    return;
  }
  e.respondWith(fromNetwork(e).catch(async () => (await cached()) || (page && await caches.match('./')) || Response.error()));
});
