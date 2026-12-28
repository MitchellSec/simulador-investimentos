import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/taxas.js';
const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });
const V = { 432: '13.75', 4389: '13.65', 195: '0.6694' };
const falso = troca => async u => { if (u.includes('sgs.4391')) return { ok: true, json: async () => [{ data: '01/11/2026', valor: '0.97' }, { data: '01/01/2999', valor: '0.10' }] }; const id = u.match(/sgs\.(\d+)/)[1]; return { ok: true, json: async () => [{ data: '23/12/2026', valor: (troca || {})[id] ?? V[id] }] }; };

test('devolve as três taxas', async t => {
  t.mock.method(globalThis, 'fetch', falso());
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.deepEqual([r.j.selic, r.j.cdi, r.j.poupanca], [13.75, 13.65, 0.6694]);
  assert.deepEqual(r.j.cdiMes, { '2026-11': 0.97 });
});
test('valor estranho vira erro com cache curto', async t => {
  t.mock.method(console, 'warn', () => {}); t.mock.method(globalThis, 'fetch', falso({ 195: '66.9' }));
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 503); assert.match(r.h['Cache-Control'], /s-maxage=900/);
});
