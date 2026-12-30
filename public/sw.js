// Abre o site mesmo sem internet. Sempre tenta a rede primeiro, para ninguém ficar preso em versão antiga.
// Preços e taxas, que são iguais para todo mundo, guardam a última resposta. Os registros da conta não passam por aqui.
const CACHE = 'simulador-1', PRECOS = 'precos-1';
const PAGINAS = ['/', '/tema.js', '/erros.js', '/estilo.css', '/config.js', '/comprovante.js', '/extrato.js', '/holerite.js', '/b3.js', '/calculo.js', '/app.js', '/fontes/hanken.woff2', '/icone.svg', '/icone-192.png', '/app.webmanifest', '/cotacoes.json', '/taxas.json', '/moedas.json', '/versao.json'];
// na primeira visita já guarda o app inteiro, para funcionar sem internet logo depois
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(PAGINAS.map(p => c.add(new Request(p, { cache: 'no-cache' })))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE && k !== PRECOS && k !== 'recebido').map(k => caches.delete(k)))).then(() => self.clients.claim())));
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
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/^\/api\/(cotacoes|moedas|taxas|dividendos|historico|credito)$/.test(u.pathname)) return e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(PRECOS).then(x => x.put(u.href, c))); }
    return r;
  }).catch(async () => (await caches.match(u.href)) || Response.error()));
  if (u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(u.origin + u.pathname, c))); }
    return r;
  }).catch(async () => (await caches.match(u.origin + u.pathname)) || Response.error()));
});
