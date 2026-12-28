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
  assert.match(r.h['Cache-Control'], /s-maxage=21600/);
});
test('só aceita GET', async () => { assert.equal((await handler({ method: 'POST' }, resposta())).s, 405); });
test('cache de 4 horas no pregão e, fora dele, até a bolsa abrir', () => {
  assert.equal(segundosDeCache(new Date('2026-12-28T17:00:00Z'), true), 14400);       // segunda, 14h
  assert.equal(segundosDeCache(new Date('2026-12-28T22:30:00Z'), true), 15 * 3600);   // segunda, 19h30 até terça, 10h30
  assert.equal(segundosDeCache(new Date('2026-12-26T01:30:00Z'), true), 60 * 3600);   // sexta, 22h30 até segunda, 10h30
});
test('um mês inteiro cabe na cota gratuita', () => {
  let t = new Date('2026-12-01T03:00:00Z').getTime(), n = 0; const fim = new Date('2027-01-01T03:00:00Z').getTime();
  while (t < fim) { n += FUNDOS.length; t += segundosDeCache(new Date(t), true) * 1000; }
  assert.ok(n <= 700, `${n} consultas`);
});
