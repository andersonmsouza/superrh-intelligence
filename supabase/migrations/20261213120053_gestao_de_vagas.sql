-- =============================================================================
-- SuperRH Intelligence — Fase 6: gestão de vagas
-- Cargos padronizados, escolaridade em níveis, ciclo de vida da vaga
-- (rascunho → aberta ⇄ pausada → encerrada, definitiva e com motivo),
-- duplicação e candidaturas (início em Triagem; remoção só no começo).
-- Decisões: D-43 a D-46. Ver PROJECT_CONTEXT.md.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Cargos (D-44): lista padronizada mantida pelo admin geral.
-- -----------------------------------------------------------------------------
create table public.job_positions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 80),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index job_positions_name_unique on public.job_positions (private.normalize_text(name));
comment on table public.job_positions is 'Cargos padronizados da rede (D-44). O título da vaga continua livre.';

create trigger job_positions_set_updated_at
  before update on public.job_positions
  for each row execute function private.set_updated_at();

insert into public.job_positions (name) values
  ('Operador(a) de caixa'),
  ('Fiscal de caixa'),
  ('Empacotador(a)'),
  ('Repositor(a)'),
  ('Repositor(a) de hortifrúti'),
  ('Açougueiro(a)'),
  ('Padeiro(a)'),
  ('Confeiteiro(a)'),
  ('Atendente de padaria'),
  ('Atendente de frios'),
  ('Fiscal de loja'),
  ('Estoquista'),
  ('Conferente'),
  ('Auxiliar de limpeza'),
  ('Auxiliar administrativo'),
  ('Encarregado(a) de setor'),
  ('Gerente de loja');

alter table public.job_positions enable row level security;
revoke all on public.job_positions from anon, authenticated;
grant select, insert, update (name, active) on public.job_positions to authenticated;
grant all on public.job_positions to service_role;

create policy job_positions_select on public.job_positions
  for select to authenticated
  using (private.current_user_role() is not null);
create policy job_positions_insert on public.job_positions
  for insert to authenticated
  with check (private.is_admin_geral());
create policy job_positions_update on public.job_positions
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

create trigger audit_job_positions after insert or update or delete on public.job_positions
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- Vagas: cargo, escolaridade em níveis (D-45), motivo de encerramento (D-46)
-- -----------------------------------------------------------------------------
create type public.education_level as enum (
  'fundamental_incompleto',
  'fundamental_completo',
  'medio_incompleto',
  'medio_completo',
  'tecnico',
  'superior_incompleto',
  'superior_completo'
);

create type public.job_close_reason as enum ('preenchida', 'cancelada', 'outro');

alter table public.jobs
  add column position_id uuid references public.job_positions (id) on delete restrict,
  add column education_level public.education_level,
  add column close_reason public.job_close_reason,
  add column close_note text check (close_note is null or length(trim(close_note)) between 1 and 500),
  add column duplicated_from uuid references public.jobs (id) on delete set null,
  add constraint jobs_close_reason_check check ((status = 'encerrada') = (close_reason is not null)),
  add constraint jobs_requirements_size check (
    cardinality(required_requirements) <= 30
    and cardinality(desired_requirements) <= 30
    and cardinality(competencies) <= 30
  );

create index jobs_position_id_idx on public.jobs (position_id);
create index jobs_duplicated_from_idx on public.jobs (duplicated_from);
create index jobs_created_at_idx on public.jobs (created_at desc);
comment on column public.jobs.education is 'Não usado pela interface desde a Fase 6: a escolaridade é education_level.';

-- Só as colunas de conteúdo e situação podem ser alteradas por usuários.
-- unit_id, created_by e as datas são definidos pelo banco.
revoke update on public.jobs from authenticated;
grant update (
  position_id, title, description, required_requirements, desired_requirements,
  competencies, education_level, experience, status, close_reason, close_note
) on public.jobs to authenticated;

