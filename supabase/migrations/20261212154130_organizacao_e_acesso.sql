-- =============================================================================
-- SuperRH Intelligence — Migration 1: organização e controle de acesso
-- Unidades, regiões, mapeamento região → unidade, perfis de usuário e as
-- funções auxiliares usadas por todas as políticas RLS.
-- Referências: PROJECT_CONTEXT.md §2, §3, §7, §9; decisões D-04, D-11, D-21.
-- =============================================================================

-- Schema não exposto à Data API: funções auxiliares de autorização.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('admin_geral', 'admin_unidade', 'rh');

-- -----------------------------------------------------------------------------
-- Utilitário: mantém updated_at
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Unidades (nomes provisórios, editáveis pelo administrador geral)
-- -----------------------------------------------------------------------------
create table public.units (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{2}$'),
  name text not null check (length(trim(name)) between 1 and 120),
  location text check (location is null or length(trim(location)) between 1 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.units is 'Unidades da rede. Desativar com active = false; não há exclusão.';

create trigger units_set_updated_at
  before update on public.units
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Regiões administrativas / cidades (cadastro configurável, sem quantidade fixa)
-- -----------------------------------------------------------------------------
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index regions_name_unique on public.regions (lower(trim(name)));
comment on table public.regions is 'Regiões declaradas pelos candidatos, normalizadas. Configuradas pelo administrador geral.';

create trigger regions_set_updated_at
  before update on public.regions
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Perfis (ligados ao Supabase Auth; papel e unidade nunca vêm de user_metadata)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  role public.user_role not null,
  unit_id uuid references public.units (id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Administrador geral não pertence a unidade; os demais pertencem a exatamente uma.
  constraint profiles_role_unit_check check (
    (role = 'admin_geral' and unit_id is null)
    or (role <> 'admin_geral' and unit_id is not null)
  )
);
create index profiles_unit_id_idx on public.profiles (unit_id);
comment on table public.profiles is 'Papel e unidade de cada usuário. Criado pelo fluxo de convite (Fase 3), nunca pelo próprio usuário.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Mapeamento região → unidade (manual, feito pelo administrador geral)
-- -----------------------------------------------------------------------------
create table public.unit_regions (
  unit_id uuid not null references public.units (id) on delete cascade,
  region_id uuid not null references public.regions (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  primary key (unit_id, region_id)
);
create index unit_regions_region_id_idx on public.unit_regions (region_id);
comment on table public.unit_regions is 'Associação administrativa região → unidade. Não concede acesso a dados internos de candidatos.';

-- -----------------------------------------------------------------------------
-- Funções auxiliares de autorização
-- SECURITY DEFINER para ler profiles sem recursão de RLS; search_path vazio e
-- nomes totalmente qualificados. Ficam no schema private (não exposto à API).
-- Usuário inativo ou sem perfil: todas retornam nulo/falso (sem acesso).
-- -----------------------------------------------------------------------------
create function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.active;
$$;

create function private.current_unit_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.unit_id
  from public.profiles p
  where p.id = (select auth.uid()) and p.active;
$$;

create function private.is_admin_geral()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_user_role() = 'admin_geral', false);
$$;

create function private.is_admin_unidade()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_user_role() = 'admin_unidade', false);
$$;

-- Acesso aos dados internos de uma unidade: admin geral ou membro ativo da unidade.
create function private.can_access_unit(target_unit uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin_geral()
      or (target_unit is not null and target_unit = private.current_unit_id());
$$;

revoke all on function private.set_updated_at() from public;
revoke all on function private.current_user_role() from public;
revoke all on function private.current_unit_id() from public;
revoke all on function private.is_admin_geral() from public;
revoke all on function private.is_admin_unidade() from public;
revoke all on function private.can_access_unit(uuid) from public;
grant execute on function private.current_user_role() to authenticated, service_role;
grant execute on function private.current_unit_id() to authenticated, service_role;
grant execute on function private.is_admin_geral() to authenticated, service_role;
grant execute on function private.is_admin_unidade() to authenticated, service_role;
grant execute on function private.can_access_unit(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Privilégios (Data API): anon não acessa nada; authenticated sob RLS.
-- -----------------------------------------------------------------------------
revoke all on public.units, public.regions, public.profiles, public.unit_regions from anon, authenticated;

grant select, insert, update on public.units to authenticated;
grant select, insert, update on public.regions to authenticated;
grant select, insert, delete on public.unit_regions to authenticated;
grant select, update (full_name, role, unit_id, active) on public.profiles to authenticated;

grant all on public.units, public.regions, public.profiles, public.unit_regions to service_role;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.units enable row level security;
alter table public.regions enable row level security;
alter table public.profiles enable row level security;
alter table public.unit_regions enable row level security;

-- Unidades: admin vê todas; demais veem a própria. Só o admin cria e altera.
create policy units_select on public.units
  for select to authenticated
  using (private.can_access_unit(id));

create policy units_insert on public.units
  for insert to authenticated
  with check (private.is_admin_geral());

create policy units_update on public.units
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

-- Regiões: leitura por qualquer usuário ativo (necessária para exibir candidatos).
create policy regions_select on public.regions
  for select to authenticated
  using (private.current_user_role() is not null);

create policy regions_insert on public.regions
  for insert to authenticated
  with check (private.is_admin_geral());

create policy regions_update on public.regions
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

-- Mapeamento região → unidade: admin gerencia; unidade consulta o próprio.
create policy unit_regions_select on public.unit_regions
  for select to authenticated
  using (private.can_access_unit(unit_id));

create policy unit_regions_insert on public.unit_regions
  for insert to authenticated
  with check (private.is_admin_geral());

create policy unit_regions_delete on public.unit_regions
  for delete to authenticated
  using (private.is_admin_geral());

-- Perfis: cada um vê o próprio; admin geral vê todos; admin da unidade vê a unidade.
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or private.is_admin_geral()
    or (private.is_admin_unidade() and unit_id = private.current_unit_id())
  );

-- Admin geral altera qualquer perfil.
create policy profiles_update_admin_geral on public.profiles
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

-- Admin da unidade altera somente RH da própria unidade, sem promover nem
-- transferir, e nunca o próprio perfil (D-21).
create policy profiles_update_admin_unidade on public.profiles
  for update to authenticated
  using (
    private.is_admin_unidade()
    and role = 'rh'
    and unit_id = private.current_unit_id()
    and id <> (select auth.uid())
  )
  with check (
    role = 'rh'
    and unit_id = private.current_unit_id()
    and id <> (select auth.uid())
  );

-- Sem política de INSERT/DELETE em profiles: perfis são criados pelo fluxo de
-- convite no servidor (D-24) e desativados com active = false.

-- -----------------------------------------------------------------------------
-- Dados iniciais: as seis unidades (nomes e localizações provisórios, §2).
-- O mapeamento região → unidade não é pré-configurado: é tarefa do admin geral.
-- -----------------------------------------------------------------------------
insert into public.units (code, name, location) values
  ('01', 'Unidade 01', 'Samambaia'),
  ('02', 'Unidade 02', 'Samambaia'),
  ('03', 'Unidade 03', 'Samambaia'),
  ('04', 'Unidade 04', 'Ceilândia'),
  ('05', 'Unidade 05', 'Ceilândia'),
  ('06', 'Unidade 06', 'Recanto das Emas');
