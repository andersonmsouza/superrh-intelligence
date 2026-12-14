-- =============================================================================
-- SuperRH Intelligence — Fase 7: inteligência artificial
-- 1. Fila de análises (ai_jobs, D-50): o painel pede, o serviço Python executa.
-- 2. Perfil profissional aprovado pelo admin geral (candidate_profiles, D-48).
-- 3. Funções: pedir análise (confere quem pede), retirar da fila (só o
--    serviço), aprovar perfil (só o admin geral).
-- 4. Pedidos automáticos: currículo vigente novo e candidato adicionado a vaga.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fila de análises
-- -----------------------------------------------------------------------------
create type public.ai_job_status as enum ('pendente', 'processando', 'concluido', 'erro');

create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  analysis_type public.ai_analysis_type not null,
  resume_id uuid references public.resumes (id) on delete cascade,
  application_id uuid references public.job_applications (id) on delete cascade,
  unit_id uuid references public.units (id) on delete cascade,
  status public.ai_job_status not null default 'pendente',
  attempts integer not null default 0 check (attempts between 0 and 10),
  run_after timestamptz not null default now(),
  error_message text check (error_message is null or length(error_message) <= 1000),
  requested_by uuid references public.profiles (id) on delete set null,
  analysis_id uuid references public.ai_analyses (id) on delete set null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint ai_jobs_target_check check (
    (analysis_type = 'extracao' and resume_id is not null and application_id is null)
    or (analysis_type = 'compatibilidade' and application_id is not null and resume_id is null)
  )
);
-- Um pedido ativo por alvo: pedir de novo enquanto está na fila devolve o mesmo.
create unique index ai_jobs_active_resume_idx on public.ai_jobs (resume_id)
  where status in ('pendente', 'processando') and analysis_type = 'extracao';
create unique index ai_jobs_active_application_idx on public.ai_jobs (application_id)
  where status in ('pendente', 'processando') and analysis_type = 'compatibilidade';
create index ai_jobs_queue_idx on public.ai_jobs (run_after) where status = 'pendente';
create index ai_jobs_application_id_idx on public.ai_jobs (application_id);
create index ai_jobs_resume_id_idx on public.ai_jobs (resume_id);
create index ai_jobs_unit_id_idx on public.ai_jobs (unit_id);
create index ai_jobs_requested_by_idx on public.ai_jobs (requested_by);
create index ai_jobs_analysis_id_idx on public.ai_jobs (analysis_id);
comment on table public.ai_jobs is 'Fila de análises de IA (D-50). Usuários pedem por request_ai_analysis; o serviço de processamento executa.';

create trigger ai_jobs_inherit_unit
  before insert or update on public.ai_jobs
  for each row execute function private.inherit_application_unit();

create trigger ai_jobs_set_updated_at
  before update on public.ai_jobs
  for each row execute function private.set_updated_at();

revoke all on public.ai_jobs from anon, authenticated;
grant select on public.ai_jobs to authenticated;
grant all on public.ai_jobs to service_role;

alter table public.ai_jobs enable row level security;

create policy ai_jobs_select on public.ai_jobs
  for select to authenticated
  using (
    case analysis_type
      when 'extracao' then private.can_view_resume(resume_id)
      else private.can_access_unit(unit_id)
    end
  );

