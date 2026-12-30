import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler, { proxima } from '../api/cotacoes.js';

const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });

test('devolve os preços guardados no banco', async t => {
  let u; t.mock.method(globalThis, 'fetch', async x => { u = x; return { ok: true, json: async () => [{ t: 'MXRF11', p: '9.11', em: '2026-12-28T17:00:00+00:00', var: '-1.5', var_dias: 89 }, { t: 'HGLG11', p: '150', em: '2026-12-28T17:00:00+00:00', var: null, var_dias: null }] }; });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.match(u, /supabase\.co\/rest\/v1\/precos/);
  assert.deepEqual(r.j.precos, { MXRF11: { p: 9.11, em: '2026-12-28T17:00:00.000Z', v: -1.5, d: 89 }, HGLG11: { p: 150, em: '2026-12-28T17:00:00.000Z' } }); assert.ok(r.j.proxima);
});
test('banco fora do ar vira 503, sem cache', async t => {
  t.mock.method(console, 'error', () => {}); t.mock.method(globalThis, 'fetch', async () => { throw new Error('caiu'); });
  const r = await handler({ method: 'GET' }, resposta()); assert.equal(r.s, 503); assert.equal(r.h['Cache-Control'], undefined);
});
test('só aceita GET', async () => { assert.equal((await handler({ method: 'POST' }, resposta())).s, 405); });
test('próximo horário', () => {
  const p = x => proxima(new Date(x)).toISOString();
  assert.equal(p('2026-12-28T13:00:00Z'), '2026-12-28T13:30:00.000Z'); // segunda, 10h
  assert.equal(p('2026-12-28T13:30:00Z'), '2026-12-28T14:30:00.000Z'); // 10h30 em ponto
  assert.equal(p('2026-12-28T21:00:00Z'), '2026-12-28T21:30:00.000Z'); // 18h
  assert.equal(p('2026-12-28T21:30:00Z'), '2026-12-29T13:30:00.000Z'); // 18h30
  assert.equal(p('2026-12-29T01:30:00Z'), '2026-12-29T13:30:00.000Z'); // segunda, 22h30
  assert.equal(p('2026-12-26T01:30:00Z'), '2026-12-28T13:30:00.000Z'); // sexta à noite
});
test('o catálogo do banco é o mesmo do arquivo e cabe na cota gratuita', () => {
  const ler = c => readFileSync(new URL('../' + c, import.meta.url), 'utf8');
  const antes = ler('supabase/migrations/20261228203000_precos.sql'), sql = ler('supabase/migrations/20261230120000_catalogo.sql') + ler('supabase/migrations/20261230130000_catalogo_150.sql');
  const [, de, ate] = ler('supabase/migrations/20261230140000_de_hora_em_hora.sql').match(/'30 (\d+)-(\d+) \* \* 1-5'/), vezes = ate - de + 1;
  const banco = [...(antes + sql).matchAll(/\('([A-Z]{4}11)'\)/g)].map(m => m[1]).sort();
  const { ativos } = JSON.parse(ler('public/cotacoes.json'));
  assert.equal(vezes, 9); assert.ok((3 * (vezes - 1) + 5) * 23 <= 990);
  assert.deepEqual(banco, ativos.map(a => a.t).sort()); assert.equal(new Set(banco).size, banco.length);
  for (const a of ativos) assert.ok(a.n && a.seg && a.p > 0 && a.d12 > 0 && a.d12 < a.p / 2 && (a.pvp === undefined || a.pvp > 0) && /^\d\d\/\d\d\/\d{4}$/.test(a.com), a.t);
});
