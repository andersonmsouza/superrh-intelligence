-- Une as duas políticas de UPDATE em profiles em uma só.
--
-- Motivo: o verificador do Supabase (db advisors, multiple_permissive_policies)
-- avisou que duas políticas permissivas para o mesmo papel e ação são avaliadas
-- em toda alteração. O PostgreSQL já combina políticas permissivas com OR, então
-- a regra continua a mesma (D-21):
--   - o admin geral altera qualquer perfil;
--   - o admin da unidade altera somente RH da própria unidade, sem promover nem
--     transferir, e nunca o próprio perfil.

drop policy profiles_update_admin_geral on public.profiles;
drop policy profiles_update_admin_unidade on public.profiles;

create policy profiles_update on public.profiles
  for update to authenticated
  using (
    private.is_admin_geral()
    or (
      private.is_admin_unidade()
      and role = 'rh'
      and unit_id = private.current_unit_id()
      and id <> (select auth.uid())
    )
  )
  with check (
    private.is_admin_geral()
    or (
      private.is_admin_unidade()
      and role = 'rh'
      and unit_id = private.current_unit_id()
      and id <> (select auth.uid())
    )
  );
