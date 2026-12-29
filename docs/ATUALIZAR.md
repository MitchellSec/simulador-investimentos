# Como manter o Rendário atualizado

## Sozinho, sem ninguém mexer

| O quê | De onde vem | Quando | Se a fonte falhar |
|---|---|---|---|
| CDI, Selic e poupança | Banco Central | Todo dia | Usa `public/taxas.json` e mostra a data |
| Salário mínimo | Banco Central, série 1619 | Em janeiro | Usa o último valor conhecido |
| Faixas do INSS | Salário mínimo e INPC (série 188) | Quando sai o INPC de dezembro | Usa a tabela do ano anterior e avisa na tela |
| Preço dos fundos | brapi.dev, pelo banco | 6 vezes por dia útil | Usa o último preço e mostra a data |
| Dividendos dos fundos | B3 | Todo dia | Usa a última resposta, depois `public/cotacoes.json` |
| Imposto de LCI e LCA | Regra por data no código | Desde 01/01/2027 | Não depende de fonte |

## À mão, só quando uma lei mudar

Dá para fazer pelo celular: abra o arquivo no GitHub, toque no lápis, mude o número e salve em **Commit changes**. O site publica sozinho.

### Tabela do imposto de renda

Arquivo `codigo/nucleo/calculo.js`, linha que começa com `let TRAB=`.

- `ir`: cada item é `[até quanto, alíquota, parcela a deduzir]`. Exemplo: `[2826.65,.075,182.16]` é até R$ 2.826,65, 7,5%, deduz R$ 182,16.
- `dep`: desconto por dependente.
- `simples`: desconto simplificado do mês.
- `mei`: limite de faturamento do MEI no ano.

A isenção até R$ 5.000 e a redução até R$ 7.350 ficam na função `irDe`, logo abaixo. Confira os valores no site da Receita Federal e rode `npm test`: os testes de 2026 vão pedir os valores novos.

### Imposto de LCI e LCA

Mesmo arquivo: `LCI_IR=.05` (5%) e `LCI_DESDE`.

### Imposto do CDB e do Tesouro

Mesmo arquivo, função `aliquota`.

## Uma ou duas vezes por ano, se quiser

`public/cotacoes.json` guarda o P/VP e a variação do preço em 12 meses. Depois de 90 dias sem atualizar, o app esconde esses dois dados. O resto continua funcionando.

## Lançar tudo de uma vez

Cada mudança no ramo `main` gasta uma publicação da Vercel. Para juntar várias mudanças, envie todas para o ramo `lancamento`, que a Vercel ignora (está em `vercel.json`). O APK final também pode ser gerado nele: em **Actions > APK > Run workflow**, escolha o ramo `lancamento` e o tipo `final`. Quando estiver tudo pronto, junte `lancamento` ao `main` por um pull request. Isso gera uma publicação só.
