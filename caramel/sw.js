/* L'île de Caramel, sans connexion : le jeu reste dans le téléphone, et se met à jour tout seul quand il y a du réseau. */
const V = 'caramel-136a7b82ca', F = ["./", "three.min.js", "manifest.webmanifest", "fonts/dynapuff-latin-500-normal.woff2", "fonts/dynapuff-latin-700-normal.woff2", "fonts/dynapuff-latin-ext-500-normal.woff2", "fonts/dynapuff-latin-ext-700-normal.woff2", "fonts/fredoka-latin-400-normal.woff2", "fonts/fredoka-latin-500-normal.woff2", "fonts/fredoka-latin-600-normal.woff2", "fonts/fredoka-latin-ext-400-normal.woff2", "fonts/fredoka-latin-ext-500-normal.woff2", "fonts/fredoka-latin-ext-600-normal.woff2", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-48.png", "icones/icone-512p.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('caramel-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const page = async () => {
  const c = await caches.open(V);
  try { const r = await Promise.race([fetch('./', { cache: 'no-cache' }), new Promise((_, non) => setTimeout(non, 3500))]); if (r.ok) { c.put('./', r.clone()); return r; } } catch (e) { }
  return (await c.match('./')) || fetch('./');
};
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  if (r.mode === 'navigate') { const p = u.pathname.slice(new URL('./', location).pathname.length); if (p === '' || p === 'index.html') e.respondWith(page()); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r)));
});
