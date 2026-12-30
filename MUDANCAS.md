# Mudanças

## 1.39.0
- Reajuste por mês: com o prazo em meses, o reajuste também é em meses, com % ao mês e valor novo a partir do mês escolhido. Vale em Juros, CDB, Fundos e na projeção de 1 ano. Com o prazo em anos, continua por ano
- Fundos: o prazo também pode ser em meses
- Juros: até 24 meses, o gráfico mostra mês a mês
- Quando o prazo é curto demais para o reajuste, a tela explica em vez de só apagar o botão

## 1.38.3
- App Android 1.6.1: a barra da hora e da bateria tem a mesma cor do topo, em todos os layouts

## 1.38.2
- Moedas fica só nos atalhos do Início. Saiu do menu do perfil

## 1.38.1
- Corrigido: a tela às vezes abria um pouco rolada, com a barra do topo escondida
- No computador, a faixa do topo vai até a saudação do Início, como no celular
- Início: Moedas virou um atalho, ao lado de Dividendo, e o Histórico passou para a ponta. A linha do Dólar saiu do fim da tela

## 1.38.0
- Sem internet: o app abre com os registros da conta e deixa registrar, editar e apagar. O que mudar fica em uma fila e é enviado quando a internet voltar
- Se o mesmo registro mudar em dois aparelhos sem internet, vale a última mudança enviada
- A cópia e a fila ficam criptografadas no aparelho e são apagadas ao sair da conta. Se faltar enviar algo, o Sair avisa antes
- Preços, taxas, dividendos e moedas: sem internet, vale a última resposta recebida, com a data dela
- Entrar: opção Manter conectado. Desmarcada, a conta some ao fechar a aba e nada dela fica no aparelho
- Privacidade: nova parte sobre cookies e o que fica no aparelho
- O app inteiro é guardado na primeira visita, e com internet lenta ele abre em até 4 segundos com a cópia

## 1.37.0
- Preto e amarelo passa a ser o layout padrão, no app, no site e na tela de entrar. O Verde continua em Perfil, Temas
- Ícone, imagem de compartilhamento e abertura do app nas cores novas
- App Android 1.6.0: ícone novo
- Página de download nova: o que o app faz, gráficos com taxas e dados reais, instalação, segurança e quem criou
- Moedas: cotação de dólar, euro e mais 8 moedas, conversor e gráfico de 3 meses, com os dados oficiais do Banco Central. Fica no menu do perfil e no Início
- Fundos: saiu o aviso de quantos fundos ainda estavam com o preço anterior
- Dividendos da lista buscados em grupos pequenos, porque a B3 recusava o pedido de todos juntos

## 1.36.0
- Fundos: catálogo de 7 para 150 fundos, com preço, gráfico e dividendos atualizados sozinhos
- Escolher fundo: busca por código, nome ou tipo, e botões por tipo. Os que você já tem aparecem primeiro
- Aviso quando o preço caiu 20% ou mais no período, porque a queda faz o rendimento parecer maior
- No computador, o ícone do Rendário fica no canto esquerdo da barra
- Corrigido: no celular, a linha amarela do layout Preto e amarelo cortava a faixa do Início
- Corrigido: textos amarelos difíceis de ler sobre o fundo branco
- Preços dos fundos de hora em hora, das 10h30 às 18h30, em dia útil
- Por dentro: o banco pega o preço de todos os fundos em uma lista só, com menos consultas do que antes, e calcula a variação com o histórico que ele mesmo guarda
- A tela de fundos não espera mais os dividendos para aparecer

## 1.35.0
- Temas: seis layouts novos, no claro e no escuro: Azul, Roxo, Oceano, Cobre, Rosa e Preto e branco. No Cobre e no Rosa o vermelho das despesas foi ajustado para não se confundir com a cor do tema

