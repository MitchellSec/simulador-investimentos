# Simulador de investimentos

Site para simular juros compostos com aportes que mudam a cada ano, acompanhar fundos imobiliários e ver quanto a sua carteira pode render.

**Site:** https://simulador-investimentos-nine.vercel.app

![Histórico com a projeção da carteira](docs/historico.png)

## O que faz

- **Juros compostos:** reajuste do aporte por ano, inflação, imposto de renda regressivo e comparação de dois cenários. Também calcula quanto investir ou quanto tempo falta para uma meta.
- **Fundos imobiliários:** preço, rendimento e simulação com cotas inteiras. O preço se atualiza sozinho.
- **Carteira:** compras, vendas, rendimentos, depósitos e resgates em juros compostos.
- **Projeção:** gráfico do que você já tem em 1, 5, 10 ou 20 anos.
- **Login opcional com Google:** salva a carteira na conta e envia um lembrete mensal para a Google Agenda.
- Tema claro e escuro, com layout para celular.

## Como funciona

| Parte | Onde | Papel |
|---|---|---|
| Interface | `public/` | HTML, CSS e JavaScript sem framework |
| Cálculos | `public/calculo.js` | Funções puras, cobertas por testes |
| Preços | `api/cotacoes.js` | Função na Vercel que consulta a brapi.dev e guarda em cache |
| Dados | `supabase/migrations/` | PostgreSQL no Supabase |

## Segurança

- **RLS no banco:** cada pessoa só lê e altera as próprias linhas.
- **Login:** o Supabase valida a assinatura do token do Google e o `nonce`.
- **Google Agenda:** o escopo `calendar.app.created` só alcança a agenda criada pelo próprio app. O token fica na memória e expira sozinho.
- **Chaves:** o token da brapi fica só no servidor. Os valores de `public/config.js` são públicos por natureza.
- **Content Security Policy** sem scripts embutidos na página.
- A pessoa pode baixar os próprios dados e apagar a conta.

## Rodar no seu computador

Precisa de Node 20 ou mais novo.

```bash
npm test             # testes dos cálculos e da função de preços
npx vercel dev       # site e API juntos
```

Para usar as suas contas, troque os valores de `public/config.js`, o endereço do Supabase em `vercel.json` e defina `BRAPI_TOKEN` na Vercel.

## Próximos passos

- [ ] API em Java com Spring Boot usando o mesmo PostgreSQL
- [ ] Testes automáticos a cada envio

## Créditos

Ideia, decisões de produto e testes de uso de Mayck Mitchell. O código foi escrito com ajuda de IA (Claude).

Os preços vêm da brapi.dev, e os rendimentos foram consultados no Investidor10. É uma simulação para estudo, não uma recomendação de investimento.

Licença [MIT](LICENSE).
