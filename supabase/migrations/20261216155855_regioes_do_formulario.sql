-- Formulário de envio de currículo (D-68): a lista de localidades do formulário
-- inclui duas que só existiam no banco de desenvolvimento (cadastradas pela tela
-- de regiões). Aqui elas passam a existir em todo banco, sem duplicar.

insert into public.regions (name, aliases)
select v.name, v.aliases
from (values
  ('26 de Setembro', '{}'::text[]),
  ('Ponte Alta', array['Ponte Alta do Gama'])
) as v(name, aliases)
where not exists (select 1 from public.regions r where lower(trim(r.name)) = lower(trim(v.name)));
