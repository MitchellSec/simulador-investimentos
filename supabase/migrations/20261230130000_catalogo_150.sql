-- Catálogo com 150 fundos e variação do preço calculada com o histórico do próprio banco.
-- Cota gratuita da brapi: 1.000 consultas a cada 30 dias corridos. Por dia útil são 5 x 3 (só os mais negociados) + 5 (todos, às 18h) = 20,
-- ou seja, 460 em 23 dias úteis. O histórico de 3 meses é buscado uma vez por fundo e depois cresce sozinho até 1 ano.
alter table public.precos add column if not exists var numeric, add column if not exists var_dias int;

insert into public.precos (t) values
  ('AFHI11'),('AIEC11'),('AJFI11'),('ALZC11'),('ARRI11'),('AZPL11'),('BBFO11'),('BBIG11'),('BBRC11'),
  ('BCIA11'),('BCRI11'),('BGRB11'),('BLMG11'),('BPML11'),('BTAL11'),('BTCI11'),('CPOF11'),('CCME11'),
  ('CLIN11'),('CPLG11'),('CPUR11'),('CXCO11'),('CYCR11'),('DEVA11'),('EXES11'),('FAED11'),('FATN11'),
  ('FCFL11'),('FIGS11'),('FIIB11'),('FIIP11'),('FVPQ11'),('FYTO11'),('GAME11'),('GCRI11'),('GRUL11'),
  ('GTWR11'),('GZIT11'),('HABT11'),('HCTR11'),('HGBL11'),('HREC11'),('HSAF11'),('HSLG11'),('HTMX11'),
  ('IBBP11'),('ICRI11'),('INLG11'),('ITRI11'),('JASC11'),('JCCJ11'),('JSAF11'),('JSCR11'),('KCRE11'),
  ('KFOF11'),('KIVO11'),('LASC11'),('LIFE11'),('MANA11'),('MFII11'),('NEWL11'),('NSLU11'),('HBCR11'),
  ('PLAG11'),('PMIS11'),('PORD11'),('PQDP11'),('RBFM11'),('RBHG11'),('RBHY11'),('RBRL11'),('RBRP11'),
  ('RCRB11'),('RECT11'),('RINV11'),('RZAK11'),('RZAT11'),('RZLC11'),('SAPI11'),('SEQR11'),('SHPH11'),
  ('SNCI11'),('SPXS11'),('TEPP11'),('TMPS11'),('TOPP11'),('TRBL11'),('TRXB11'),('URPR11'),('VCRI11'),
  ('VGRI11'),('VINO11'),('VRTM11'),('VSHO11'),('WHGR11'),('XPCI11'),('XPSF11'),('ZAGH11')
on conflict do nothing;

create or replace function interno.brapi(caminho text) returns extensions.http_response
language plpgsql security definer set search_path = '' as $$
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '8000');
  return extensions.http(('GET', 'https://brapi.dev/api/' || caminho, array[extensions.http_header('Authorization', 'Bearer ' ||
    (select trim(decrypted_secret) from vault.decrypted_secrets where name = 'brapi' limit 1))], null, null)::extensions.http_request);
end $$;
revoke all on function interno.brapi(text) from public, anon, authenticated;

create or replace function interno.atualiza_precos() returns text
language plpgsql security definer set search_path = '' as $$
declare
  f text; r extensions.http_response; x jsonb; hora timestamptz; hj date; usado int; pag int := 0;
  n int := 0; total int; falhas text := ''; feitos text[] := '{}'; novos text[];
  -- Durante o pregão, só as páginas com os mais negociados. No último horário do dia, todos
  limite int := case when extract(hour from now() at time zone 'America/Sao_Paulo') >= 17 then 4 else 2 end;
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'brapi' and trim(decrypted_secret) <> '') then return 'sem chave'; end if;
  select coalesce(sum(consultas), 0) into usado from interno.brapi_uso where quando > now() - interval '30 days';
  if usado + 5 > 990 then return 'limite de 30 dias'; end if;
  select count(*) into total from public.precos;

  -- A lista não informa a hora do preço: ela vem do fundo mais negociado
  begin
    n := n + 1;
    r := interno.brapi('quote/MXRF11');
    if r.status = 200 then hora := (r.content::jsonb -> 'results' -> 0 ->> 'regularMarketTime')::timestamptz; else falhas := 'hora:' || r.status || ' '; end if;
  exception when others then falhas := 'hora:' || sqlstate || ' ';
  end;

  if hora is not null then
    hj := (hora at time zone 'America/Sao_Paulo')::date;
    while pag < limite and cardinality(feitos) < total loop
      pag := pag + 1; n := n + 1;
      begin
        r := interno.brapi('quote/list?type=fund&limit=200&sortBy=volume&sortOrder=desc&page=' || pag);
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

    -- Fundo sem histórico: 3 meses de uma vez, até 12 fundos por horário
    select array_agg(t) into novos from (select a.t from public.precos a where a.t = any(feitos)
      and (select count(*) from public.precos_dia d where d.t = a.t) < 5 order by a.t limit least(12, 990 - usado - n)) z;
    foreach f in array coalesce(novos, '{}') loop
      begin
        n := n + 1;
        r := interno.brapi('quote/' || f || '?range=3mo&interval=1d');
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

    -- Variação desde o preço guardado mais antigo, até 1 ano atrás, e quantos dias ela cobre
    update public.precos a set (var, var_dias) = (select round((a.p / o.p - 1) * 100, 2), hj - o.dia from public.precos_dia o
      where o.t = a.t and o.dia between hj - 370 and hj - 60 order by o.dia limit 1);
  end if;

  insert into interno.brapi_uso (consultas, certos, falhas) values (n, cardinality(feitos), nullif(trim(falhas), ''));
  delete from interno.brapi_uso where quando < now() - interval '90 days';
  delete from public.precos_dia where dia < current_date - 372;
  return cardinality(feitos) || ' de ' || total || ', ' || n || ' consultas' || coalesce(' | ' || nullif(trim(falhas), ''), '');
end $$;
revoke all on function interno.atualiza_precos() from public, anon, authenticated;
