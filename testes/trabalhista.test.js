import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const c = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';({inssDe, irDe, decimo, ferias, rescisao, fgtsAte, pjConta, mesesNoAno, mesesFerias, dUTC, poeAnos, usaAno, minimoDe})');
const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} deveria ser ${b}`);
const d = c.dUTC;

test('INSS de 2026: mínimo e teto publicados', () => {
  perto(c.inssDe(1621), 121.57); perto(c.inssDe(8475.55), 988.09); perto(c.inssDe(20000), 988.09); perto(c.inssDe(0), 0);
});
test('IR de 2026: isento até R$ 5.000 e redução até R$ 7.350', () => {
  perto(c.irDe(5000, c.inssDe(5000)), 0); perto(c.irDe(5000.01, 0), 0);
  perto(c.irDe(6000, 649.6), 382.88); // exemplo da Receita, com o INSS de 2025
  perto(c.irDe(10000, 988.09), 1569.55);
});
test('13º: mês conta com 15 dias ou mais', () => {
  assert.equal(c.mesesNoAno(d('2026-03-17'), d('2026-12-31'), 2026), 10);
  assert.equal(c.mesesNoAno(d('2026-03-18'), d('2026-12-31'), 2026), 9);
  const x = c.decimo({ sal: 700, ini: d('2026-07-01'), ano: 2026 });
  assert.equal(x.av, 6); perto(x.bruto, 350); perto(x.p1, 175); perto(x.inss, 26.25); perto(x.p2, 148.75);
});
test('férias com 1/3 e venda de 10 dias', () => {
  const f = c.ferias({ sal: 3000 }); perto(f.f, 3000); perto(f.t, 1000);
  const v = c.ferias({ sal: 3000, vende: true }); perto(v.f, 2000); perto(v.t, 666.67); perto(v.abono, 1333.33);
});
test('aprendiz no fim do contrato: FGTS de 2%, sem aviso e sem multa', () => {
  const r = c.rescisao({ tipo: 'apr', motivo: 'fim', sal: 700, ini: d('2025-01-01'), sai: d('2026-12-31'), vencidas: 0 });
  assert.equal(r.dias, 30); assert.equal(r.av13, 12); assert.equal(r.vAv, 0); assert.equal(r.multa, 0); assert.equal(r.avF, 0);
  perto(r.base, 700 * .02 * 23 + 700 * .02); assert.ok(r.saca > 0);
});
test('sem justa causa: aviso proporcional projeta 13º e férias', () => {
  const r = c.rescisao({ tipo: 'clt', motivo: 'sem', sal: 3000, ini: d('2024-01-01'), sai: d('2026-06-30'), fgts: 5000 });
  assert.equal(r.dAv, 36); perto(r.vAv, 3600); // projeta até 05/08: julho conta, agosto não
  assert.equal(r.av13, 7); assert.equal(r.avF, 7); perto(r.multa, (5000 + r.dep8) * .4);
});
test('pedido, acordo e justa causa', () => {
  const b = { tipo: 'clt', sal: 3000, ini: d('2025-02-01'), sai: d('2026-06-30'), fgts: 1000 };
  const p = c.rescisao({ ...b, motivo: 'pedido', aviso: 'n' }); assert.equal(p.falta, 3000); assert.equal(p.saca, 0); assert.equal(p.multa, 0);
  const a = c.rescisao({ ...b, motivo: 'acordo' }); perto(a.vAv, 3000 / 30 * 16.5); perto(a.multa, (1000 + a.dep8) * .2); perto(a.saca, (1000 + a.dep8) * .8 + a.multa);
  const j = c.rescisao({ ...b, motivo: 'justa', vencidas: 1 }); assert.equal(j.d13, 0); assert.equal(j.fp, 0); perto(j.fv + j.t3, 4000);
});
test('aviso que passa para o outro ano soma os dois 13º', () => {
  const r = c.rescisao({ tipo: 'clt', motivo: 'sem', sal: 1200, ini: d('2026-01-01'), sai: d('2026-12-20'), fgts: 0 });
  assert.equal(r.av13, 13); assert.equal(r.avF, 13);
});
test('PJ: o que separa e o que gasta fecham com o que entra', () => {
  for (const meses of [11, 12]) { const x = c.pjConta({ fat: 5000, imp: 300, meses }); perto((x.x + x.r13 + x.rf + x.rg) / 10, x.n / 10 + 0); }
});

test('INSS do ano seguinte sai do salário mínimo e do INPC', () => {
  // Confere a regra com o que já foi publicado: faixas de 2025 x 3,90% = faixas de 2026
  [[2793.88, 2902.84], [4190.83, 4354.27], [8157.41, 8475.55]].forEach(([a, b]) => perto(Math.round(a * 1.039 * 100) / 100, b));
  assert.equal(c.usaAno(2027).ano, 2026); assert.equal(c.minimoDe(2027), 1743); assert.equal(c.minimoDe(2030), 1743);
  c.poeAnos({ 2027: 1743 }, { 2026: 5 });
  const t = c.usaAno(2027); assert.equal(t.ano, 2027); assert.deepEqual(Array.from(t.inss, x => x[0]), [1743, 3047.98, 4571.98, 8899.33]);
  perto(c.inssDe(1743), 130.72); assert.equal(c.usaAno(2026).inss[0][0], 1621);
});
