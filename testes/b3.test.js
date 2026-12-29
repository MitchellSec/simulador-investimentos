import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const { lerXlsx, lerB3 } = new Function(readFileSync(new URL('../codigo/nucleo/b3.js', import.meta.url), 'utf8') + ';return {lerXlsx, lerB3}')();

// Monta um .xlsx pequeno, com dados inventados
export function xlsx(linhas) {
  const S = [], esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'), col = i => String.fromCharCode(65 + i);
  const cel = (x, r, i) => typeof x === 'number' ? `<c r="${col(i)}${r}"><v>${x}</v></c>` : x === '' ? '' : `<c r="${col(i)}${r}" t="s"><v>${S.push(x) - 1}</v></c>`;
  const folha = `<worksheet><sheetData>${linhas.map((l, r) => `<row r="${r + 1}">${l.map((x, i) => cel(x, r + 1, i)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const arq = { 'xl/sharedStrings.xml': `<sst>${S.map(t => `<si><t>${esc(t)}</t></si>`).join('')}</sst>`, 'xl/worksheets/sheet1.xml': folha }, partes = [], dir = []; let o = 0;
  for (const [n, t] of Object.entries(arq)) {
    const b = Buffer.from(t), c = deflateRawSync(b), nome = Buffer.from(n), h = Buffer.alloc(30), d = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(nome.length, 26);
    d.writeUInt32LE(0x02014b50); d.writeUInt16LE(8, 10); d.writeUInt32LE(c.length, 20); d.writeUInt32LE(b.length, 24); d.writeUInt16LE(nome.length, 28); d.writeUInt32LE(o, 42);
    partes.push(h, nome, c); dir.push(d, nome); o += 30 + nome.length + c.length;
  }
  const D = Buffer.concat(dir), f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50); f.writeUInt16LE(2, 8); f.writeUInt16LE(2, 10); f.writeUInt32LE(D.length, 12); f.writeUInt32LE(o, 16);
  return Buffer.concat([...partes, D, f]);
}
const NEG = [['Data do Negócio', 'Tipo de Movimentação', 'Mercado', 'Prazo/Vencimento', 'Instituição', 'Código de Negociação', 'Quantidade', 'Preço', 'Valor'],
  ['10/11/2026', 'Compra', 'Mercado à Vista', '-', 'CORRETORA & CIA', 'MXRF11', 10, 8.9, 89], ['12/11/2026', 'Venda', 'Mercado à Vista', '-', 'X', 'MXRF11', 2, 9.1, 18.2],
  ['12/11/2026', 'Compra', 'Mercado Fracionário', '-', 'X', 'PETR4F', 3, 30, 90], ['13/11/2026', 'Compra', 'Mercado à Vista', '-', 'X', 'BOVA11', 1, 120, 120]];
const MOV = [['Entrada/Saída', 'Data', 'Movimentação', 'Produto', 'Instituição', 'Quantidade', 'Preço unitário', 'Valor da Operação'],
  ['Credito', '12/11/2026', 'Transferência - Liquidação', 'MXRF11 - MAXI RENDA FUNDO DE INVESTIMENTO IMOBILIARIO', 'X', 10, 8.9, 89],
  ['Credito', '14/12/2026', 'Rendimento', 'MXRF11 - MAXI RENDA FUNDO DE INVESTIMENTO IMOBILIARIO', 'X', 10, 0.1, 1], ['Credito', '15/12/2026', 'Juros Sobre Capital Próprio', 'ITSA4 - ITAUSA S.A.', 'X', 10, 0.02, 0.2],
  ['Credito', '16/12/2026', 'Direito de Subscrição', 'MXRF12 - MAXI RENDA', 'X', 1, '-', '-'], ['Credito', '16/12/2026', 'Compra', 'Tesouro Selic 2029', 'X', 0.01, 100, 1]];

test('abre o .xlsx e lê a planilha de Negociação', async () => {
  const r = lerB3(await lerXlsx(xlsx(NEG)));
  assert.deepEqual(r.ops.map(o => [o.data, o.tp, o.t, o.q, o.v, !!o.fora]), [['2026-11-10', 'C', 'MXRF11', 10, 8.9, false], ['2026-11-12', 'V', 'MXRF11', 2, 9.1, false], ['2026-11-12', 'C', 'PETR4', 3, 30, true], ['2026-11-13', 'C', 'BOVA11', 1, 120, true]]);
});
test('lê a planilha de Movimentação: liquidação vira compra e rendimento vira dividendo', async () => {
  const r = lerB3(await lerXlsx(xlsx(MOV)));
  assert.deepEqual(r.ops.map(o => [o.data, o.tp, o.t, o.q, o.v, o.fora]), [['2026-11-12', 'C', 'MXRF11', 10, 8.9, '']]);
  assert.deepEqual(r.div.map(o => [o.data, o.t, o.v]), [['2026-12-14', 'MXRF11', 1]]); assert.equal(r.outros, 3);
});
test('arquivo errado não quebra', async () => { assert.equal(await lerXlsx(Buffer.from('nada')), null); assert.equal(lerB3([['Nome', 'Idade'], ['a', 1]]), null); });
test('número como texto e data como número do Excel', () => assert.deepEqual(lerB3([NEG[0], [46336, 'Compra', '', '', '', 'HGLG11', '1', ' R$ 1.160,50 ', '']]).ops.map(o => [o.data, o.v]), [['2026-11-10', 1160.5]]));
