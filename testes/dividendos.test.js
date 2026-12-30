import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { resume, LISTA, GRUPO } from '../api/dividendos.js';
const resposta = () => ({ h: {}, setHeader(k, v) { this.h[k] = v; return this; }, status(s) { this.s = s; return this; }, json(j) { this.j = j; return this; } });
// Mesmo formato da B3: datas dd/mm/aaaa e valor com vírgula. m=0 é novembro de 2026
const linha = (m, rate = '0,10000000000', extra = {}) => { const d = new Date(Date.UTC(2026, 10 - m, 28)), p = new Date(Date.UTC(2026, 11 - m, 14)), br = x => x.toISOString().slice(0, 10).split('-').reverse().join('/'); return { isinCode: 'BRMXRFCTF008', label: 'RENDIMENTO', rate, lastDatePrior: br(d), paymentDate: br(p), ...extra }; };
const b3 = l => [{ code: 'MXRF', cashDividends: l }];

test('soma 12 meses e pega o último pagamento', () => {
  const r = resume(b3([...Array(15)].map((_, m) => linha(m, m ? '0,10000000000' : '0,09500000000'))), '2026-12-29');
  assert.deepEqual(r, { d12: 1.195, ult: 0.095, com: '2026-11-28', pag: '2026-12-14', meses: 12 });
});
test('ignora amortização, recibo de emissão nova, data futura e fundo parado', () => {
  const l = [linha(0), linha(1), linha(0, '5,00', { label: 'AMORTIZACAO' }), linha(0, '0,03', { isinCode: 'BRMXRFR05M18' }), linha(-3, '9,00')];
  assert.equal(resume(b3(l), '2026-12-29').d12, 0.2);
  assert.equal(resume(b3([linha(9)]), '2026-12-29'), null); assert.equal(resume({}, '2026-12-29'), null); assert.equal(resume([], '2026-12-29'), null);
});
test('uma falha não derruba os outros; tudo falhando dá 503', async t => {
  t.mock.method(console, 'warn', () => {});
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-29T15:00:00Z') });
  t.mock.method(globalThis, 'fetch', async u => Buffer.from(u.split('/').at(-1), 'base64').toString().includes('XPML') ? { ok: false, status: 500 } : { ok: true, json: async () => b3([...Array(12)].map((_, m) => linha(m))) });
  let r = await handler({ method: 'GET', query: {} }, resposta());
  assert.equal(r.s, 200); assert.equal(Object.keys(r.j.fundos).length, GRUPO - 1); assert.match(r.h['Cache-Control'], /s-maxage=900/);
  r = await handler({ method: 'GET', query: { t: 'HGLG11' } }, resposta()); assert.equal(r.j.fundos.HGLG11.d12, 1.2);
  r = await handler({ method: 'GET', query: { t: 'XPML11' } }, resposta()); assert.equal(r.s, 503);
  r = await handler({ method: 'GET', query: { t: '../x' } }, resposta()); assert.equal(r.s, 400);
});
test('os grupos cobrem a lista inteira, sem repetir', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-29T15:00:00Z') });
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => b3([...Array(12)].map((_, m) => linha(m))) }));
  const todos = [];
  for (let g = 0; g * GRUPO < LISTA.length; g++) todos.push(...Object.keys((await handler({ method: 'GET', query: { g: String(g) } }, resposta())).j.fundos));
  assert.deepEqual(todos, LISTA);
});
test('B3 fora do ar: para depois do primeiro grupo', async t => {
  t.mock.method(console, 'warn', () => {});
  const f = t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const r = await handler({ method: 'GET', query: {} }, resposta());
  assert.equal(r.s, 503); assert.equal(f.mock.callCount(), 5);
  assert.equal((await handler({ method: 'GET', query: { g: '99' } }, resposta())).s, 400);
});

test('aceita a resposta da B3 como JSON direto ou como texto com JSON dentro', () => {
  const r = [{ cashDividends: [['30/11/2026', '14/12/2026', '0,09500000000'], ['30/10/2026', '16/11/2026', '0,10000000000']].map(([lastDatePrior, paymentDate, rate]) => ({ label: 'RENDIMENTO', isinCode: 'BRXXXXCTF001', lastDatePrior, paymentDate, rate })) }];
  const esperado = { d12: 0.195, ult: 0.095, com: '2026-11-30', pag: '2026-12-14', meses: 2 };
  assert.deepEqual(resume(r, '2026-12-29'), esperado); assert.deepEqual(resume(JSON.stringify(r), '2026-12-29'), esperado); assert.equal(resume('<html>', '2026-12-29'), null);
});
