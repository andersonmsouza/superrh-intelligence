-- Fase 3: convites e criação de perfis (D-11, D-21, D-24, D-26).
--
-- Modelo: a chave secreta do servidor só cria a conta no Auth (convite). O perfil,
-- com papel e unidade, é gravado com a sessão de quem convida, e as regras
-- abaixo decidem se a pessoa pode criá-lo:
--   - admin geral: qualquer perfil;
--   - admin da unidade: somente RH da própria unidade.
-- Além disso, o perfil só pode ser criado para uma conta recém-convidada, que
-- ainda não entrou no sistema, com o mesmo e-mail. Ninguém "adota" contas existentes.

-- -----------------------------------------------------------------------------
-- E-mail no perfil (exibido na gestão de usuários; não editável pelo app)
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column email text not null
    check (email = lower(trim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
create unique index profiles_email_key on public.profiles (email);
comment on column public.profiles.email is 'E-mail da conta, copiado no convite. Alterações de e-mail exigirão fluxo próprio.';

-- -----------------------------------------------------------------------------
-- Convite pendente: conta criada há pouco, sem nenhum acesso, com o mesmo e-mail.
-- SECURITY DEFINER porque authenticated não lê auth.users.
-- -----------------------------------------------------------------------------
create function private.is_pending_invite(target_id uuid, target_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = target_id
      and lower(u.email) = lower(target_email)
      and u.last_sign_in_at is null
      and u.created_at > now() - interval '1 hour'
  );
$$;
revoke all on function private.is_pending_invite(uuid, text) from public;
grant execute on function private.is_pending_invite(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- INSERT em profiles (somente pelo fluxo de convite)
-- -----------------------------------------------------------------------------
grant insert (id, email, full_name, role, unit_id) on public.profiles to authenticated;

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (
    id <> (select auth.uid())
    and active
    and private.is_pending_invite(id, email)
    and (
      private.is_admin_geral()
      or (
        private.is_admin_unidade()
        and role = 'rh'
        and unit_id = private.current_unit_id()
      )
    )
  );

-- -----------------------------------------------------------------------------
-- UPDATE: ninguém altera o próprio perfil, nem o admin geral. Evita que o último
-- administrador se desative ou se rebaixe por engano. As demais regras (D-21)
-- continuam iguais.
-- -----------------------------------------------------------------------------
drop policy profiles_update on public.profiles;

create policy profiles_update on public.profiles
  for update to authenticated
  using (
    id <> (select auth.uid())
    and (
      private.is_admin_geral()
      or (
        private.is_admin_unidade()
        and role = 'rh'
        and unit_id = private.current_unit_id()
      )
    )
  )
  with check (
    id <> (select auth.uid())
    and (
      private.is_admin_geral()
      or (
        private.is_admin_unidade()
        and role = 'rh'
        and unit_id = private.current_unit_id()
      )
    )
  );