## 1.34.0
- Perfil: Segurança. Bloqueio do app com PIN, senha ou desenho, e biometria com o código de reserva. Depois de 5 erros, cada tentativa espera mais. Quem esquece sai da conta e entra de novo
- Segurança também reúne: abrir com os valores escondidos, trocar a senha, sair de todos os aparelhos e, no Android, impedir prints
- Gráficos: cada um pode ser visto em colunas, área, linhas ou rosca, e a escolha fica guardada. Botões para copiar e baixar a imagem, que sai no formato escolhido. O PDF também usa o formato escolhido
- Corrigido: em Juros compostos, "Somar o que já tenho" mostrava fundos e ações. Agora só aparecem CDB, caixinha e outra renda fixa
- Temas: layout preto e amarelo, no claro e no escuro
- App Android 1.5.0: biometria, bloqueio de prints e imagem dos gráficos
- Por dentro: todos os gráficos usam o mesmo desenho (`03-grafico.js`)

## 1.33.0
- Perfil: Temas, com claro, escuro e automático (igual ao do aparelho). O botão de sol e lua saiu do topo e da tela de entrar, que segue sempre o tema do aparelho

## 1.32.0
- Fundos: "Somar o que já tenho" na simulação. Entram só as cotas do fundo aberto, e cada fundo guarda a própria escolha. O resultado separa o que você já tem do dinheiro novo
- Com o olho fechado, "Somar o que já tenho" também esconde os valores em Juros, CDB e Fundos

## 1.31.0
- Despesas em três páginas: Resumo, Lançamentos e Parcelas. A sobra do mês aparece primeiro, e Ler comprovante e Importar extrato viraram botões menores
- Dividendos e Escolher fundo têm página própria
- Perfil: Lembretes e avisos em uma tela só, e Conta e dados em outra. Os endereços antigos continuam funcionando
- As movimentações ficam só no Histórico, com os filtros. A aba Extrato virou Anual, com o resumo do ano e o imposto
- Juros compostos: reajuste e inflação no mesmo lugar
- Menos repetição em Investimentos e Fundos, espaços corrigidos e o aviso de visitante igual em todas as telas
- Novidades mostra as 5 últimas, com Ver todas

## 1.30.1
- Início: calendário no começo da tela, pequeno e com o dia de hoje. Abre ao tocar

## 1.30.0
- Calendário em Despesas: toque no nome do mês para ver o dia de hoje, o que saiu e entrou em cada dia, contas a pagar, vencimentos e feriados. Os dias em que a renda fixa rende ficam em verde, com a estimativa de quanto. Dá para registrar uma despesa ou renda extra no dia escolhido

## 1.29.1
- Gráficos no celular: segurar o dedo não marca mais o texto, e as informações continuam na tela depois de soltar, até tocar fora ou rolar

## 1.29.0
- Ler holerite: envie o PDF, a foto ou o print (do Wiipo ou de outro app) e o salário líquido é preenchido. 13º e férias entram como renda extra. A leitura é feita no aparelho

## 1.28.6
- Despesas e Início: o que entra aparece em verde e o que sai, em vermelho, também nas barras e no gráfico

## 1.28.5
- Despesas: botão Renda extra. O valor soma ao salário do mês, entra na sobra e no disponível, e dá para editar ou excluir

## 1.28.4
- Início mais limpo: parcelas em uma linha, com o próximo valor e o mês em que acabam. Investimentos e avisos mostram só os principais
- Últimos lançamentos saiu do Início e virou Histórico, no Perfil, separado por mês

## 1.28.3
- Início: as despesas mostram quanto do salário já foi, quanto sobra, quanto está disponível e as parcelas, com o mês em que acabam
- Juros compostos: aba Dívidas, com cartão, cheque especial, empréstimos e consignados, taxas médias do Banco Central e o limite legal dos juros do cartão
- O aviso de Desfazer some ao ser arrastado para o lado

## 1.28.2
- Início: Total investido agora é o que a pessoa colocou. Quanto vale hoje fica na Carteira, com a data do preço dos fundos
- Busca de dividendos aceita os dois formatos de resposta da B3

## 1.28.1
- No app e no iPhone instalado, puxar a tela para baixo atualiza os dados sem apagar o que está sendo digitado
- Servidor em São Paulo, para a busca de dividendos na B3, com o motivo quando ela falha

