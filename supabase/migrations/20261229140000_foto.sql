-- Foto de perfil: só esse item pode ser maior (imagem já reduzida pelo app). Os outros registros seguem com 4.000 letras.
alter table public.registros drop constraint registros_dados_check;
alter table public.registros add constraint registros_dados_check check (
  jsonb_typeof(dados) = 'object'
  and length(dados::text) <= case when lista = 'config' and id = 'foto' then 40000 else 4000 end
);
