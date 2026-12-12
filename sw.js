/* Borsa Defteri: çevrimdışı kabuk. Her yayında SURUM'u artır. Veri istekleri (Finnhub, aracı) önbelleğe alınmaz. */
const SURUM = 'defter2-v3';
const KABUK = ['./', 'index.html', 'css/stil.css', 'js/temel.js', 'js/hesap.js', 'js/ekranlar.js', 'js/hisse.js', 'js/uygulama.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SURUM).then(c => c.addAll(KABUK)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SURUM).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Önce ağ, olmazsa önbellek: güncel sürüm öncelikli, çevrimdışıyken kabuk açılır.
  e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(SURUM).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
