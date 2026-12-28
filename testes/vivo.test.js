import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/vivo.js';
const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });

test('banco vivo e cópia em dia', async t => {
  let pedido; t.mock.method(globalThis, 'fetch', async (u, o) => { pedido = [u, o]; return { ok: true, json: async () => true }; });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.match(pedido[0], /supabase\.co\/rest\/v1\/rpc\/vivo$/); assert.ok(pedido[1].headers.apikey);
});
test('cópia atrasada ou banco parado vira 503', async t => {
  t.mock.method(console, 'error', () => {}); t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => false }));
  assert.equal((await handler({ method: 'GET' }, resposta())).s, 503);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('caiu'); });
  assert.equal((await handler({ method: 'GET' }, resposta())).s, 503);
});
