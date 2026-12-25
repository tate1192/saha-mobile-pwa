// Saha PWA service worker - hash'li bundle'lar icin cache, gezinme icin ag-oncelikli
// BASE is filled in at deploy time: '' for a domain root, '/saha' when the app
// is served under the customer's own Odoo domain (…/saha/).
const BASE = '__BASE__';
const CACHE = BASE ? `saha-shell-v1${BASE.replace(/\//g, '-')}` : 'saha-shell-v1';
const INDEX = `${BASE}/index.html`;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Gezinme istekleri: ag-oncelikli, cevrimdisi ise son index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(INDEX, copy));
          return res;
        })
        .catch(() => caches.match(INDEX).then((r) => r || Response.error())),
    );
    return;
  }

  // Hash'li statik dosyalar: cache-oncelikli
  if (url.pathname.startsWith(`${BASE}/_expo/`) || url.pathname.startsWith(`${BASE}/assets/`)) {
    event.respondWith(
      caches.match(req).then((hit) =>
        hit ||
        fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        }),
      ),
    );
  }
});