-- Ciclo de vida (D-46):
--   rascunho → aberta | encerrada (cancelada)
--   aberta   → pausada | encerrada
--   pausada  → aberta  | encerrada
--   encerrada: definitiva, nada mais muda.
create function private.validate_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status not in ('rascunho', 'aberta') then
      raise exception 'Uma vaga nova começa como rascunho ou aberta.' using errcode = '23514';
    end if;
    new.close_reason := null;
    new.close_note := null;
    new.opened_at := case when new.status = 'aberta' then now() end;
    new.closed_at := null;
  else
    if old.status = 'encerrada' then
      raise exception 'Vaga encerrada não pode ser alterada. Duplique para abrir outra.' using errcode = '42501';
    end if;
    if new.unit_id <> old.unit_id then
      raise exception 'A unidade da vaga não pode ser alterada.' using errcode = '42501';
    end if;
    if new.status <> old.status and not (
      (old.status = 'rascunho' and new.status in ('aberta', 'encerrada'))
      or (old.status = 'aberta' and new.status in ('pausada', 'encerrada'))
      or (old.status = 'pausada' and new.status in ('aberta', 'encerrada'))
    ) then
      raise exception 'Mudança de situação não permitida.' using errcode = '23514';
    end if;
    if new.status = 'aberta' and old.opened_at is null then
      new.opened_at := now();
    else
      new.opened_at := old.opened_at;
    end if;
    if new.status = 'encerrada' then
      new.closed_at := now();
    else
      new.close_reason := null;
      new.close_note := null;
      new.closed_at := null;
    end if;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.duplicated_from := old.duplicated_from;
  end if;

  if new.position_id is not null and not exists (
    select 1 from public.job_positions p
    where p.id = new.position_id
      and (p.active or (tg_op = 'UPDATE' and p.id = old.position_id))
  ) then
    raise exception 'Cargo inválido.' using errcode = '23514';
  end if;

  if new.status <> 'rascunho' and new.position_id is null then
    raise exception 'Escolha o cargo antes de abrir a vaga.' using errcode = '23514';
  end if;

  return new;
end;
$$;
revoke all on function private.validate_job() from public;

create trigger jobs_validate
  before insert or update on public.jobs
  for each row execute function private.validate_job();

-- -----------------------------------------------------------------------------
-- Candidaturas
--   • só em vaga aberta;
--   • começam na etapa global inicial (Triagem) se nenhuma for informada;
--   • podem ser removidas enquanto a vaga não estiver encerrada e a candidatura
--     não tiver passado da etapa inicial (corrigir uma associação errada).
-- Mover entre etapas, entrevistas e avaliações: Fase 9.
-- -----------------------------------------------------------------------------
create function private.prepare_job_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  job_status public.job_status;
begin
  select j.status into job_status from public.jobs j where j.id = new.job_id;
  if job_status is distinct from 'aberta' then
    raise exception 'Só é possível adicionar candidatos a uma vaga aberta.' using errcode = '23514';
  end if;
  if new.stage_id is null then
    select s.id into new.stage_id
    from public.recruitment_stages s
    where s.unit_id is null and s.active and s.outcome = 'em_andamento'
    order by s.position
    limit 1;
  end if;
  new.created_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function private.prepare_job_application() from public;

-- Roda antes do job_applications_validate (ordem alfabética dos triggers).
create trigger job_applications_a_prepare
  before insert on public.job_applications
  for each row execute function private.prepare_job_application();

create function private.guard_job_application_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.jobs j where j.id = old.job_id and j.status = 'encerrada') then
    raise exception 'A vaga está encerrada: as candidaturas ficam no histórico.' using errcode = '42501';
  end if;
  if (select count(*) from public.application_stage_history h where h.application_id = old.id) > 1 then
    raise exception 'A candidatura já avançou no processo e não pode ser removida.' using errcode = '42501';
  end if;
  return old;
end;
$$;
revoke all on function private.guard_job_application_delete() from public;

create trigger job_applications_guard_delete
  before delete on public.job_applications
  for each row execute function private.guard_job_application_delete();

grant delete on public.job_applications to authenticated;

create policy job_applications_delete on public.job_applications
  for delete to authenticated
  using (private.can_access_unit(unit_id));

-- -----------------------------------------------------------------------------
-- Duplicar vaga (D-46): cria um rascunho com o mesmo conteúdo, na mesma unidade.
-- -----------------------------------------------------------------------------
create function public.duplicate_job(p_job_id uuid)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_new uuid;
begin
  insert into public.jobs (
    unit_id, position_id, title, description, required_requirements, desired_requirements,
    competencies, education_level, experience, status, created_by, duplicated_from
  )
  select j.unit_id,
         case when p.active then j.position_id end,
         left(j.title, 150) || ' (cópia)', j.description, j.required_requirements, j.desired_requirements,
         j.competencies, j.education_level, j.experience, 'rascunho', (select auth.uid()), j.id
  from public.jobs j
  left join public.job_positions p on p.id = j.position_id
  where j.id = p_job_id
  returning id into v_new;

  if v_new is null then
    raise exception 'Vaga não encontrada.' using errcode = 'P0002';
  end if;
  return v_new;
end;
$$;

revoke all on function public.duplicate_job(uuid) from public, anon;
grant execute on function public.duplicate_job(uuid) to authenticated;
