import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const c = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({simular, aportesPorAno, imposto, impostoLci, aliquota})');
const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} deveria ser ${b}`);
const mes = Math.pow(1.1, 1 / 12) - 1;

test('10% ao ano por 1 ano sobre R$ 1.000', () => {
  perto(c.simular({ inicial: 1000, aportes: [0], taxaMes: mes, meses: 12, inflacao: 0, ir: false }).at(-1).saldo, 1100);
});
test('aporte mensal entra no fim do mês', () => {
  const l = c.simular({ inicial: 0, aportes: [300], taxaMes: 0.01, meses: 2, inflacao: 0, ir: false });
  perto(l[0].saldo, 300); perto(l[1].saldo, 603);
});
test('valor definido em um ano vale para os seguintes', () => {
  assert.deepEqual([...c.aportesPorAno(300, { 1: 800 }, 0, 3)], [300, 800, 800]);
});
test('reajuste percentual só entra nos anos sem valor definido', () => {
  const a = c.aportesPorAno(100, { 2: 500 }, 0.1, 4);
  [100, 110, 500, 550].forEach((v, i) => perto(a[i], v));
});
test('alíquota regressiva: 22,5% até 6 meses e 15% depois de 2 anos', () => {
  assert.equal(c.aliquota(5), 0.225); assert.equal(c.aliquota(12), 0.175); assert.equal(c.aliquota(25), 0.15);
});
test('o imposto só incide sobre os juros', () => {
  assert.equal(c.imposto(1000, [0], 0, 12), 0); perto(c.imposto(1000, [0, 0, 0], mes, 36), 331 * 0.15);
});
test('CDB com aporte 10% maior a cada ano: investido segue os reajustes', () => {
  const l = c.simular({ inicial: 1000, aportes: c.aportesPorAno(300, {}, 0.1, 5), taxaMes: mes, meses: 60, inflacao: 0, ir: false });
  perto(l.at(-1).investido, 22978.36); perto(l[12].aporte, 330);
});

test('LCI: 5% só no que for aplicado de 2027 em diante', () => {
  const A = [100, 100];
  perto(c.impostoLci(1000, A, 0.01, 12, '2027-01-01'), 0.05 * (1000 * (1.01 ** 12 - 1) + 100 * ((1.01 ** 12 - 1) / 0.01 - 12)));
  perto(c.impostoLci(1000, [0, 0], 0.01, 12, '2026-12-31'), 0);
  perto(c.impostoLci(0, A, 0.01, 3, '2026-11-15'), 0.05 * 100 * 0.01); // aportes em 15/12 (isento), 15/01 e 15/02
});

const f = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({impostoFundos, saldoDe, estadoLimite})');
test('imposto de fundos: 20% do lucro, prejuízo abate e menos de R$ 10 acumula', () => {
  const r = f.impostoFundos([
    { data: '2026-01-10', lucro: -100 }, { data: '2026-02-05', lucro: 150 }, { data: '2026-02-20', lucro: 50 },
    { data: '2026-03-02', lucro: 30 }, { data: '2026-05-02', lucro: 40 }, { data: '2026-06-02', lucro: -5 }]);
  assert.equal(JSON.stringify(r.map(x => [x.m, x.lucro, x.abate, x.imp, x.pagar, x.prej])), JSON.stringify([
    ['2026-01', -100, 0, 0, 0, 100], ['2026-02', 200, 100, 20, 20, 0], ['2026-03', 30, 0, 6, 0, 0], ['2026-05', 40, 0, 8, 14, 0], ['2026-06', -5, 0, 0, 0, 5]]));
});
test('depósito para de render no vencimento, com ou sem resgate', () => {
  const x = { v: 1000, data: '2026-01-01', tx: .1, rs: [] }, y = { ...x, ven: '2027-01-01' };
  assert.equal(Math.round(f.saldoDe(x, '2027-01-01') * 100), 110000);
  assert.equal(f.saldoDe(y, '2028-01-01'), f.saldoDe(x, '2027-01-01'));
  assert.equal(f.saldoDe(y, '2026-07-01'), f.saldoDe(x, '2026-07-01'));
  assert.equal(Math.round(f.saldoDe({ ...y, rs: [{ data: '2027-03-01', v: 1100 }] }, '2028-01-01') * 100), 0);
});
test('limite: aviso a partir de 80%', () => {
  assert.equal([[79, 100], [80, 100], [100, 100], [100.01, 100]].map(([v, l]) => f.estadoLimite(v, l)).join(), 'ok,perto,perto,passou');
});

test('idade completa só depois do aniversário', () => {
  const idade = new Function(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';return idadeEm')();
  assert.deepEqual([idade('2000-05-10', '2026-05-09'), idade('2000-05-10', '2026-05-10'), idade('2000-02-29', '2026-02-28'), idade('2000-02-29', '2026-03-01')], [25, 26, 25, 26]);
});
test('reajuste por mês: um valor para cada mês, com % ao mês e valor digitado', () => {
  const A = c.aportesPorAno(100, { 2: 200 }, 0.1, 4, 1);
  assert.deepEqual([...A].map(x => Math.round(x * 100) / 100), [100, 110, 200, 220]);
  const l = c.simular({ inicial: 0, aportes: A, taxaMes: 0, meses: 4, inflacao: 0, ir: false });
  assert.deepEqual([...l].map(x => Math.round(x.aporte)), [100, 110, 200, 220]);
  perto(l.at(-1).saldo, 630);
});
test('por mês sem reajuste dá o mesmo que por ano, com imposto', () => {
  const f = aportes => c.simular({ inicial: 1000, aportes, taxaMes: 0.01, meses: 18, inflacao: 0, ir: true }).at(-1).liq;
  perto(f(c.aportesPorAno(300, {}, 0, 18, 1)), f(c.aportesPorAno(300, {}, 0, 2)));
});
