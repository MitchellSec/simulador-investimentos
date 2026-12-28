// Abre o site mesmo sem internet. Sempre tenta a rede primeiro, para ninguém ficar preso em versão antiga.
// Conta, preços e taxas nunca são guardados aqui.
const CACHE = 'simulador-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(u.origin + u.pathname, c))); }
    return r;
  }).catch(async () => (await caches.match(u.origin + u.pathname)) || Response.error()));
});
