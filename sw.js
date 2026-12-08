// Garde l'app sur le téléphone pour qu'elle s'ouvre vite, même avec un réseau faible.
const CACHE = 'recus-v21';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'apple-touch-icon.png', 'favicon.png', 'camera.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // le script de F : jamais en cache
  // Réseau d'abord (pour recevoir les mises à jour), sinon la copie gardée.
  // Pages : toujours index.html (sans le lien personnel), revalidé auprès du serveur.
  const req = e.request.mode === 'navigate' ? new Request('index.html') : e.request;
  e.respondWith(fetch(req.url, { cache: 'no-cache' }).then(r => {
    const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); return r;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
