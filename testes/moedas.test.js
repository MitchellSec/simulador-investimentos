import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler, { MOEDAS } from '../api/moedas.js';
const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });
const L = [['2026-12-30 10:02:22.4', 5.6568], ['2026-12-29 10:06:12.1', 5.6751], ['2026-12-29 13:07:21.3', 5.6797], ['2026-12-30 11:00:00', 0]];
const falso = ruim => async u => ({ ok: !ruim?.some(m => u.includes(`%27${m}%27`)), status: 500, json: async () => ({ value: L.map(([dataHoraCotacao, cotacaoVenda]) => ({ dataHoraCotacao, cotacaoVenda })) }) });

test('fica o último valor de cada dia, em ordem, e valor zerado sai', async t => {
  t.mock.method(globalThis, 'fetch', falso());
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.deepEqual(Object.keys(r.j.moedas), MOEDAS);
  assert.deepEqual(r.j.moedas.USD, { v: 5.6568, em: '2026-12-30T10:02-03:00', h: [['2026-12-29', 5.6797], ['2026-12-30', 5.6568]] });
});
test('se uma moeda falha, as outras seguem, com cache curto', async t => {
  t.mock.method(console, 'warn', () => {}); t.mock.method(globalThis, 'fetch', falso(['JPY']));
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.equal(r.j.moedas.JPY, undefined); assert.match(r.h['Cache-Control'], /s-maxage=120/);
});
test('sem nenhuma resposta avisa o erro', async t => {
  t.mock.method(console, 'warn', () => {}); t.mock.method(globalThis, 'fetch', falso(MOEDAS));
  assert.equal((await handler({ method: 'GET' }, resposta())).s, 503);
});
test('o arquivo de reserva tem as dez moedas', () => {
  const m = JSON.parse(readFileSync(new URL('../public/moedas.json', import.meta.url))).moedas;
  for (const k of MOEDAS) assert.ok(m[k].v > 0 && m[k].h.length > 1 && m[k].em, k);
});
