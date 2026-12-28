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
  t.mock.method(globalThis, 'fetch', async u => u.endsWith('MXRF11') ? { ok: false, status: 404 } : quote(u.split('/').pop()));
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.j.precos.MXRF11, undefined); assert.equal(Object.keys(r.j.precos).length, FUNDOS.length - 1);
  assert.match(r.h['Cache-Control'], /s-maxage=21600/);
});
test('só aceita GET', async () => { assert.equal((await handler({ method: 'POST' }, resposta())).s, 405); });
test('cache de 1 hora no pregão e, fora dele, até a bolsa abrir', () => {
  assert.equal(segundosDeCache(new Date('2026-12-28T17:00:00Z'), true), 3600);        // segunda, 14h
  assert.equal(segundosDeCache(new Date('2026-12-28T13:00:00Z'), true), 1800);        // segunda, 10h até 10h30
  assert.equal(segundosDeCache(new Date('2026-12-28T22:30:00Z'), true), 15 * 3600);   // segunda, 19h30 até terça, 10h30
  assert.equal(segundosDeCache(new Date('2026-12-26T01:30:00Z'), true), 60 * 3600);   // sexta, 22h30 até segunda, 10h30
});
test('cota esgotada ou chave inválida: para na primeira', async t => {
  t.mock.method(console, 'warn', () => {}); let n = 0;
  t.mock.method(globalThis, 'fetch', async () => { n++; return { ok: false, status: 429 }; });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(n, 1); assert.deepEqual(r.j.precos, {});
});
test('uma consulta por vez', async t => {
  let juntas = 0, max = 0;
  t.mock.method(globalThis, 'fetch', async u => { max = Math.max(max, ++juntas); await new Promise(r => setTimeout(r, 2)); juntas--; return quote(u.split('/').pop()); });
  await handler({ method: 'GET' }, resposta()); assert.equal(max, 1);
});
test('sem chave, não consulta', async t => {
  delete process.env.BRAPI_TOKEN; const f = t.mock.method(globalThis, 'fetch', async () => {});
  const r = await handler({ method: 'GET' }, resposta()); assert.equal(f.mock.callCount(), 0); assert.deepEqual(r.j.precos, {});
});
