import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const { pascoa, feriados, rendeNoDia, rendeDia, poupancaRende } = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({pascoa,feriados,rendeNoDia,rendeDia,poupancaRende})');
test('Páscoa de vários anos', () => {
  for (const [a, d] of [[2024, '03-31'], [2025, '04-20'], [2026, '04-05'], [2027, '03-28'], [2028, '04-16'], [2038, '04-25']]) assert.equal(pascoa(a), `${a}-${d}`);
});
test('feriados de 2027: dez nacionais; Carnaval e Corpus Christi são ponto facultativo', () => {
  const F = feriados(2027);
  assert.equal(Object.values(F).filter(x => x.f).length, 10);
  assert.equal(F['2027-03-26'].n, 'Sexta-feira Santa');
  for (const d of ['2027-02-08', '2027-02-09', '2027-05-27']) assert.equal(F[d].f, false);
});
test('Consciência Negra só é feriado nacional desde 2024', () => { assert.equal(feriados(2023)['2023-11-20'], undefined); assert.ok(feriados(2024)['2024-11-20'].f); });
test('rende em dia útil; não rende em fim de semana nem feriado bancário', () => {
  for (const d of ['2026-12-29', '2026-12-31', '2027-02-10', '2026-04-02']) assert.ok(rendeNoDia(d), d);
  for (const d of ['2026-12-25', '2026-12-26', '2026-12-27', '2027-01-01', '2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27']) assert.ok(!rendeNoDia(d), d);
  const dias = (m, n) => Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`).filter(rendeNoDia).length;
  assert.equal(dias('2026-12', 31), 22); assert.equal(dias('2027-02', 28), 18);
  let ano = 0; for (let m = 1; m <= 12; m++) ano += dias(`2027-${String(m).padStart(2, '0')}`, new Date(2027, m, 0).getDate());
  assert.equal(ano, 251);
});
test('rendimento de um dia útil', () => {
  const x = { v: 1000, data: '2026-12-28', tx: 0.1365, rs: [] };
  assert.ok(Math.abs(rendeDia(x, '2026-12-29') - 0.508) < 0.01); assert.equal(rendeDia(x, '2026-12-27'), 0); assert.equal(rendeDia(x, '2027-01-01'), 0);
  assert.equal(rendeDia({ ...x, ven: '2026-12-29' }, '2026-12-30'), 0);
});
test('aniversário da poupança', () => {
  assert.equal(poupancaRende('2026-11-10', '2026-12'), '2026-12-10'); assert.equal(poupancaRende('2026-12-10', '2026-12'), null);
  assert.equal(poupancaRende('2026-11-30', '2026-12'), null); assert.equal(poupancaRende('2026-11-30', '2027-01'), '2027-01-01');
});
