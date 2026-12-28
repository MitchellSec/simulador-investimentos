import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { FUNDOS, segundosDeCache } from '../api/cotacoes.js';

const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });
const quote = t => ({ ok: true, json: async () => ({ results: [{ symbol: t, regularMarketPrice: 9.5, regularMarketTime: '2026-12-28T17:00:00.000Z' }] }) });

test('devolve o preço de todos os fundos e não expõe o token', async t => {
  process.env.BRAPI_TOKEN = 'segredo'; let cab;
  t.mock.method(globalThis, 'fetch', async (u, o) => { cab = o.headers.Authorization; return quote(u.split('/').pop()); });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.equal(Object.keys(r.j.precos).length, FUNDOS.length); assert.equal(cab, 'Bearer segredo');
  assert.ok(!JSON.stringify(r.j).includes('segredo'));
});
test('um fundo com erro não derruba os outros', async t => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async u => u.endsWith('MXRF11') ? { ok: false, status: 401 } : quote(u.split('/').pop()));
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.j.precos.MXRF11, undefined); assert.equal(Object.keys(r.j.precos).length, FUNDOS.length - 1);
  assert.match(r.h['Cache-Control'], /s-maxage=1800/);
});
test('só aceita GET', async () => { assert.equal((await handler({ method: 'POST' }, resposta())).s, 405); });
test('cache curto no pregão e longo fora dele', () => {
  assert.equal(segundosDeCache(new Date('2026-12-28T17:00:00Z'), true), 10800);
  assert.equal(segundosDeCache(new Date('2026-12-27T17:00:00Z'), true), 43200);
});
