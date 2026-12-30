# Como o código funciona

O Rendário é um site em JavaScript puro, com app Android, banco PostgreSQL e funções no servidor. As contas são feitas no aparelho da pessoa. O servidor só entrega páginas, taxas, preços e os registros de cada conta.

- [O que foi usado](#o-que-foi-usado)
- [Mapa das partes](#mapa-das-partes)
- [Pastas e arquivos](#pastas-e-arquivos)
- [O código, parte por parte](#o-código-parte-por-parte)
- [Segurança](#segurança)
- [Testes](#testes)
- [Como publicar](#como-publicar)

## O que foi usado

### Linguagens e bibliotecas

| Tecnologia | Onde | Por que |
|---|---|---|
| HTML e CSS | `public/` | Telas, temas claro e escuro e layout do celular |
| JavaScript, sem framework | `public/` | Página leve e sem etapa de build |
| Node.js | `api/` e `testes/` | Funções do servidor e testes, sem dependências instaladas |
| SQL (PostgreSQL) | `supabase/` | Banco, regras de acesso e tarefas agendadas |
| Java 17 | `android/` | Aplicativo Android |
| [pdf.js](https://github.com/mozilla/pdf.js) 6.5 | `public/ler/v1/` | Lê o texto de comprovantes em PDF |
| [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0 | `public/ler/v1/` | Lê o texto de fotos e prints |
| [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) | `public/fontes/` | Letra do site, hospedada junto |

### Serviços

| Serviço | Papel |
|---|---|
| GitHub e GitHub Actions | Guarda o código, roda os testes, compila e assina o APK |
| Vercel | Publica o site e roda as funções de `api/` |
| Supabase | PostgreSQL, login e cofre de segredos |
| Google Cloud | Login com Google e permissão da Agenda |
| Gmail (SMTP) | Envia os códigos de cadastro e de senha nova |
| brapi.dev | Preço dos fundos imobiliários |
| B3 | Dividendos dos fundos |
| Banco Central (SGS) | CDI, Selic, poupança, salário mínimo e INPC |

### Ferramentas de desenvolvimento

| Ferramenta | Para que foi usada |
|---|---|
| Claude | Escrever e revisar o código, com as decisões de produto tomadas por uma pessoa |
| Playwright e Chrome | Abrir as telas e testar cada fluxo no tamanho de celular e computador |
| axe-core | Procurar falhas de acessibilidade |
| Gradle 8.11 | Compilar o aplicativo Android |

## Mapa das partes

```mermaid
flowchart TB
  G[GitHub<br/>código e APK] -->|publica| V[Vercel<br/>páginas e funções]
  A[Site e app Android<br/>telas, contas e comprovante] -->|abre as telas| V
  A -->|entra e salva| S[Supabase<br/>contas, registros e preços]
  A --> O[Google<br/>login e Agenda]
  BC[Banco Central] -->|taxas| V
  B3[B3] -->|dividendos| V
  BR[brapi.dev] -->|preços| S
  S -->|códigos| M[Gmail]
```

## Pastas e arquivos

| Caminho | O que faz |
|---|---|
| `codigo/app/` | O app em 45 partes, uma por assunto: juros, fundos, login, despesas, avisos e outras. O número dá a ordem |
| `codigo/telas/` | As telas, uma por arquivo |
| `codigo/estilo/` | Aparência, temas e tamanhos de tela |
| `codigo/nucleo/calculo.js` | Só as contas, sem nada de tela |
| `codigo/nucleo/comprovante.js` | Transforma o texto do comprovante em valor, data e recebedor |
| `codigo/nucleo/holerite.js` | Lê holerite: mês, recebido, descontos e líquido, sem guardar dados pessoais |
| `codigo/nucleo/extrato.js` | Lê extrato em OFX e CSV e separa o que é gasto |
| `codigo/nucleo/b3.js` | Abre o Excel da B3 e separa compras, vendas e dividendos |
| `codigo/nucleo/tema.js` e `erros.js` | Tema antes de a página aparecer e aviso de defeito sem dados pessoais |
| `codigo/juntar.mjs` | Monta `public/` a partir das pastas acima |
| `public/` | O que o site entrega. `app.js`, `estilo.css`, `index.html` e os arquivos do núcleo são gerados: não edite |
| `public/config.js` | Endereços públicos dos serviços e opções ligadas |
| `public/sw.js` | Guarda as páginas e os últimos preços para abrir sem internet, e recebe arquivos compartilhados |
| `public/versao.json` | Versão, novidades e dados do APK |
| `api/taxas.js` | Taxas do Banco Central |
| `api/moedas.js` | Cotação oficial de 10 moedas, do Banco Central |
| `api/credito.js` | Juros médios de cada tipo de dívida, do Banco Central |
| `api/dividendos.js` | Rendimentos publicados pela B3 |
| `api/cotacoes.js` e `api/historico.js` | Último preço e preço por dia, lidos do banco |
| `api/vivo.js` | Visita diária que mantém o banco ativo e confere a cópia de segurança |
| `supabase/migrations/` | Mudanças do banco, em ordem |
| `supabase/emails/` | Textos dos e-mails com código |
| `android/java/Abertura.java` | Janela do aplicativo e ponte com o Android |
| `android/java/Avisos.java` | Guarda e mostra os avisos no celular |
| `testes/` | Testes automáticos |
| `.github/workflows/` | Testes a cada mudança e geração do APK |
| `vercel.json` | Cabeçalhos de segurança, cache e tarefa diária |

## Como mudar o código

1. Mude o arquivo em `codigo/`.
2. Rode `npm run juntar`. Ele monta `public/` sem comentários e sem espaços.
3. Rode `npm test`. Um dos testes falha se o passo 2 foi esquecido.

As partes de `codigo/app/` dividem o mesmo espaço de nomes: uma função criada em uma parte pode ser usada em outra.

**O que roda no navegador pode ser lido por qualquer pessoa.** Encurtar o código deixa o site mais leve, mas não esconde nada. Por isso, chave secreta, regra de acesso e busca de preços ficam no servidor e no banco. As contas ficam no aparelho de propósito: assim, comprovante, extrato e simulações não precisam ser enviados a ninguém.

## O código, parte por parte

### 1. Telas sem framework

Cada tela é um bloco de `index.html`. O endereço diz qual mostrar: `#fundos`, `#despesas`, `#perfil`. A função `aba()`, em `codigo/app/08-navegacao.js`, lê esse endereço, esconde as outras telas e muda o título. O botão Voltar do celular funciona porque cada tela tem o próprio endereço.

### 2. Onde os registros ficam

O app trabalha com listas: `compras`, `proventos`, `guardado`, `despesas` e `config`. Duas funções cuidam de todas:

```js
grava('despesas', id, { n: 'Mercado', v: 50, data: '2026-12-29', c: 'mer', rep: 'n' })
apaga('despesas', id)
```

O destino muda conforme a pessoa, e o resto do código não precisa saber:

| Quem usa | Destino |
|---|---|
| Entrou na conta | Tabela `registros`, no Supabase |
| Visitante | `sessionStorage`, que some ao fechar a aba |

Tudo que é lido passa antes pelos validadores de `ler1`. Um registro com data ou valor inválido é ignorado, em vez de quebrar a tela.

### 3. As contas

`calculo.js` tem só funções puras: recebem números e devolvem números. Por isso dá para testar sem abrir o site. Exemplo, com os juros de cada mês:

```js
const juros = saldo * taxaMes;
saldo += juros + aporte;
```

| Função | O que calcula |
|---|---|
| `simular` | Evolução mês a mês, com aporte, imposto e inflação |
| `imposto` | Tabela regressiva, com o prazo de cada depósito |
| `impostoLci` | 5% sobre LCI e LCA aplicadas de 2027 em diante |
| `saldoDe` | Valor de um depósito em uma data, com resgates e vencimento |
| `impostoFundos` | 20% do lucro nas vendas, com prejuízo abatido |
| `despesasDoMes` | Gastos avulsos, contas do mês e parcelas |
| `decimo`, `ferias`, `rescisao` | Contas trabalhistas |

### 4. Comprovante que vira despesa

O arquivo não sai do aparelho.

```mermaid
flowchart LR
  A[PDF, foto ou print] --> B{Tem texto?}
  B -->|sim| C[pdf.js]
  B -->|não| D[Tesseract]
  C --> E[comprovante.js<br/>valor, data, recebedor]
  D --> E
  E --> F{Dados claros?}
  F -->|sim| G[Salva a despesa]
  F -->|não| H[Abre o formulário<br/>para conferir]
```

- Fotos passam para tons de cinza. Prints em tema escuro são invertidos antes da leitura.
- O valor preferido é o "valor pago". Saldo, tarifa, juros e desconto são ignorados.
- O código da transação evita registrar o mesmo comprovante duas vezes.
- Dinheiro recebido e pagamento recusado não viram despesa.
- Os leitores somam cerca de 7 MB e só são baixados no primeiro uso.

### 5. Extrato do banco

`extrato.js` recebe o texto do arquivo e devolve os gastos. Ele reconhece as colunas pelo nome, aceita valores como `1.234,56` e `1234.56` e lê arquivos antigos com acentos em `windows-1252`.

Cada lançamento ganha um código calculado a partir da identificação, da data e do valor. É ele que impede a mesma linha de entrar duas vezes, mesmo se o arquivo for baixado de novo em outro formato.

O extrato da conta do Nubank também é lido em PDF. A soma dos gastos lidos é comparada com o "Total de saídas" do próprio arquivo, e a tela avisa se não bater.

A pessoa confere a lista antes de salvar. Na conta, os itens vão em lotes de 200, e um erro no meio desfaz tudo.

**Planilha da B3.** Um `.xlsx` é um zip com arquivos XML. `b3.js` abre só o necessário, com o `DecompressionStream` do próprio navegador e um limite de tamanho, sem biblioteca. As colunas são achadas pelo nome. Só fundos imobiliários entram; ações, ETFs e direitos aparecem com o motivo.

**Ações.** O preço é digitado pela pessoa, porque a B3 só permite distribuir cotações com autorização. Elas ficam na lista `guardado`, com o tipo `a`, separadas dos fundos para não entrar no imposto deles.

### 6. Login

O login conversa direto com o Supabase, sem biblioteca.

- **Google:** o app gera um número aleatório (`nonce`), e o Supabase confere a assinatura do Google e esse número.
- **E-mail e senha:** cadastro e senha nova usam um código de 8 dígitos, digitado na própria tela. Assim não há chave de acesso em links.
- **Sessão:** a chave curta é renovada sozinha. Sair encerra a sessão no servidor.

### 7. Funções do servidor

As funções de `api/` só aceitam `GET`, conferem o que recebem e guardam a resposta em cache. Quando uma fonte falha, o site usa o último valor conhecido e mostra a data dele.

Os preços são buscados pelo próprio banco, com `pg_cron`, de hora em hora, das 10h30 às 18h30, em dia útil. Assim, o número de visitas não aumenta o gasto com a fonte de preços.

### 8. Aplicativo Android

O app é uma `WebView` com o endereço do site. A página pede ações ao Android por uma ponte de mensagens:

```js
await NAT('compartilhar', { texto: 'Minha simulação' })
```

O lado Java atende uma lista fixa de pedidos: login, agenda, salvar, imprimir, copiar, compartilhar, tema, comprovante recebido e avisos. Só o endereço do site consegue usar a ponte.

**Avisos.** `listaAvisos()`, em `calculo.js`, monta até 60 avisos a partir dos registros. O Android guarda a lista no aparelho e agenda um alarme por vez, o do próximo. O alarme é aproximado, para não pedir a permissão de alarme exato, e é refeito quando o celular liga. A lista não leva valores em reais e é apagada quando a pessoa sai da conta.

## Segurança

| Risco | Proteção |
|---|---|
| Ver dados de outra pessoa | Row Level Security: o banco só devolve linhas de quem entrou |
| Código estranho na página | Content Security Policy, e textos digitados são tratados antes de aparecer |
| Senha vazada | O Supabase guarda só o resumo (hash) da senha |
| Chave no repositório | Segredos ficam no Vault, no Supabase e no GitHub Secrets. O `.gitignore` bloqueia arquivos de chave |
| APK falso | Todo APK é assinado, e o site mostra o SHA-256 |
| Banco lotado por uma pessoa | Até 5.000 registros por conta e tamanho máximo por registro |
| Perda de dados | Cópia diária, guardada por 14 dias |
| Alguém com o celular destravado | Bloqueio do app, em Perfil, Segurança: PIN, senha ou desenho guardados como resumo (PBKDF2 com sal), espera depois de 5 erros e biometria conferida pelo aparelho. É uma barreira para quem pega o aparelho, não para quem tem ferramentas de desenvolvedor |
| Arquivo malicioso no Compartilhar | Até 15 MB, só de outros apps, lido na memória e sem guardar |

A regra que separa as contas é do banco:

```sql
create policy "le os proprios" on public.registros
  for select to authenticated
  using ((select auth.uid()) = user_id);
```

Há regras iguais para criar, alterar e apagar. Mesmo que alguém mude o código do site no próprio navegador, o banco recusa.

Os valores de `public/config.js` são públicos por natureza. Eles identificam o projeto e não dão acesso aos registros.

## Testes

```bash
npm test
```

São 103 testes, sem instalar nada além do Node. Eles cobrem juros, impostos, contas trabalhistas, despesas, taxas, preços, dividendos, comprovantes e extratos. O GitHub roda todos a cada mudança. Os exemplos usam nomes e valores inventados.

## Como publicar

1. Junte as mudanças no ramo `lancamento`, que a Vercel ignora.
2. Atualize a versão em `codigo/app/11-aplicativo.js`, `versao.json` e `package.json`, e anote em `MUDANCAS.md`.
3. Com os testes verdes, abra um pull request para `main`. A Vercel publica sozinha.
4. Se o aplicativo mudou, rode **Actions > APK > Run workflow** com o tipo `final`.

O que se atualiza sozinho e o que depende de lei está em [ATUALIZAR.md](ATUALIZAR.md). A configuração do login por e-mail está em [LOGIN.md](LOGIN.md).
