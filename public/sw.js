// Abre o site mesmo sem internet. Sempre tenta a rede primeiro, para ninguém ficar preso em versão antiga.
// Conta, preços e taxas nunca são guardados aqui.
const CACHE = 'simulador-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE && k !== 'recebido').map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Comprovante enviado pelo Compartilhar: fica guardado só até a página ler, e é apagado em seguida
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname === '/receber') return e.respondWith((async () => {
    try {
      const f = await e.request.formData(), a = f.get('arquivo'), t = [f.get('titulo'), f.get('texto')].filter(Boolean).join('\n');
      const c = await caches.open('recebido');
      if (a && a.size) await c.put('recebido', new Response(a, { headers: { 'Content-Type': a.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(String(a.name || '').slice(-80)) } }));
      else if (t) await c.put('recebido', new Response(t, { headers: { 'Content-Type': 'text/plain;charset=utf-8' } }));
    } catch {}
    return Response.redirect('/?recebido=1#despesas', 303);
  })());
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(u.origin + u.pathname, c))); }
    return r;
  }).catch(async () => (await caches.match(u.origin + u.pathname)) || Response.error()));
});
