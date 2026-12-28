import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/historico.js';

const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });

test('devolve os dias em ordem', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => [{ dia: '2026-12-28', p: '9.11' }, { dia: '2026-12-23', p: '9.05' }] }));
  const r = await handler({ method: 'GET', query: { t: 'MXRF11' } }, resposta());
  assert.deepEqual(r.j, { t: 'MXRF11', dias: [['2026-12-23', 9.05], ['2026-12-28', 9.11]] });
});
test('recusa fundo inválido sem consultar o banco', async t => {
  const f = t.mock.method(globalThis, 'fetch', async () => {});
  for (const x of [undefined, '', 'mxrf11', 'MXRF11&select=*', ['MXRF11']]) assert.equal((await handler({ method: 'GET', query: { t: x } }, resposta())).s, 400);
  assert.equal(f.mock.callCount(), 0);
});
