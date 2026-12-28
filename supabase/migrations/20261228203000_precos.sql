-- Preços dos fundos, buscados na brapi.dev em 6 horários fixos por dia útil.
-- 7 fundos x 6 horários x 23 dias úteis = 966 consultas, dentro das 1.000 mensais do plano gratuito.
-- A chave fica no Vault, com o nome "brapi". O último preço continua valendo se a brapi falhar.
create extension if not exists http with schema extensions;

create table public.precos (
  t text primary key check (t ~ '^[A-Z]{4}11$'),
  p numeric check (p > 0 and p < 100000),
  em timestamptz
);
alter table public.precos enable row level security;
revoke all on public.precos from anon, authenticated;
grant select on public.precos to anon, authenticated;
create policy "qualquer pessoa le os precos" on public.precos for select to anon, authenticated using (true);
insert into public.precos (t) values ('MXRF11'),('GARE11'),('CPTS11'),('VGHF11'),('XPML11'),('VISC11'),('KNCR11');

-- Fechamento de cada dia, para o gráfico. Vem na mesma consulta do preço, sem gastar mais.
create table public.precos_dia (
  t text not null references public.precos (t) on delete cascade,
  dia date not null,
  p numeric not null check (p > 0 and p < 100000),
  primary key (t, dia)
);
alter table public.precos_dia enable row level security;
revoke all on public.precos_dia from anon, authenticated;
grant select on public.precos_dia to anon, authenticated;
create policy "qualquer pessoa le o historico" on public.precos_dia for select to anon, authenticated using (true);

create table interno.brapi_uso (
  quando timestamptz primary key default clock_timestamp(),
  consultas int not null,
  certos int not null,
  falhas text
);
alter table interno.brapi_uso enable row level security;

create function interno.atualiza_precos() returns text
language plpgsql security definer set search_path = '' as $$
declare
  chave text; f text; r extensions.http_response; x jsonb; n int := 0; ok int := 0; falhas text := ''; usado int; preco numeric; hora timestamptz;
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'brapi' limit 1;
  if coalesce(trim(chave), '') = '' then return 'sem chave'; end if;
  select coalesce(sum(consultas), 0) into usado from interno.brapi_uso
    where quando >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  if usado + 7 > 990 then return 'limite do mês'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6000');
  for f in select t from public.precos order by em nulls first, t loop
    begin
      n := n + 1;
      r := extensions.http(('GET', 'https://brapi.dev/api/quote/' || f || '?range=3mo&interval=1d',
        array[extensions.http_header('Authorization', 'Bearer ' || trim(chave))], null, null)::extensions.http_request);
      if r.status <> 200 then
        falhas := falhas || f || ':' || r.status || ' ';
        exit when r.status in (401, 402, 403, 429);
        continue;
      end if;
      x := r.content::jsonb -> 'results' -> 0;
      preco := (x ->> 'regularMarketPrice')::numeric; hora := (x ->> 'regularMarketTime')::timestamptz;
      if x ->> 'symbol' is distinct from f or hora is null or not coalesce(preco > 0, false) then falhas := falhas || f || ':resposta '; continue; end if;
      update public.precos set p = preco, em = hora where t = f;
      insert into public.precos_dia (t, dia, p)
        select distinct on (d) f, d, v from (
          select (to_timestamp((h ->> 'date')::bigint) at time zone 'America/Sao_Paulo')::date d, (h ->> 'close')::numeric v, 0 k
            from jsonb_array_elements(case when jsonb_typeof(x -> 'historicalDataPrice') = 'array' then x -> 'historicalDataPrice' else '[]' end) h
          union all select (hora at time zone 'America/Sao_Paulo')::date, preco, 1
        ) s where v > 0 and v < 100000 order by d, k desc
        on conflict (t, dia) do update set p = excluded.p where precos_dia.p <> excluded.p;
      ok := ok + 1;
    exception when others then falhas := falhas || f || ':' || sqlstate || ' ';
    end;
  end loop;
  insert into interno.brapi_uso (consultas, certos, falhas) values (n, ok, nullif(trim(falhas), ''));
  delete from interno.brapi_uso where quando < now() - interval '90 days';
  delete from public.precos_dia where dia < current_date - 370;
  return ok || ' de ' || n || coalesce(' | ' || nullif(trim(falhas), ''), '');
end $$;
revoke all on function interno.atualiza_precos() from public, anon, authenticated;

-- Horários de Brasília: 10h30, 12h, 13h30, 15h, 16h30 e 18h, de segunda a sexta (o cron usa UTC)
select cron.schedule('precos-meia', '30 13,16,19 * * 1-5', 'select interno.atualiza_precos()');
select cron.schedule('precos-cheia', '0 15,18,21 * * 1-5', 'select interno.atualiza_precos()');
