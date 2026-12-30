import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const { pascoa, feriados } = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({pascoa,feriados})');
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