-- -----------------------------------------------------------------------------
-- Perfil profissional aprovado (D-48)
-- -----------------------------------------------------------------------------
create table public.candidate_profiles (
  candidate_id uuid primary key references public.candidates (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536),
  source_analysis_id uuid references public.ai_analyses (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index candidate_profiles_source_analysis_id_idx on public.candidate_profiles (source_analysis_id);
create index candidate_profiles_reviewed_by_idx on public.candidate_profiles (reviewed_by);
comment on table public.candidate_profiles is 'Perfil profissional revisado e aprovado pelo admin geral a partir da extração da IA (D-48).';

create trigger candidate_profiles_set_updated_at
  before update on public.candidate_profiles
  for each row execute function private.set_updated_at();

-- Dados pessoais: a auditoria grava só os nomes dos campos alterados.
create trigger audit_candidate_profiles after insert or update or delete on public.candidate_profiles
  for each row execute function private.audit_row_change('pessoal');

revoke all on public.candidate_profiles from anon, authenticated;
grant select on public.candidate_profiles to authenticated;
grant all on public.candidate_profiles to service_role;

alter table public.candidate_profiles enable row level security;

create policy candidate_profiles_select on public.candidate_profiles
  for select to authenticated
  using (private.can_view_candidate(candidate_id));

-- -----------------------------------------------------------------------------
-- Pedir uma análise (usuário). Confere o acesso e devolve o pedido ativo,
-- se já houver um para o mesmo alvo.
-- -----------------------------------------------------------------------------
create function public.request_ai_analysis(p_type public.ai_analysis_type, p_target uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  job uuid;
  target_status public.processing_status;
  target_candidate uuid;
  job_status public.job_status;
begin
  if private.current_user_role() is null then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;

  if p_type = 'extracao' then
    select r.processing_status, r.candidate_id into target_status, target_candidate
    from public.resumes r where r.id = p_target;
    if target_candidate is null or not private.can_view_resume(p_target) then
      raise exception 'Currículo não encontrado.' using errcode = '42501';
    end if;
    if target_status in ('recebido', 'sem_documento', 'rejeitado') then
      raise exception 'Este currículo não pode ser analisado.' using errcode = '23514';
    end if;
    select j.id into job from public.ai_jobs j
    where j.resume_id = p_target and j.analysis_type = 'extracao' and j.status in ('pendente', 'processando');
    if job is null then
      insert into public.ai_jobs (analysis_type, resume_id, requested_by)
      values ('extracao', p_target, (select auth.uid()))
      returning id into job;
    end if;
    return job;
  end if;

  select j.status into job_status
  from public.job_applications a join public.jobs j on j.id = a.job_id
  where a.id = p_target and private.can_access_unit(a.unit_id);
  if job_status is null then
    raise exception 'Candidatura não encontrada.' using errcode = '42501';
  end if;
  if job_status = 'encerrada' then
    raise exception 'A vaga está encerrada.' using errcode = '23514';
  end if;
  select j.id into job from public.ai_jobs j
  where j.application_id = p_target and j.analysis_type = 'compatibilidade' and j.status in ('pendente', 'processando');
  if job is null then
    insert into public.ai_jobs (analysis_type, application_id, requested_by)
    values ('compatibilidade', p_target, (select auth.uid()))
    returning id into job;
  end if;
  return job;
end;
$$;

revoke all on function public.request_ai_analysis(public.ai_analysis_type, uuid) from public, anon;
grant execute on function public.request_ai_analysis(public.ai_analysis_type, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Retirar o próximo pedido da fila (só o serviço de processamento).
-- Pedidos presos em "processando" há mais de 10 minutos voltam para a fila;
-- depois de 3 tentativas, viram erro.
-- -----------------------------------------------------------------------------
create function public.claim_ai_job()
returns setof public.ai_jobs
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ai_jobs
  set status = case when attempts >= 3 then 'erro'::public.ai_job_status else 'pendente'::public.ai_job_status end,
      error_message = case when attempts >= 3 then 'O processamento foi interrompido várias vezes.' else error_message end,
      finished_at = case when attempts >= 3 then now() else null end
  where status = 'processando' and started_at < now() - interval '10 minutes';

  return query
  update public.ai_jobs
  set status = 'processando', attempts = attempts + 1, started_at = now(), error_message = null
  where id = (
    select j.id from public.ai_jobs j
    where j.status = 'pendente' and j.run_after <= now()
    order by j.run_after, j.created_at
    for update skip locked
    limit 1
  )
  returning *;
end;
$$;

revoke all on function public.claim_ai_job() from public, anon, authenticated;
grant execute on function public.claim_ai_job() to service_role;

-- -----------------------------------------------------------------------------
-- Aprovar o perfil profissional (só o admin geral, D-48).
-- -----------------------------------------------------------------------------
create function public.approve_candidate_profile(p_candidate uuid, p_analysis uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin_geral() then
    raise exception 'Só o admin geral aprova o perfil.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.candidates c where c.id = p_candidate) then
    raise exception 'Candidato não encontrado.' using errcode = '23503';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Perfil inválido.' using errcode = '22023';
  end if;
  if p_analysis is not null and not exists (
    select 1 from public.ai_analyses a join public.resumes r on r.id = a.resume_id
    where a.id = p_analysis and a.analysis_type = 'extracao' and a.status = 'sucesso' and r.candidate_id = p_candidate
  ) then
    raise exception 'A análise não é deste candidato.' using errcode = '22023';
  end if;

  insert into public.candidate_profiles (candidate_id, data, source_analysis_id, reviewed_by, reviewed_at)
  values (p_candidate, p_data, p_analysis, (select auth.uid()), now())
  on conflict (candidate_id) do update
    set data = excluded.data,
        source_analysis_id = excluded.source_analysis_id,
        reviewed_by = excluded.reviewed_by,
        reviewed_at = excluded.reviewed_at;
end;
$$;

revoke all on function public.approve_candidate_profile(uuid, uuid, jsonb) from public, anon;
grant execute on function public.approve_candidate_profile(uuid, uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Pedidos automáticos
-- -----------------------------------------------------------------------------
-- Currículo vigente armazenado: pede a extração.
create function private.enqueue_resume_extraction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_current and new.candidate_id is not null and new.processing_status = 'armazenado'
     and (tg_op = 'INSERT' or old.is_current is distinct from new.is_current
          or old.processing_status is distinct from new.processing_status) then
    insert into public.ai_jobs (analysis_type, resume_id, requested_by)
    values ('extracao', new.id, (select auth.uid()))
    on conflict do nothing;
  end if;
  return null;
end;
$$;

create trigger resumes_enqueue_extraction
  after insert or update of is_current, processing_status on public.resumes
  for each row execute function private.enqueue_resume_extraction();

-- Candidato adicionado a uma vaga: pede a comparação.
create function private.enqueue_application_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ai_jobs (analysis_type, application_id, requested_by)
  values ('compatibilidade', new.id, (select auth.uid()))
  on conflict do nothing;
  return null;
end;
$$;

create trigger job_applications_enqueue_match
  after insert on public.job_applications
  for each row execute function private.enqueue_application_match();

revoke all on function private.enqueue_resume_extraction() from public;
revoke all on function private.enqueue_application_match() from public;
