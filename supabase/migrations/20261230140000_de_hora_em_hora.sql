-- Preços de hora em hora, de segunda a sexta, das 10h30 às 18h30 de Brasília (o cron usa UTC).
-- A última busca é às 18h30 porque a brapi tem cerca de 30 minutos de atraso: assim ela já traz o fechamento.
-- Por dia útil são 8 x 3 consultas (só os mais negociados) + 5 (todos) = 29, ou 667 em 23 dias úteis. O limite é 1.000 a cada 30 dias.
select cron.unschedule('precos-meia');
select cron.unschedule('precos-cheia');
select cron.schedule('precos-hora', '30 13-21 * * 1-5', 'select interno.atualiza_precos()');
