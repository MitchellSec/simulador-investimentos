import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import handler, { SERIES } from '../api/credito.js';
const { divida, parcelaDivida } = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({divida,parcelaDivida})');
const perto = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });

test('sem pagar, a dívida cresce em juros compostos', () => {
  perto(divida({ valor: 1000, taxa1: 0.05, meses: 12 }).at(-1).saldo, 1000 * 1.05 ** 12);
});
test('cartão: 1º mês no rotativo, depois parcelamento, e para no dobro', () => {
  const x = { valor: 1000, taxa1: 0.1531, taxa2: 0.0928, teto: 1000 };
  perto(divida({ ...x, meses: 2 }).at(-1).saldo, 1000 * 1.1531 * 1.0928);
  const L = divida({ ...x, meses: 24 });
  perto(L.at(-1).saldo, 2000); assert.ok(L.every(a => a.jurosTot <= 1000.001));
});
test('parcela fixa confere com a Tabela Price e zera a dívida', () => {
  const y = { valor: 1000, taxa1: 0.05, meses: 12 }, p = parcelaDivida(y);
  perto(p, 1000 * 0.05 / (1 - 1.05 ** -12));
  const L = divida({ ...y, paga: p }); assert.equal(L.length, 12); assert.equal(L.at(-1).saldo, 0);
  assert.equal(parcelaDivida({ valor: 1200, taxa1: 0, meses: 12 }), 100);
});
test('parcelar no cartão nunca passa do dobro', () => {
  const y = { valor: 1000, taxa1: 0.1531, taxa2: 0.0928, meses: 60, teto: 1000 }, L = divida({ ...y, paga: parcelaDivida(y) }), f = L.at(-1);
  assert.equal(f.saldo, 0); assert.ok(f.pagoTot <= 2000.01 && f.jurosTot <= 1000);
});
test('pagar menos que os juros não acaba com a dívida; no cartão, o limite faz acabar', () => {
  assert.ok(divida({ valor: 1000, taxa1: 0.07, meses: 720, paga: 70 }).at(-1).saldo > 999);
  assert.equal(divida({ valor: 1000, taxa1: 0.15, taxa2: 0.09, meses: 720, paga: 50, teto: 1000 }).at(-1).saldo, 0);
});
test('api devolve cada taxa com o mês, e deixa de fora a que falhou', async t => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async u => u.includes(`sgs.${SERIES.che}/`) ? { ok: false, status: 500 } : { ok: true, json: async () => [{ data: '01/10/2026', valor: '9' }, { data: '01/11/2026', valor: '9.28' }] });
  const r = await handler({ method: 'GET' }, resposta());
  assert.equal(r.s, 200); assert.deepEqual(r.j.taxas.par, { mes: '2026-11', v: 9.28 }); assert.equal(r.j.taxas.che, undefined); assert.match(r.h['Cache-Control'], /s-maxage=900/);
  assert.equal((await handler({ method: 'POST' }, resposta())).s, 405);
});
test('api responde 503 quando o Banco Central não responde', async t => {
  t.mock.method(console, 'warn', () => {}); t.mock.method(globalThis, 'fetch', async () => { throw new Error('fora'); });
  assert.equal((await handler({ method: 'GET' }, resposta())).s, 503);
});