## 1.28.0
- Importar extrato: lê OFX e CSV da conta ou da fatura no próprio aparelho, sugere a categoria e mostra tudo antes de salvar
- O que já foi registrado, dinheiro guardado, estorno, pagamento de fatura e transferência para a própria pessoa ficam de fora, com o motivo
- Avisos no celular (app Android 1.4): contas, vencimentos, imposto, depósito e lembrete semanal, cada um com sua chave; começam desligados, ficam no aparelho e não mostram valores
- Importar planilha da B3: compras, vendas e dividendos dos fundos, com conferência, sem repetir e com desfazer
- Ações e ETFs na carteira, com o preço informado pela pessoa
- Trilha Primeiro salário, com seis passos que se marcam sozinhos
- Downloads: como colocar o Rendário na tela do iPhone
- Com o app instalado, Downloads sai do menu e as novidades ficam em Sobre
- Datas no celular: dá para digitar, com as barras automáticas, ou abrir o calendário pelo ícone
- Editar perfil: foto, nome e data de nascimento (opcional) em uma tela só
- App 1.4.1: aparece no "Abrir com" e no Compartilhar para PDF, OFX, CSV e Excel
- Extrato da conta do Nubank em PDF, conferido com o total de saídas
- Início e Despesas: o que sobra do salário aparece em verde, e o que passa, em vermelho
- Perfil em menu: salário, metas, lembrete, avisos, dados e conta, cada um na própria tela e com o próprio endereço
- Código separado por assunto em `codigo/`; o site recebe a versão enxuta, montada por `npm run juntar`
- Conta do mês que aparece no extrato é marcada como paga; tudo pode ser desfeito de uma vez

## 1.27.0
- Comprovante vira despesa: PDF, foto ou print, lido no próprio aparelho, sem enviar o arquivo a ninguém. Na dúvida, abre o formulário preenchido para conferir; repetido, recebido ou recusado não entra
- App 1.3 e site instalado: o Rendário aparece no Compartilhar do Android
- Despesas: limite por mês em cada categoria, com aviso a partir de 80%
- CDB, LCI/LCA e Tesouro: vencimento opcional; depois dele o valor para de render, e o Início avisa 30 dias antes
- Fundos: imposto estimado na venda (20% do lucro), com prejuízo abatido, prazo do DARF e opção de marcar como pago
- Aviso de visitante em uma linha
- Cadastro com e-mail e senha ligado, com código enviado por e-mail
- O site abre na tela de entrar: a pessoa entra na conta ou segue como visitante
- Tema claro ou escuro conforme o aparelho; o botão de sol e lua continua valendo, e agora também aparece na tela de entrar
- App 1.2: a janela do Android acompanha o tema do aparelho
- Tela de entrar nova: caixa fosca sobre gráficos desfocados, com Google, e-mail e senha, cadastro e "Esqueci a senha" por código
- Sem login dá para testar tudo, com aviso de que os registros somem ao fechar; quem entra leva o que registrou para a conta
- O nome Rendário, no topo, leva para o Início
- Botões com animação; Excluir fica vermelho ao passar o mouse
- Perfil com foto: a da conta do Google, uma enviada pela pessoa ou um dos 8 bonecos do Rendário
- Minha carteira: nova parte Despesas, ao lado de Investimentos, com gastos avulsos, contas de todo mês e compras parceladas, com 12 categorias
- Quanto sobra do salário, quanto falta pagar e quanto fica livre depois de guardar
- Para onde vai o dinheiro, por categoria, maiores gastos e comparação mês a mês
- Resumo das despesas no Início
- "Baixar o app" saiu do topo e virou Downloads, no menu do perfil
- Banco: a lista "despesas" entra na tabela de registros, com as mesmas regras de acesso

