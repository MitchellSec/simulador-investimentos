import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

process.env.TZ = 'America/Fortaleza';
const { listaAvisos } = new Function(readFileSync(new URL('../codigo/nucleo/calculo.js', import.meta.url), 'utf8') + ';return {listaAvisos}')();
const agora = +new Date('2026-12-29T10:00:00-03:00'), ver = x => listaAvisos({ agora, ...x }).map(a => [new Date(a.q - 3 * 36e5).toISOString().slice(0, 16), a.t, a.x]);

test('contas: um dia antes, juntas quando vencem no mesmo dia, sem as que já passaram', () => assert.deepEqual(ver({ contas: [{ n: 'Luz', quando: '2026-12-31' }, { n: 'Internet', quando: '2026-12-31' }, { n: 'Curso', quando: '2027-01-05' }, { n: 'Velha', quando: '2026-12-29' }] }),
  [['2026-12-30T09:00', '2 contas vencem amanhã', 'Luz, Internet'], ['2027-01-04T09:00', 'Conta vence amanhã', 'Curso']]));
test('vencimento, imposto e depósito', () => assert.deepEqual(ver({ hora: '08:30', venc: [{ n: 'CDB Inter', ven: '2027-01-10' }], ir: ['2026-12'], deposito: { dias: ['2027-01-05'], hora: '12:00' } }).map(x => x.slice(0, 2)),
  [['2027-01-03T08:30', 'Vencimento em 7 dias'], ['2027-01-05T12:00', 'Dia de depositar'], ['2027-01-10T08:30', 'Vence hoje'], ['2027-01-20T08:30', 'Imposto da venda de fundos']]));
test('semanal cai só no dia escolhido, por 7 semanas', () => { const r = ver({ semana: 0 }); assert.equal(r.length, 7); assert.equal(r[0][0], '2027-01-03T19:00'); });
test('nenhum aviso mostra valor em reais', () => assert.ok(!/R\$|\d,\d\d/.test(JSON.stringify(ver({ contas: [{ n: 'Luz', quando: '2027-01-02' }], venc: [{ n: 'LCI', ven: '2027-01-20' }], ir: ['2026-12'], semana: 5 })))));
test('no máximo 60', () => assert.equal(ver({ contas: Array.from({ length: 90 }, (_, i) => ({ n: 'c' + i, quando: new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10) })) }).length, 60));
