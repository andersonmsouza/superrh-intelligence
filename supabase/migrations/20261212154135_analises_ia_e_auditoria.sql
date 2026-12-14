-- =============================================================================
-- SuperRH Intelligence — Migration 4: análises de IA e auditoria
-- Histórico de análises (versões de modelo, prompt e pesos) e registro de
-- auditoria somente de inserção, gravado por triggers.
-- Referências: PROJECT_CONTEXT.md §6, §10; decisão D-09.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Análises de IA
-- 'extracao': leitura de um currículo (visível a quem vê o candidato).
-- 'compatibilidade': candidato × vaga (isolada pela unidade da candidatura).
-- O score é calculado pelo código com pesos versionados (D-09).
-- -----------------------------------------------------------------------------
create type public.ai_analysis_type as enum ('extracao', 'compatibilidade');
create type public.ai_analysis_status as enum ('sucesso', 'erro');

create table public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  analysis_type public.ai_analysis_type not null,
  resume_id uuid references public.resumes (id) on delete cascade,
  application_id uuid references public.job_applications (id) on delete cascade,
  unit_id uuid references public.units (id) on delete restrict,
  status public.ai_analysis_status not null,
  model text not null check (length(model) between 1 and 120),
  prompt_version text not null check (length(prompt_version) between 1 and 60),
  criteria_version text check (criteria_version is null or length(criteria_version) <= 60),
  weights jsonb,
  result jsonb not null default '{}'::jsonb,
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  error_message text check (error_message is null or length(error_message) <= 4000),
  created_at timestamptz not null default now(),
  constraint ai_analyses_target_check check (
    (analysis_type = 'extracao' and resume_id is not null and application_id is null
      and unit_id is null and score is null)
    or (analysis_type = 'compatibilidade' and application_id is not null and unit_id is not null)
  ),
  constraint ai_analyses_success_check check (
    status <> 'sucesso' or analysis_type = 'extracao' or (score is not null and criteria_version is not null and weights is not null)
  )
);
create index ai_analyses_resume_id_idx on public.ai_analyses (resume_id);
create index ai_analyses_application_id_idx on public.ai_analyses (application_id);
create index ai_analyses_unit_id_idx on public.ai_analyses (unit_id);
comment on table public.ai_analyses is 'Histórico imutável de análises. Revisão humana: Fase 7 (P-02).';

-- unit_id da análise de compatibilidade = unit_id da candidatura.
create trigger ai_analyses_inherit_unit
  before insert or update on public.ai_analyses
  for each row execute function private.inherit_application_unit();

revoke all on public.ai_analyses from anon, authenticated;
grant select on public.ai_analyses to authenticated;
grant all on public.ai_analyses to service_role;

alter table public.ai_analyses enable row level security;

create policy ai_analyses_select on public.ai_analyses
  for select to authenticated
  using (
    case analysis_type
      when 'extracao' then private.can_view_resume(resume_id)
      else private.can_access_unit(unit_id)
    end
  );
-- Sem escrita por usuários: análises são gravadas pelo serviço de IA (service_role).

-- -----------------------------------------------------------------------------
-- Auditoria
-- Somente inserção, via triggers SECURITY DEFINER. Ninguém altera nem apaga.
-- Tabelas com dados pessoais registram só os nomes dos campos alterados,
-- sem valores (minimização, LGPD). Leituras não são auditadas pelo banco:
-- ver DEVELOPMENT_LOG.md (limitação registrada).
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  actor_role text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name text not null,
  record_id text,
  unit_id uuid,
  changed_fields text[],
  old_data jsonb,
  new_data jsonb
);
create index audit_logs_occurred_at_idx on public.audit_logs (occurred_at desc);
create index audit_logs_table_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_unit_id_idx on public.audit_logs (unit_id);
comment on table public.audit_logs is 'Registro de auditoria imutável. Leitura: admin geral.';

-- Bloqueia alteração e exclusão de registros de auditoria, inclusive pelo serviço.
create function private.prevent_audit_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registros de auditoria não podem ser alterados nem excluídos.'
    using errcode = '42501';
end;
$$;

create trigger audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function private.prevent_audit_change();

create trigger audit_logs_no_truncate
  before truncate on public.audit_logs
  for each statement execute function private.prevent_audit_change();

-- Trigger genérico de auditoria.
-- TG_ARGV[0] = 'pessoal' → grava apenas os nomes dos campos alterados.
create function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  row_data jsonb := coalesce(new_row, old_row);
  personal boolean := coalesce(tg_argv[0], '') = 'pessoal';
  fields text[];
  record_unit uuid;
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into fields
    from jsonb_each(new_row) n
    where n.value is distinct from old_row -> n.key
      and n.key <> 'updated_at';
    if fields is null then
      return null; -- nada mudou de fato
    end if;
  else
    select array_agg(k order by k) into fields from jsonb_object_keys(row_data) k;
  end if;

  if row_data ? 'unit_id' and jsonb_typeof(row_data -> 'unit_id') = 'string' then
    record_unit := (row_data ->> 'unit_id')::uuid;
  elsif tg_table_name = 'units' then
    record_unit := (row_data ->> 'id')::uuid;
  end if;

  insert into public.audit_logs
    (actor_id, actor_role, action, table_name, record_id, unit_id, changed_fields, old_data, new_data)
  values (
    (select auth.uid()),
    -- Papel do perfil; senão, o papel do banco que fez a chamada (ex.: service_role).
    coalesce(private.current_user_role()::text, nullif(current_setting('role', true), 'none'), session_user),
    tg_op,
    tg_table_name,
    coalesce(row_data ->> 'id', concat_ws(':', row_data ->> 'candidate_id', row_data ->> 'unit_id', row_data ->> 'region_id')),
    record_unit,
    fields,
    case when personal then null else old_row end,
    case when personal then null else new_row end
  );
  return null;
end;
$$;

revoke all on function private.prevent_audit_change() from public;
revoke all on function private.audit_row_change() from public;

-- Tabelas de configuração e controle: valores completos.
create trigger audit_units after insert or update or delete on public.units
  for each row execute function private.audit_row_change();
create trigger audit_regions after insert or update or delete on public.regions
  for each row execute function private.audit_row_change();
create trigger audit_unit_regions after insert or update or delete on public.unit_regions
  for each row execute function private.audit_row_change();
create trigger audit_profiles after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change();
create trigger audit_candidate_units after insert or update or delete on public.candidate_units
  for each row execute function private.audit_row_change();
create trigger audit_jobs after insert or update or delete on public.jobs
  for each row execute function private.audit_row_change();
create trigger audit_recruitment_stages after insert or update or delete on public.recruitment_stages
  for each row execute function private.audit_row_change();
create trigger audit_job_applications after insert or update or delete on public.job_applications
  for each row execute function private.audit_row_change();

-- Tabelas com dados pessoais ou conteúdo sensível: só campos alterados.
create trigger audit_candidates after insert or update or delete on public.candidates
  for each row execute function private.audit_row_change('pessoal');
create trigger audit_resumes after insert or update or delete on public.resumes
  for each row execute function private.audit_row_change('pessoal');
create trigger audit_interviews after insert or update or delete on public.interviews
  for each row execute function private.audit_row_change('pessoal');
create trigger audit_candidate_notes after insert or update or delete on public.candidate_notes
  for each row execute function private.audit_row_change('pessoal');

revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert on public.audit_logs to service_role;

alter table public.audit_logs enable row level security;

create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (private.is_admin_geral());
