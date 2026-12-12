// Garde l'app sur le téléphone pour qu'elle s'ouvre vite, même avec un réseau faible.
const CACHE = 'recus-v33';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'apple-touch-icon.png', 'favicon.png', 'camera.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // le script de F : jamais en cache
  // Idée 13 (2026-12-12) : ouverture instantanée. On demande le réseau (pour les mises à jour), mais si la réponse
  // tarde plus de 1,2 s (garage, sous-sol), la copie gardée sur le téléphone s'affiche tout de suite.
  // La réponse du réseau, quand elle arrive, remplace la copie pour la prochaine ouverture.
  // Pages : toujours index.html (sans le lien personnel).
  const req = e.request.mode === 'navigate' ? new Request('index.html') : e.request;
  const reseau = fetch(req.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
    return r;
  });
  e.waitUntil(reseau.catch(() => {}));
  e.respondWith(new Promise(ok => {
    let fini = false;
    const garde = () => caches.match(req, { ignoreSearch: true });
    const minuterie = setTimeout(() => garde().then(c => { if (c && !fini) { fini = true; ok(c); } }), 1200);
    reseau.then(r => { if (!fini) { fini = true; clearTimeout(minuterie); ok(r); } })
          .catch(() => garde().then(c => { if (!fini) { fini = true; clearTimeout(minuterie); ok(c || Response.error()); } }));
  }));
});
