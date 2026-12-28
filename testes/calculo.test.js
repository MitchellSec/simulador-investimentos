import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const c = vm.runInNewContext(readFileSync(new URL('../public/calculo.js', import.meta.url), 'utf8') + ';({simular, aportesPorAno, imposto, aliquota})');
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
