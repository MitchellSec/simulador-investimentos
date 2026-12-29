-- Aba Despesas: mais uma lista no mesmo lugar, com as mesmas regras de acesso (cada pessoa só vê a própria)
alter table public.registros drop constraint registros_lista_check;
alter table public.registros add constraint registros_lista_check check (lista in ('base','compras','proventos','guardado','config','despesas'));