## 1.26.1
- Menu de três pontos com Editar e Excluir em lançamentos, dividendos, resgates, metas, salário e lembrete
- Lembrete de depósito: agora dá para excluir, no Perfil e no Início; sai também da Google Agenda
- App Android: a lista dos campos de escolha, que abria transparente, agora tem fundo sólido
- Navegador: em telas médias, o botão de tema não fica mais em cima de "Baixar"
- Fundos: o simulador fica no topo, ao lado do resultado; a lista de fundos vem depois, com o atalho "Trocar fundo"
- Metas: reajuste anual do valor guardado por mês
- Carteira: a projeção aceita depósito por mês, com reajuste anual
- LCI e LCA: 5% de imposto no que for aplicado de 2027 em diante (Lei 15.588/2026)
- Salário mínimo e faixas do INSS vêm do Banco Central e mudam sozinhos todo ano
- Total da carteira igual em todas as telas (diferença de 1 centavo)
- Dividendos dos fundos vêm da B3 todo dia, sem custo; fundo novo já vem com o que pagou em 12 meses
- P/VP acompanha o preço do dia
- Privacidade e termos revisados: motivo de cada uso dos dados, empresas de fora do Brasil, menores de idade e fontes
- Removido o APK de teste com o nome antigo

## 1.26.0
- Reajuste anual do aporte, em % ou com valor por ano, também em CDB, LCI/LCA, Tesouro, poupança e fundos imobiliários

## 1.25.1
- CDB: comparação e porcentagens do CDI reunidas em "Porcentagens e comparações", abaixo de "Como calculamos"

## 1.25.0
- Tabelas ano a ano ou mês a mês em CDB, fundos e carteira, com botão de copiar
- CDB e renda fixa ganhou a tabela de evolução

## 1.24.0
- Trabalhista, no menu do perfil: 13º, FGTS, férias e rescisão para jovem aprendiz e CLT, e quanto separar para PJ
- Lista de direitos de cada tipo de contrato e testes das contas com exemplos oficiais

## 1.23.1
- Faixa larga onde começa outro assunto, como entre a lista de fundos e a simulação
- O fundo tocado não fica mais destacado depois que a simulação muda

## 1.23.0
- Fundos: renda ano a ano ou mês a mês, no gráfico e na tabela

## 1.22.1
- Rodapé (baixar o app, privacidade, termos e aviso) levado para "Sobre"

## 1.22.0
- Perguntas frequentes em uma parte própria, "Sobre", abaixo de "Sair" no menu do perfil

## 1.21.0
- Visual refeito: faixa verde no topo, campos e resultados em lista, sem caixas, números menores e textos curtos
- Início com um bloco para cada investimento e atalho para o extrato
- Explicações dos cálculos reunidas em "Como calculamos"
- Letra Hanken Grotesk, servida pelo próprio site

## 1.20.0
- Botão Voltar na comparação de cenários, nos formulários, no perfil e no download; o voltar do Android fecha o que estiver aberto
- Desfazer ao remover cenário, reajuste, fundo, salário ou meta, ao voltar ao exemplo, ao usar o salário e ao marcar o depósito
- Visual refeito: letra Onest servida pelo próprio site, cantos, botões e barra de baixo novos, nos dois temas
- Barra do rendimento: quanto você colocou e quanto rendeu, no início e nas calculadoras
- Atalhos com ícone no início e telas grandes melhor aproveitadas
- Texto da página de download corrigido: o aplicativo não depende do Chrome

## 1.19.1
- Botão de login com o ícone oficial do Google, no aplicativo e no perfil

## 1.19.0
- Aplicativo Android com janela própria: não depende mais do Chrome nem mostra barra de endereço
- No aplicativo, login, agenda, arquivos, impressão e compartilhamento usam as telas do Android

## 1.18.0
- Gráfico do preço de 1 semana a 1 ano no fundo escolhido e no registro de compra
- "Atualizado às" nos preços
- Preços dos fundos buscados pelo banco em 6 horários fixos por dia útil, dentro da cota gratuita da brapi.dev
- O site lê os preços do banco: visitas não gastam a cota, e o último preço vale se a fonte falhar

## 1.17.1
- O menu fecha depois do login e não cobre mais o aviso de trazer os registros
- A confirmação de conta apagada não aparece mais como erro

## 1.17.0
- Corrigida a barra do resultado, que cobria os campos com o teclado aberto
- Preços dos fundos preparados para atualizar de hora em hora no pregão, com a chave gratuita da brapi.dev
- Faixa com o horário do preço e da próxima atualização
- O último preço recebido fica guardado no aparelho se a busca falhar

