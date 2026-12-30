import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const c = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({despesaNoMes, despesasDoMes, porCategoria, mesMais, parcelasAbertas})');
const d = (x) => ({ id: 'a', n: 'x', v: 10, c: 'out', rep: 'n', pg: [], ...x });

test('despesa avulsa cai só no próprio mês', () => {
  const x = d({ data: '2026-12-05' });
  assert.equal(c.despesaNoMes(x, '2026-12').quando, '2026-12-05');
  assert.equal(c.despesaNoMes(x, '2026-11'), null);
  assert.equal(c.despesaNoMes(x, '2027-01'), null);
});
test('conta de todo mês respeita o fim e o tamanho do mês', () => {
  const x = d({ data: '2026-10-31', rep: 'm', ate: '2027-02' });
  assert.equal(c.despesaNoMes(x, '2026-09'), null);
  assert.equal(c.despesaNoMes(x, '2026-11').quando, '2026-11-30');
  assert.equal(c.despesaNoMes(x, '2027-02').quando, '2027-02-28');
  assert.equal(c.despesaNoMes(x, '2027-03'), null);
});
test('parcelada para na última parcela', () => {
  const x = d({ data: '2026-11-10', rep: 'p', x: 3 });
  assert.equal(c.despesaNoMes(x, '2027-01').k, 3);
  assert.equal(c.despesaNoMes(x, '2027-02'), null);
});
test('soma por categoria, da maior para a menor', () => {
  const l = c.despesasDoMes([d({ data: '2026-12-01', v: .1 }), d({ data: '2026-12-02', v: .2 }), d({ data: '2026-12-03', v: 5, c: 'mer' })], '2026-12');
  assert.equal(JSON.stringify(c.porCategoria(l)), '[{"c":"mer","v":5},{"c":"out","v":0.3}]');
  assert.equal(c.mesMais('2026-12', 1), '2027-01');
  assert.equal(c.mesMais('2026-01', -1), '2025-12');
});

test('parcelas em aberto: parcela atual, quantas faltam, quanto e até quando', () => {
  const f = (x, m) => { const [r] = c.parcelasAbertas([d({ rep: 'p', v: 50, ...x })], m); return r && [r.k, r.falta, r.resta, r.fim]; };
  const x = { data: '2026-11-10', x: 10 };
  assert.deepEqual(f(x, '2026-12'), [2, 9, 450, '2027-08']);
  assert.deepEqual(f({ ...x, pg: ['2026-12'] }, '2026-12'), [2, 8, 400, '2027-08']);
  assert.deepEqual(f(x, '2027-08'), [10, 1, 50, '2027-08']);
  assert.equal(f({ ...x, pg: ['2027-08'] }, '2027-08'), undefined);
  assert.equal(f(x, '2027-09'), undefined);
  assert.deepEqual(f(x, '2026-10'), [0, 10, 500, '2027-08']);
});
