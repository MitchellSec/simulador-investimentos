-- Catálogo maior: de 7 para 52 fundos, sem passar da cota gratuita da brapi (1.000 consultas por mês).
-- O preço de todos vem da lista da brapi, com 200 fundos por página: são de 3 a 5 consultas por horário, contra 52 se fosse um por um.
-- 5 consultas x 6 horários x 23 dias úteis = 690 por mês. O histórico é buscado uma vez por fundo e depois cresce sozinho.
insert into public.precos (t) values
  ('KNIP11'),('BTLG11'),('HGLG11'),('XPLG11'),('KNRI11'),('HGRU11'),('TRXF11'),('GGRC11'),('HGBS11'),
  ('BRCO11'),('PCIP11'),('KNSC11'),('KNHY11'),('KNUQ11'),('KNHF11'),('MCCI11'),('PMLL11'),('ALZR11'),
  ('VILG11'),('PVBI11'),('HGRE11'),('HSML11'),('BTHF11'),('RECR11'),('IRIM11'),('VGIR11'),('HGCR11'),
  ('HFOF11'),('SNME11'),('SNEL11'),('RBVA11'),('BRCR11'),('JSRE11'),('RZTR11'),('TVRI11'),('VRTA11'),
  ('RBRY11'),('VGIP11'),('MCRE11'),('CPSH11'),('BROF11'),('PSEC11'),('RBRX11'),('KORE11'),('TGAR11')
on conflict do nothing;

create or replace function interno.atualiza_precos() returns text
language plpgsql security definer set search_path = '' as $$
declare
  cab extensions.http_header[]; chave text; f text; r extensions.http_response; x jsonb; hora timestamptz; hj date; usado int; pag int := 0;
  n int := 0; ok int := 0; total int; falhas text := ''; feitos text[] := '{}'; novos text[];
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'brapi' limit 1;
  if coalesce(trim(chave), '') = '' then return 'sem chave'; end if;
  select coalesce(sum(consultas), 0) into usado from interno.brapi_uso
    where quando >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  if usado + 5 > 990 then return 'limite do mês'; end if;
  cab := array[extensions.http_header('Authorization', 'Bearer ' || trim(chave))];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '8000');
  select count(*) into total from public.precos;

  -- A lista não informa a hora do preço: ela vem do fundo mais negociado
  begin
    n := n + 1;
    r := extensions.http(('GET', 'https://brapi.dev/api/quote/MXRF11', cab, null, null)::extensions.http_request);
    if r.status = 200 then hora := (r.content::jsonb -> 'results' -> 0 ->> 'regularMarketTime')::timestamptz; else falhas := 'hora:' || r.status || ' '; end if;
  exception when others then falhas := 'hora:' || sqlstate || ' ';
  end;

  if hora is not null then
    hj := (hora at time zone 'America/Sao_Paulo')::date;
    while pag < 4 and cardinality(feitos) < total loop
      pag := pag + 1; n := n + 1;
      begin
        r := extensions.http(('GET', 'https://brapi.dev/api/quote/list?type=fund&limit=200&sortBy=volume&sortOrder=desc&page=' || pag, cab, null, null)::extensions.http_request);
        if r.status <> 200 then falhas := falhas || 'lista:' || r.status || ' '; exit; end if;
        x := r.content::jsonb -> 'stocks';
        exit when jsonb_typeof(x) is distinct from 'array' or jsonb_array_length(x) = 0;
        with l as (
          select distinct on (s ->> 'stock') s ->> 'stock' t, (s ->> 'close')::numeric p from jsonb_array_elements(x) s
            where s ->> 'stock' ~ '^[A-Z]{4}11$' and (s ->> 'close')::numeric > 0.01 and (s ->> 'close')::numeric < 100000
        ), u as (
          update public.precos a set p = l.p, em = hora from l where a.t = l.t returning a.t
        ) select feitos || coalesce(array_agg(t), '{}') into feitos from u;
      exception when others then falhas := falhas || 'lista:' || sqlstate || ' '; exit;
      end;
    end loop;

    -- Desdobramento ou grupamento muda o preço de um dia para o outro: o histórico antigo sai e é buscado de novo, já ajustado
    delete from public.precos_dia d using public.precos a
      where d.t = a.t and a.t = any(feitos) and exists (
        select 1 from (select p from public.precos_dia where t = a.t and dia < hj order by dia desc limit 1) o where a.p / o.p not between 0.6 and 1.7);
    insert into public.precos_dia (t, dia, p) select t, hj, p from public.precos where t = any(feitos)
      on conflict (t, dia) do update set p = excluded.p where precos_dia.p <> excluded.p;
    ok := cardinality(feitos);

    -- Fundo sem histórico: 3 meses de uma vez, até 12 fundos por horário
    select array_agg(t) into novos from (select a.t from public.precos a where a.t = any(feitos)
      and (select count(*) from public.precos_dia d where d.t = a.t) < 5 order by a.t limit least(12, 990 - usado - n)) z;
    foreach f in array coalesce(novos, '{}') loop
      begin
        n := n + 1;
        r := extensions.http(('GET', 'https://brapi.dev/api/quote/' || f || '?range=3mo&interval=1d', cab, null, null)::extensions.http_request);
        if r.status <> 200 then falhas := falhas || f || ':' || r.status || ' '; exit when r.status in (401, 402, 403, 429); continue; end if;
        x := r.content::jsonb -> 'results' -> 0;
        if x ->> 'symbol' is distinct from f or jsonb_typeof(x -> 'historicalDataPrice') is distinct from 'array' then falhas := falhas || f || ':resposta '; continue; end if;
        insert into public.precos_dia (t, dia, p)
          select distinct on (d) f, d, v from (
            select (to_timestamp((h ->> 'date')::bigint) at time zone 'America/Sao_Paulo')::date d, (h ->> 'close')::numeric v
              from jsonb_array_elements(x -> 'historicalDataPrice') h
          ) s where v > 0 and v < 100000 and d < hj order by d
          on conflict (t, dia) do update set p = excluded.p where precos_dia.p <> excluded.p;
      exception when others then falhas := falhas || f || ':' || sqlstate || ' ';
      end;
    end loop;
  end if;

  insert into interno.brapi_uso (consultas, certos, falhas) values (n, ok, nullif(trim(falhas), ''));
  delete from interno.brapi_uso where quando < now() - interval '90 days';
  delete from public.precos_dia where dia < current_date - 370;
  return ok || ' de ' || total || ', ' || n || ' consultas' || coalesce(' | ' || nullif(trim(falhas), ''), '');
end $$;
revoke all on function interno.atualiza_precos() from public, anon, authenticated;
