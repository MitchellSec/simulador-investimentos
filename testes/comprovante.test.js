import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = vm.runInNewContext(readFileSync(new URL('../codigo/nucleo/comprovante.js', import.meta.url), 'utf8') + ';lerComprovante');
const H = '2026-12-29', confere = (t, e) => { const r = ler(t, H); for (const k in e) assert.equal(r[k], e[k], `${k}: ${JSON.stringify(r)}`); };

// Textos inventados, na ordem em que cada tipo de comprovante costuma mostrar os dados
test('Pix com destino e origem', () => confere(`Comprovante de transferência
28 DEZ 2026 - 10:33:12
Valor R$ 45,90
Tipo de transferência Pix
Destino
Nome PADARIA PAO QUENTE LTDA
CNPJ 12.345.678/0001-90
Instituição BANCO EXEMPLO S.A.
Agência 0001
Conta 12345-6
Origem
Nome Carlos Teste da Silva
Instituição NU PAGAMENTOS
CPF •••.123.456-••
ID da transação: E18236120202612281333s0a1b2c3d4e`, { v: 45.9, data: '2026-12-28', n: 'Padaria Pao Quente LTDA', certo: true, id: 'E18236120202612281333s0a1b2c3d4e', recebido: false }));
test('rótulo em cima e valor embaixo', () => confere(`Pix enviado
R$ 1.250,00
Sobre a transação
Data do pagamento
Segunda, 28/12/2026
Horário
10h33
Quem recebeu
Nome
João Souza
CPF/CNPJ
***.123.456-**
Quem pagou
Nome
Carlos Teste`, { v: 1250, data: '2026-12-28', n: 'João Souza', de: 'Carlos Teste', certo: true }));
test('data por extenso, de e para', () => confere(`Comprovante de transferência
Segunda-feira, 28 de dezembro de 2026, às 10:33:01
R$ 20
De
Carlos Teste
CPF: ***.123.456-**
Para
Mercado Bom Preço
CNPJ: 12.345.678/0001-90`, { v: 20, data: '2026-12-28', n: 'Mercado Bom Preço', certo: true }));
test('boleto: vale o valor pago e a data do pagamento, não o vencimento', () => confere(`Comprovante de pagamento
Beneficiário: Energia Exemplo Distribuidora S.A.
Data de vencimento 05/01/2027
Valor do documento R$ 118,00
Desconto R$ 3,00
Juros R$ 0,00
Valor pago R$ 115,00
Data do pagamento 27/12/2026
Saldo após o pagamento R$ 900,00`, { v: 115, data: '2026-12-27', n: 'Energia Exemplo Distribuidora S.A.', certo: true }));
test('leitura de foto com cifrão trocado', () => confere(`Comprovante
Valor
RS 32,50
Data e hora
26/12/2026 19:05
Favorecido
FARMACIA CENTRAL`, { v: 32.5, data: '2026-12-26', n: 'Farmacia Central', certo: true }));
test('dinheiro recebido não vira despesa', () => confere(`Transferência recebida
Valor R$ 80,00
28/12/2026 10:00
Origem
Nome Ana Lima
Destino
Nome Carlos Teste`, { recebido: true, certo: false }));
test('agendado, recusado e entre contas próprias pedem conferência', () => {
  confere('Pix agendado\nValor R$ 10,00\n28/12/2026\nPara\nAna Lima', { agendado: true, certo: false });
  confere('Pagamento não realizado\nValor R$ 10,00\n28/12/2026\nPara\nAna Lima', { falhou: true, certo: false });
  confere('Valor R$ 10,00\n28/12/2026\nDestino\nNome Carlos Teste\nOrigem\nNome CARLOS TESTE', { proprio: true, certo: false });
});
test('na dúvida, não salva sozinho', () => {
  confere('R$ 10,00\nR$ 25,00\n28/12/2026\nPara\nAna Lima', { certo: false, v: 10 });
  confere('Valor R$ 10,00\nPara\nAna Lima', { certo: false, data: '' });
  confere('um texto qualquer', { certo: false, v: 0, n: '' });
});
test('texto de compra no cartão', () => confere('Compra aprovada de R$ 35,90 em IFOOD RESTAURANTES dia 28/12/2026', { v: 35.9, data: '2026-12-28', n: 'Ifood Restaurantes' }));