## 1.16.0
- Barra com o resultado nas calculadoras do celular
- Fundos dividido em Simular e Comparar
- Tabelas longas recolhidas no celular
- Editar e Apagar atrás dos três pontos nas listas
- Metas ficam só no Meu perfil
- Menos tamanhos de letra e de canto, atraso em amarelo e links maiores para o toque

## 1.15.0
- Salário atual no Meu perfil, com a parte que a pessoa quer guardar
- Estimativa de quanto guardar conforme o salário (10%, 15% ou 20%)
- Juros, CDB, Fundos, meta e lembrete começam com esse valor
- O olho esconde também os valores dentro dos formulários do perfil

## 1.14.0
- Tela Meu perfil, com metas, lembrete de depósito, seus dados e conta
- Início mostra o andamento da meta
- Carteira fica só com os investimentos

## 1.13.0
- Carteira reorganizada em Investimentos, Evolução e Extrato, sem números nem listas repetidos
- "Dividendo" é o nome usado em todas as telas
- Objetivo e meta de renda guardados para a futura tela de Perfil

## 1.12.0
- Resumo do ano e planilha com as movimentações
- Primeiros passos para quem entra pela primeira vez
- Cópia diária dos registros, guardada por 14 dias
- Aviso automático de falhas, sem dados pessoais
- Contato por e-mail

## 1.11.0
- O app agora se chama Rendário
- Endereço novo e aplicativo Android com o nome novo
- As taxas do Banco Central tentam de novo quando a resposta vem vazia

## 1.10.0
- Botão de olho que esconde os valores pessoais na tela

## 1.9.1
- Corrigido: sem login, "Registrar compra" volta a funcionar para fundos

## 1.9.0
- "Meus investimentos" no Histórico: cada tipo com seu formulário, seus totais e seus registros
- Compra e venda de fundos saíram da Carteira e foram para o Histórico
- Movimentações com filtro por tipo
- Taxa sugerida para CDB, LCI, Tesouro e poupança

## 1.8.0
- Tela Início com total, rendimento do mês, objetivo, lembrete e últimas movimentações
- Botões rápidos para registrar depósito, compra e rendimento
- No celular, os formulários ficam recolhidos para quem já tem registros
- Carteira e Histórico ligados por abas no topo

## 1.7.0
- "Meu objetivo" no histórico: progresso, previsão de chegada e quanto guardar para chegar até uma data
- Botão para repetir um depósito
- Aplicativo Android de teste, com tela de abertura e preferência pelo Chrome

## 1.6.0
- Nome novo: Rendaí, com ícone próprio no site e no aplicativo

## 1.5.0
- Histórico com dividendos e juros compostos mês a mês, em gráfico e tabela
- Todas as movimentações em uma lista só, com filtros
- "Somar o que já tenho" separado por tipo (CDB, LCI, Tesouro, poupança, fundos): só aparece o que a pessoa registrou
- Tipo do investimento no cadastro de depósito
- Menu embaixo da tela no celular
- Página para baixar o app, tela de login do app e aviso de atualização

## 1.4.0
- Aba própria para CDB, LCI, Tesouro Selic e poupança, com as taxas do dia
- Aba Juros mais leve, com os opcionais em linhas que abrem ao tocar
- Evolução do patrimônio mês a mês e comparação com o CDI
- Previsão dos próximos rendimentos dos fundos
- Instalação como app no celular e abertura sem internet

## 1.3.0
- Taxa em "% do CDI", com botões de 100%, 110% e 120%, Selic e poupança do dia (Banco Central)
- Comparação entre CDB, LCI ou LCA, Tesouro Selic e poupança
- Salvar em PDF e compartilhar a simulação por link

## 1.2.0
- Perguntas frequentes na calculadora
- Termos de uso
- Imagem e descrição ao compartilhar o link

## 1.1.0
- Preço dos fundos atualizado sozinho pela brapi.dev, com cache

## 1.0.0
- Simulador de juros compostos, fundos imobiliários e carteira
- Histórico com projeção, depósitos e resgates em juros compostos
- Conta com login do Google e dados isolados por pessoa
- Lembrete mensal na Google Agenda
- Política de privacidade, cópia dos dados e exclusão da conta
