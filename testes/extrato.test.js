import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/extrato.js', import.meta.url), 'utf8') + ';lerExtrato');
const resumo = (t, dono) => JSON.stringify(ler(t, dono).itens.map(i => [i.data, i.v, i.n, i.fora]));

// Arquivos inventados, no formato que cada tipo de extrato costuma ter
const OFX = `OFXHEADER:100
DATA:OFXSGML
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261205000000[-3:BRT]</DTPOSTED><TRNAMT>-45.90</TRNAMT><FITID>aaa-1</FITID><MEMO>Transferência enviada pelo Pix - PADARIA PAO QUENTE LTDA - 12.345.678/0001-90 - BANCO EXEMPLO (0001) Agência: 1 Conta: 123-4</MEMO></STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261206
<TRNAMT>-20,00
<FITID>aaa-2
<MEMO>Compra no débito - Mercado Bom &amp; Barato
</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261207</DTPOSTED><TRNAMT>700.00</TRNAMT><FITID>aaa-3</FITID><MEMO>Transferência recebida</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261208</DTPOSTED><TRNAMT>-70.00</TRNAMT><FITID>aaa-4</FITID><MEMO>Aplicação RDB</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261209</DTPOSTED><TRNAMT>-99.00</TRNAMT><FITID>aaa-5</FITID><MEMO>Pagamento de fatura</MEMO></STMTTRN>
</BANKTRANLIST></OFX>`;
test('OFX, com e sem fechar as marcas', () => {
  assert.equal(resumo(OFX), JSON.stringify([['2026-12-09', 99, 'Pagamento de fatura', 'Pagamento de fatura'], ['2026-12-08', 70, 'Aplicação RDB', 'Dinheiro guardado'], ['2026-12-06', 20, 'Mercado Bom & Barato', ''], ['2026-12-05', 45.9, 'Padaria Pao Quente Ltda', '']]));
  assert.equal(ler(OFX).entrou, 1);
});
test('CSV de conta com vírgula e ponto decimal', () => assert.equal(resumo(`Data,Valor,Identificador,Descrição
05/12/2026,-45.90,aaa-1,Transferência enviada pelo Pix - PADARIA PAO QUENTE LTDA - 12.345.678/0001-90
07/12/2026,700.00,aaa-3,Transferência Recebida - Empresa`), JSON.stringify([['2026-12-05', 45.9, 'Padaria Pao Quente Ltda', '']])));
test('o mesmo lançamento tem o mesmo código em OFX e em CSV', () => assert.equal(ler(OFX).itens.at(-1).id, ler('Data,Valor,Identificador,Descrição\n05/12/2026,-45.90,aaa-1,x').itens[0].id));
test('CSV de fatura: compra positiva, pagamento negativo', () => assert.equal(resumo(`date,title,amount
2026-12-10,Ifd*Lanches do Ze,35.90
2026-12-11,"Loja, a do bairro",1200.00
2026-12-12,Pagamento recebido,-300.00`), JSON.stringify([['2026-12-11', 1200, 'Loja, a do bairro', ''], ['2026-12-10', 35.9, 'Lanches do Ze', '']])));
test('CSV com ponto e vírgula, cabeçalho no meio e valor brasileiro', () => assert.equal(resumo(`Extrato Conta Corrente
Conta;123
Período;01/12/2026 a 31/12/2026

Data Lançamento;Histórico;Descrição;Valor;Saldo
15/12/2026;Pix enviado;Farmacia Central;-1.032,50;100,00
14/12/2026;Pix recebido;Fulano;50,00;1.132,50`), JSON.stringify([['2026-12-15', 1032.5, 'Farmacia Central', '']])));
test('colunas separadas de débito e crédito', () => assert.equal(resumo('Data;Histórico;Débito;Crédito\n03/12/2026;CONTA DE LUZ;118,40;\n04/12/2026;SALARIO;;700,00'), JSON.stringify([['2026-12-03', 118.4, 'Conta de Luz', '']])));
test('duas compras iguais no mesmo dia não viram uma só', () => {
  const i = ler('date,title,amount\n2026-12-10,Onibus,4.00\n2026-12-10,Onibus,4.00').itens;
  assert.equal(i.length, 2); assert.notEqual(i[0].id, i[1].id);
});
test('transferência para a própria pessoa fica de fora', () => assert.equal(ler('Data,Valor,Descrição\n05/12/2026,-10.00,Transferência enviada pelo Pix - ANA MARIA LIMA - Banco', 'Ana Lima').itens[0].fora, 'Transferência para você mesmo'));
test('arquivo que não é extrato', () => { assert.equal(ler('um texto qualquer\ncom linhas'), null); assert.equal(ler(''), null); });
