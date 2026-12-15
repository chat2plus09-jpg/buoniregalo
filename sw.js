const CACHE = 'massaggi-v17';
const STATO = 'massaggi-stato';
const FILES = ['./', './index.html', './autorizza.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== STATO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  // le richieste esterne (notifiche e risposte su ntfy, font) non passano mai dalla cache
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r && r.ok && !new URL(e.request.url).search) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })
      .then(m => m || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});

self.addEventListener('periodicsync', e => { if (e.tag === 'promemoria') e.waitUntil(promemoria()); });
async function promemoria() {
  try {
    const c = await caches.open(STATO), r = await c.match('stato.json'); if (!r) return;
    const s = await r.json();
    if (!s.rem || !s.restanti || self.Notification.permission !== 'granted') return;
    if (Date.now() - s.base < s.giorni * 864e5) return;
    await self.registration.showNotification('Massaggi', { body: 'Hai ancora ' + s.restanti + (s.restanti === 1 ? ' buono' : ' buoni') + ', quando ti va. Nessuna fretta.', tag: 'promemoria', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
    s.base = Date.now(); await c.put('stato.json', new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json' } }));
  } catch (err) {}
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
