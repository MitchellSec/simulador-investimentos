-- Cada linha é um item da carteira de uma pessoa. Só ela lê e altera.
create table public.registros (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lista text not null check (lista in ('base','compras','proventos','guardado','config')),
  id text not null check (length(id) between 1 and 40),
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and length(dados::text) <= 4000),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, lista, id)
);
alter table public.registros enable row level security;
revoke all on public.registros from anon, authenticated;
grant select, insert, update, delete on public.registros to authenticated;
create policy "le os proprios" on public.registros for select to authenticated using ((select auth.uid()) = user_id);
create policy "cria os proprios" on public.registros for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "altera os proprios" on public.registros for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apaga os proprios" on public.registros for delete to authenticated using ((select auth.uid()) = user_id);

-- Limite por pessoa, para ninguém encher o banco
create function public.limita_registros() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.registros where user_id = new.user_id) >= 5000 then
    raise exception 'Limite de 5000 registros atingido';
  end if;
  return new;
end $$;
revoke execute on function public.limita_registros() from public, anon, authenticated;
create trigger limita_registros before insert on public.registros for each row execute function public.limita_registros();

-- A pessoa apaga a própria conta; os registros vão junto (on delete cascade)
create function public.apagar_minha_conta() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;
