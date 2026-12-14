-- =============================================================================
-- Nomes definitivos das seis unidades, informados pelo responsável em 2026-12-12.
-- Substitui os nomes provisórios ("Unidade 01" a "Unidade 06") da migration
-- 20261212154130_organizacao_e_acesso. Códigos e localizações não mudam.
-- =============================================================================
update public.units as u
set name = v.name
from (values
  ('01', 'Samambaia I'),
  ('02', 'Samambaia II'),
  ('03', 'Samambaia III'),
  ('04', 'Ceilândia I'),
  ('05', 'Ceilândia II'),
  ('06', 'Recanto das Emas')
) as v (code, name)
where u.code = v.code
  and u.name is distinct from v.name;
