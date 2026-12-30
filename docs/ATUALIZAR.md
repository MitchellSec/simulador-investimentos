# Como manter o Rendário no ar por muitos anos

O app não depende de nenhuma assinatura. O código está neste repositório, e tudo que ele usa hoje tem plano grátis. Este guia diz o que funciona sozinho, o que fazer se algo parar e como mudar o app sem ajuda.

## Sozinho, sem ninguém mexer

| O quê | De onde vem | Quando | Se a fonte falhar |
|---|---|---|---|
| CDI, Selic e poupança | Banco Central | Todo dia | Usa `public/taxas.json` e mostra a data |
| Moedas | Banco Central (PTAX) | Quatro vezes por dia útil, das 10h às 13h | Usa `public/moedas.json` e mostra a data |
| Salário mínimo | Banco Central, série 1619 | Em janeiro | Usa o último valor conhecido |
| Faixas do INSS | Salário mínimo e INPC (série 188) | Quando sai o INPC de dezembro | Usa a tabela do ano anterior e avisa na tela |
| Preço dos fundos | brapi.dev, pelo banco | De hora em hora, das 10h30 às 18h30, em dia útil | Usa o último preço e mostra a data |
| Juros de cada tipo de dívida | Banco Central | Todo mês | Usa a última média gravada no código |
| Feriados e dias que rendem | Regra no código | Vale para qualquer ano | Não depende de fonte |
| Dividendos dos fundos | B3 | Todo dia | Usa a última resposta, depois `public/cotacoes.json` |
| Imposto de LCI e LCA | Regra por data no código | Desde 01/01/2027 | Não depende de fonte |

## À mão, só quando uma lei mudar

Dá para fazer pelo celular: abra o arquivo no GitHub, toque no lápis, mude o número e salve em **Commit changes**. O GitHub monta o site (**Actions > Montar o site**), confere com os testes e publica. Leva uns dois minutos. Se **Montar o site** falhar, o site continua como estava. É normal a tarefa **Testes** ficar vermelha na primeira mudança: ela roda antes da montagem.

### Tabela do imposto de renda

Arquivo `codigo/nucleo/calculo.js`, no bloco que começa com `TRAB = {`.

- `ir`: cada item é `[até quanto, alíquota, parcela a deduzir]`. Exemplo: `[2826.65, 0.075, 182.16]` é até R$ 2.826,65, 7,5%, deduz R$ 182,16.
- `dep`: desconto por dependente.
- `simples`: desconto simplificado do mês.
- `mei`: limite de faturamento do MEI no ano.

A isenção até R$ 5.000 e a redução até R$ 7.350 ficam na função `irDe`, logo abaixo. Confira os valores no site da Receita Federal e rode `npm test`: os testes de 2026 vão pedir os valores novos.

### Imposto de LCI e LCA

Mesmo arquivo: `LCI_IR = 0.05` (5%) e `LCI_DESDE`.

### Novo feriado nacional

Mesmo arquivo, função `feriados`: copie uma linha e mude a data e o nome.

### Imposto do CDB e do Tesouro

Mesmo arquivo, função `aliquota`.

## Uma ou duas vezes por ano, se quiser

`public/cotacoes.json` guarda o P/VP e a variação do preço em 12 meses. Depois de 90 dias sem atualizar, o app esconde esses dois dados. O resto continua funcionando.

## Lançar tudo de uma vez

Cada mudança no ramo `main` gasta uma publicação da Vercel. Para juntar várias mudanças, envie todas para o ramo `lancamento`, que a Vercel ignora (está em `vercel.json`). O APK final também pode ser gerado nele: em **Actions > APK > Run workflow**, escolha o ramo `lancamento` e o tipo `final`. Quando estiver tudo pronto, junte `lancamento` ao `main` por um pull request. Isso gera uma publicação só.

## Se algo parar

| O que aconteceu | O que fazer |
|---|---|
| O site não abre | Entre em vercel.com e veja se o projeto está pausado ou se a última publicação falhou. Para voltar à anterior: **Deployments**, escolha uma que funcionava, **Promote to Production** |
| O login ou os registros não carregam | Entre em supabase.com. O plano grátis pausa o banco depois de uma semana quase sem uso. A Vercel visita o banco todo dia para evitar isso. Se pausar mesmo assim, abra o projeto e toque em **Restore** ou **Resume**. O prazo é limitado, então responda aos e-mails da Supabase |
| Os preços dos fundos pararam | A chave da brapi pode ter vencido. Gere outra em brapi.dev e troque em **Integrations > Vault**, na Supabase, com o nome `brapi` |
| A entrada com Google parou | Em console.cloud.google.com, veja se o projeto e o cliente OAuth ainda existem |
| Dividendos ou taxas não atualizam | A B3 ou o Banco Central pode ter mudado o endereço. O app segue com o último valor. O endereço fica em `api/dividendos.js`, `api/taxas.js` e `api/credito.js` |

## O que guardar

- As contas de GitHub, Vercel, Supabase, Google e brapi, com verificação em duas etapas. Quem perde a conta perde o acesso.
- A chave que assina o app Android, com a senha em outro lugar. Sem ela, não dá para atualizar o app instalado: seria preciso desinstalar e instalar outro.
- Uma cópia dos seus registros: no app, **Perfil > Seus dados > Baixar meus dados**, uma vez por mês.
- Uma cópia do código, uma vez por ano: no GitHub, **Code > Download ZIP**.

## Limites dos planos grátis

- O plano Hobby da Vercel é só para uso pessoal, sem fins comerciais. Para cobrar, vender ou pôr anúncios, é preciso um plano pago ou outra hospedagem.
- O site é HTML, CSS e JavaScript comuns, mais algumas funções em `api/`. Se a Vercel mudar as regras, ele pode ir para outra hospedagem com poucos ajustes.
- O banco é PostgreSQL comum. A estrutura inteira está em `supabase/migrations/`.

## Continuar o projeto sem quem começou

[CODIGO.md](CODIGO.md) explica cada parte. Qualquer pessoa que programe em JavaScript, ou qualquer assistente de programação, consegue continuar a partir dele. O caminho é: mudar em `codigo/`, rodar `npm run juntar` e `npm test`, e enviar.

## Incluir ou tirar um fundo do catálogo

O catálogo fica em dois lugares, e um teste confere se os dois são iguais:

1. `public/cotacoes.json`: código, nome, tipo, P/VP e os valores iniciais.
2. Tabela `precos` do banco, por uma nova migração em `supabase/migrations/`: `insert into public.precos (t) values ('ABCD11');`

O preço, o histórico de 3 meses e os dividendos chegam sozinhos. A variação do preço também: ela usa o histórico do banco, que cresce até cobrir 1 ano. Só o P/VP é digitado, e some da tela depois de 180 dias sem atualizar.
