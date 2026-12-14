-- =============================================================================
-- SuperRH Intelligence — Migration 17: nomes da equipe da unidade (Fase 9)
-- O RH só lê o próprio perfil (RLS de profiles). Para escolher o entrevistador
-- e mostrar quem moveu cada candidatura, a unidade precisa dos nomes da equipe:
-- só id, nome e se está ativo, e só para quem tem acesso à unidade.
-- =============================================================================
create function public.unit_team(p_unit uuid)
returns table (id uuid, full_name text, active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.active
  from public.profiles p
  where private.can_access_unit(p_unit)
    and p.unit_id = p_unit
  order by p.full_name;
$$;
revoke all on function public.unit_team(uuid) from public, anon;
grant execute on function public.unit_team(uuid) to authenticated;
