-- Área interna: fora do alcance da API pública
create schema interno;
revoke all on schema interno from public, anon, authenticated;

-- Falhas do app. Sem nome, e-mail, conta ou valores. Erros iguais somam na mesma linha e somem após 30 dias.
create table interno.erros (
  chave text primary key,
  versao text not null, mensagem text not null, onde text not null, tela text not null, aparelho text not null,
  vezes integer not null default 1,
  primeira timestamptz not null default now(), ultima timestamptz not null default now()
);
alter table interno.erros enable row level security;

create function public.registrar_erro(versao text, mensagem text, onde text, tela text, aparelho text) returns void
language plpgsql security definer set search_path = '' as $$
declare k text := md5(concat_ws('|', left($1, 12), left($2, 200), left($3, 120)));
begin
  if coalesce($2, '') = '' then return; end if;
  delete from interno.erros e where e.ultima < now() - interval '30 days';
  update interno.erros e set vezes = least(e.vezes + 1, 1000000), ultima = now() where e.chave = k;
  if found or (select count(*) from interno.erros) >= 300 then return; end if;
  insert into interno.erros (chave, versao, mensagem, onde, tela, aparelho)
  values (k, left(coalesce($1, ''), 12), left($2, 200), left(coalesce($3, ''), 120), left(coalesce($4, ''), 20), left(coalesce($5, ''), 20))
  on conflict (chave) do nothing;
end $$;
revoke execute on function public.registrar_erro(text, text, text, text, text) from public;
grant execute on function public.registrar_erro(text, text, text, text, text) to anon, authenticated;

-- Cópia diária dos registros, guardada por 14 dias. Se a pessoa apaga a conta, as cópias vão junto.
create table interno.copias (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  registros jsonb not null,
  primary key (user_id, dia)
);
alter table interno.copias enable row level security;

create function interno.faz_copia() returns void language sql set search_path = '' as $$
  insert into interno.copias (user_id, dia, registros)
  select r.user_id, (now() at time zone 'America/Maceio')::date,
         jsonb_agg(jsonb_build_object('lista', r.lista, 'id', r.id, 'dados', r.dados, 'atualizado_em', r.atualizado_em))
  from public.registros r group by r.user_id
  on conflict (user_id, dia) do update set registros = excluded.registros;
  delete from interno.copias where dia < (now() at time zone 'America/Maceio')::date - 14;
$$;
revoke execute on function interno.faz_copia() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('copia-diaria', '17 6 * * *', 'select interno.faz_copia()');
select interno.faz_copia();

-- Visita diária do site: mantém o projeto ativo e diz se a cópia está em dia
create function public.vivo() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.registros)
      or exists (select 1 from interno.copias where dia >= (now() at time zone 'America/Maceio')::date - 2);
$$;
revoke execute on function public.vivo() from public;
grant execute on function public.vivo() to anon, authenticated;
