import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler, { proxima } from '../api/cotacoes.js';

const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });

test('devolve os preços guardados no banco', async t => {
  let u; t.mock.method(globalThis, 'fetch', async x => { u = x; return { ok: true, json: async () => [{ t: 'MXRF11', p: '9.11', em: '2026-12-28T17:00:00+00:00' }] }; });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.match(u, /supabase\.co\/rest\/v1\/precos/);
  assert.deepEqual(r.j.precos, { MXRF11: { p: 9.11, em: '2026-12-28T17:00:00.000Z' } }); assert.ok(r.j.proxima);
});
test('banco fora do ar vira 503, sem cache', async t => {
  t.mock.method(console, 'error', () => {}); t.mock.method(globalThis, 'fetch', async () => { throw new Error('caiu'); });
  const r = await handler({ method: 'GET' }, resposta()); assert.equal(r.s, 503); assert.equal(r.h['Cache-Control'], undefined);
});
test('só aceita GET', async () => { assert.equal((await handler({ method: 'POST' }, resposta())).s, 405); });
test('próximo horário', () => {
  const p = x => proxima(new Date(x)).toISOString();
  assert.equal(p('2026-12-28T13:00:00Z'), '2026-12-28T13:30:00.000Z'); // segunda, 10h
  assert.equal(p('2026-12-28T13:30:00Z'), '2026-12-28T15:00:00.000Z'); // 10h30 em ponto
  assert.equal(p('2026-12-28T21:00:00Z'), '2026-12-29T13:30:00.000Z'); // 18h
  assert.equal(p('2026-12-29T01:30:00Z'), '2026-12-29T13:30:00.000Z'); // segunda, 22h30
  assert.equal(p('2026-12-26T01:30:00Z'), '2026-12-28T13:30:00.000Z'); // sexta à noite
});
test('os horários do banco cabem na cota gratuita', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261228203000_precos.sql', import.meta.url), 'utf8');
  const vezes = [...sql.matchAll(/cron\.schedule\('[^']+', '\d+ ([\d,]+) \* \* 1-5'/g)].reduce((s, m) => s + m[1].split(',').length, 0);
  const fundos = sql.match(/values (\('[A-Z]{4}11'\),?)+/)[0].split('),').length;
  assert.equal(vezes, 6); assert.equal(fundos, 7); assert.ok(vezes * fundos * 23 <= 990);
});
