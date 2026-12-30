# Rendário

![Rendário: seu dinheiro, claro como um gráfico](docs/capa.png)

Simule investimentos, acompanhe sua carteira e saiba quanto sobra no fim do mês. De graça, sem anúncios e também sem internet.

**[Abrir o site](https://rendario.vercel.app)** · **[Baixar para Android](https://rendario.vercel.app/#baixar)** · [Como o código funciona](docs/CODIGO.md) · [Mudanças](MUDANCAS.md)

| Início | Fundos | Moedas | Despesas |
|---|---|---|---|
| ![Início no celular](docs/celular.png) | ![Fundos no celular](docs/celular-fundos.png) | ![Moedas no celular](docs/celular-moedas.png) | ![Despesas no celular](docs/celular-despesas.png) |

| Juros compostos | CDB e renda fixa | Temas | Perfil |
|---|---|---|---|
| ![Juros compostos no celular](docs/celular-juros.png) | ![CDB e renda fixa no celular](docs/celular-cdb.png) | ![Temas no celular](docs/celular-temas.png) | ![Perfil no celular](docs/celular-perfil.png) |

No computador:

![Projeção da carteira](docs/historico.png)

As telas usam nomes e valores inventados.

## O que faz

- **Juros compostos:** reajuste do aporte por ano, inflação, imposto de renda regressivo e comparação de dois cenários. Também calcula quanto investir ou quanto tempo falta para uma meta.
- **Fundos imobiliários:** 150 fundos com busca, preço, rendimento, simulação com cotas inteiras e comparação de até três fundos. A data do preço fica à vista, e a pessoa pode digitar o atual.
- **Carteira:** investimentos separados por tipo, evolução, dividendos e resumo do ano. O histórico, no Perfil, junta compras, vendas, depósitos e resgates. Um botão esconde os valores na tela.
- **Perfil:** salário como base dos aportes, com uma estimativa de quanto guardar, metas e lembrete de depósito.
- **Taxas do dia:** CDI, Selic e poupança do Banco Central, com CDB em % do CDI e comparação entre investimentos.
- **Moedas:** dólar, euro e mais 8, com conversor e gráfico, pela cotação oficial do Banco Central.
- **Dívidas:** quanto custa não pagar, pagar aos poucos ou parcelar cartão e empréstimo.
- **Sem internet:** abre com os registros da conta e deixa registrar, editar e apagar. O envio acontece quando a internet volta.
- **Trabalhista:** 13º, FGTS, férias e rescisão para jovem aprendiz e CLT, e quanto separar trabalhando como PJ, com as tabelas de 2026.
- **Projeção e evolução:** quanto a carteira pode render em até 20 anos, como ela cresceu mês a mês e a comparação com o CDI.
- **Rendimentos:** previsão dos próximos pagamentos dos fundos.
- **PDF e link:** salva ou compartilha a simulação.
- **Despesas:** gastos, contas do mês e parcelas, com limite por categoria e quanto sobra do salário.
- **Comprovante vira despesa:** lê PDF, foto ou print no próprio aparelho, sem enviar o arquivo. No Android, funciona pelo Compartilhar do banco.
- **Extrato do banco:** importa OFX e CSV, com conferência antes de salvar e sem repetir o que já existe.
- **Planilha da B3:** importa compras, vendas e dividendos dos fundos a partir do Excel da Área do Investidor.
- **Ações e ETFs:** posição e resultado com o preço que a pessoa informa.
- **Primeiro salário:** seis passos, que se marcam sozinhos, para organizar o dinheiro desde o começo.
- **Avisos no Android:** contas, vencimentos, imposto, depósito e lembrete semanal, agendados no próprio aparelho.
- **Imposto e vencimentos:** estima o imposto na venda de fundos e avisa quando um CDB, LCI ou Tesouro vai vencer.
- **Contas:** login com Google ou com e-mail e senha. O modo visitante testa tudo sem salvar, e dá para entrar sem deixar a conta no aparelho.
- **Bloqueio do app:** PIN, senha, desenho ou biometria.
- **Temas:** oito layouts, no claro e no escuro. O padrão é o preto e amarelo.

## Como funciona

O código, as tecnologias e as decisões estão explicados em [docs/CODIGO.md](docs/CODIGO.md).

| Parte | Onde | Papel |
|---|---|---|
| Interface | `public/` | HTML, CSS e JavaScript sem framework |
| Cálculos | `codigo/nucleo/calculo.js` | Funções puras, cobertas por testes |
| Comprovantes | `codigo/nucleo/comprovante.js` e `public/ler/` | Leitura no aparelho, com pdf.js e Tesseract, e regras testadas para achar valor, data e recebedor |
| Preços | `public/cotacoes.json` e `api/cotacoes.js` | O banco busca na brapi.dev de hora em hora, das 10h30 às 18h30, em dia útil (`pg_cron`) e guarda o último preço. O site só lê |
| Dividendos | `api/dividendos.js` | Função que lê os rendimentos publicados pela B3 |
| Moedas | `api/moedas.js` | Função que lê a cotação oficial do Banco Central para 10 moedas |
| Taxas | `api/taxas.js` | Função que lê as séries públicas do Banco Central: CDI, Selic, poupança, salário mínimo e INPC |
| Dados | `supabase/migrations/` | PostgreSQL no Supabase |

## Segurança

- **RLS no banco:** cada pessoa só lê e altera as próprias linhas.
- **Login:** o Supabase valida a assinatura do token do Google e o `nonce`.
- **Google Agenda:** o escopo `calendar.app.created` só alcança a agenda criada pelo próprio app. O token fica na memória e expira sozinho.
- **Chaves:** a chave da brapi fica no Vault do Supabase. Os valores de `public/config.js` são públicos por natureza.
- **Sem internet:** a cópia no aparelho é cifrada com AES-GCM, com uma chave que o navegador não deixa ler, e some ao sair da conta.
- **Sem rastreio:** não há cookies de anúncio nem de medição de visitas.
- **Content Security Policy** sem scripts embutidos na página.
- A pessoa pode baixar os próprios dados e apagar a conta.

## O que se atualiza sozinho

Tudo, menos o que só muda por lei. Veja [docs/ATUALIZAR.md](docs/ATUALIZAR.md).

## Rodar no seu computador

Precisa de Node 20 ou mais novo.

```bash
npm test             # testes dos cálculos, das importações e das funções do servidor
npx vercel dev       # site e API juntos
```

Para usar as suas contas, troque os valores de `public/config.js` e o endereço do Supabase em `vercel.json`. Para os preços, crie no Vault do Supabase um segredo chamado `brapi` com a sua chave.

## App Android

A pasta `android/` tem um aplicativo em Java com janela própria (WebView). O conteúdo vem do site e se atualiza sozinho; um APK novo só é preciso quando o aplicativo muda. Login do Google, permissão da Agenda, arquivos, impressão e compartilhamento usam as telas do Android, por um canal que só aceita mensagens do endereço do site. O APK é gerado e assinado pelo GitHub Actions e distribuído pelo próprio site. A chave nunca fica no repositório.

## Próximos passos

- [ ] API em Java com Spring Boot usando o mesmo PostgreSQL

## Créditos

Ideia, decisões de produto e testes de uso de [MitchellSec](https://github.com/MitchellSec). O código foi escrito com ajuda de IA (Claude).

Preços: brapi.dev. Dividendos: B3. Taxas: Banco Central. Os valores iniciais dos fundos foram consultados no Investidor10. O projeto não tem ligação com essas instituições. É uma simulação para estudo, não uma recomendação de investimento.

O ícone do Google no botão de login vem do [FirebaseUI](https://github.com/firebase/FirebaseUI-Android) (Apache 2.0).

A leitura de comprovantes usa [pdf.js](https://github.com/mozilla/pdf.js) e [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0).

A letra é a Hanken Grotesk (SIL Open Font License), com a licença em `public/fontes/`.

Licença [MIT](LICENSE).
