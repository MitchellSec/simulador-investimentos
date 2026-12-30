import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({});
const le = n => readFileSync(new URL(`../codigo/nucleo/${n}.js`, import.meta.url), 'utf8');
const ler = vm.runInContext(le('holerite') + ';lerHolerite', ctx);
const ok = (t, e) => { const r = ler(t); assert.ok(r, 'não reconheceu'); for (const k in e) assert.equal(k === 'itens' ? r.itens.map(i => i.n + ' ' + i.v).join() : r[k], e[k], `${k}: ${JSON.stringify(r)}`); };

// Textos inventados, nos formatos que os holerites costumam ter
test('PDF com tabela, totais em uma linha e valores embaixo', () => ok(`Empresa Exemplo LTDA CNPJ 00.000.000/0001-00
Demonstrativo de Pagamento de Salário
Folha Mensal Dezembro de 2026
123 Fulano de Tal Admissão 02/02/2026
Cód. Descrição Referência Vencimentos Descontos
1 Salário Aprendiz 120,00 756,00
998 INSS 7,50 56,70
Total de Vencimentos Total de Descontos
756,00 56,70
Valor Líquido 699,30
Salário Base Sal. Contr. INSS Base Cálc. FGTS FGTS do Mês
756,00 756,00 756,00 15,12`, { liq: 699.3, bruto: 756, desc: 56.7, mes: '2026-12', tipo: 'men', certo: true, itens: 'INSS 56.7' }));
test('rótulo e valor na mesma linha, com milhar', () => ok(`Recibo de Pagamento de Salário
Competência: 11/2026
Salário 30 2.500,00
INSS 9,00 201,42
IRRF 7,50 12,30
Vale-transporte 6,00 150,00
Total de Proventos: R$ 2.500,00 Total de Descontos: R$ 363,72
Líquido a receber: R$ 2.136,28`, { liq: 2136.28, bruto: 2500, desc: 363.72, mes: '2026-11', certo: true, itens: 'INSS 201.42,Imposto de Renda 12.3,Vale-transporte 150' }));
test('print de aplicativo, um dado por linha', () => ok(`Holerite
Novembro/2026
Valor líquido
R$ 647,50
Proventos
R$ 700,00
Descontos
R$ 52,50
INSS
R$ 52,50`, { liq: 647.5, bruto: 700, desc: 52.5, mes: '2026-11', certo: true }));
test('13º e férias não são o salário do mês', () => {
  ok('Demonstrativo de Pagamento\n13º Salário Integral\nReferência 12/2026\nTotal de Vencimentos 700,00 Total de Descontos 52,50\nLíquido 647,50', { tipo: '13', mes: '2026-12', certo: true });
  ok('Recibo de Férias\nHolerite 07/2026\nTotal de proventos 900,00\nTotal de descontos 100,00\nValor líquido 800,00', { tipo: 'fer', liq: 800 });
  ok('Holerite 07/2026 Folha Mensal\n5 13º salário proporcional 1 100,00\nTotal de proventos 900,00\nTotal de descontos 100,00\nValor líquido 800,00', { tipo: 'men' });
});
test('conta que não fecha pede conferência; o que falta é calculado', () => {
  ok('Holerite 12/2026\nINSS 7,50 50,00\nTotal de vencimentos 700,00\nTotal de descontos 50,00\nValor líquido 600,00', { certo: false, liq: 600 });
  ok('Holerite 12/2026\nINSS 7,50 50,00\nTotal de vencimentos 700,00\nTotal de descontos 50,00', { certo: false, liq: 650 });
});
test('admissão não vira o mês do holerite', () => ok('Holerite\nAdmissão: 02/2026\nPeríodo: 12/2026\nTotal de vencimentos 10,00 Total de descontos 1,00\nLíquido 9,00', { mes: '2026-12' }));
test('comprovante e extrato não são holerite', () => {
  assert.equal(ler('Comprovante de transferência\n28 DEZ 2026\nValor R$ 45,90\nDestino Padaria'), null);
  assert.equal(ler('Extrato\nSaldo inicial 10,00\nTotal de entradas 700,00\nTotal de saídas 300,00\nRendimento líquido 0,10'), null);
});
