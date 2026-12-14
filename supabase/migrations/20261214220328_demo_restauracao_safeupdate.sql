-- Restauração da demonstração (D-65, D-67): a API do Supabase carrega a extensão
-- pg-safeupdate, que recusa DELETE sem WHERE. A limpeza da restauração apaga as
-- tabelas de recrutamento inteiras de propósito (só com o banco marcado como
-- demonstração), então passa a dizer isso com "where true". Resto igual à migration 22.

create or replace function public.demo_restore(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
  tabelas text[] := array[
    'profiles', 'units', 'unit_regions', 'recruitment_stages', 'candidates', 'candidate_units', 'resumes',
    'candidate_notes', 'jobs', 'job_applications', 'application_stage_history', 'interviews',
    'ai_analyses', 'ai_jobs', 'candidate_profiles', 'document_processing', 'inbound_messages'
  ];
begin
  if not private.is_demo() then
    raise exception 'Restauração recusada: este banco não é o da demonstração.' using errcode = '42501';
  end if;

  foreach t in array tabelas loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;

  -- Limpa (ordem das dependências).
  delete from public.ai_jobs where true;
  delete from public.candidate_profiles where true;
  delete from public.ai_analyses where true;
  delete from public.interviews where true;
  delete from public.application_stage_history where true;
  delete from public.candidate_notes where true;
  delete from public.job_applications where true;
  delete from public.jobs where true;
  delete from public.document_processing where true;
  delete from public.resumes where true;
  delete from public.inbound_messages where true;
  delete from public.candidate_units where true;
  delete from public.candidates where true;
  delete from public.recruitment_stages where unit_id is not null;
  delete from public.unit_regions where true;

  -- Configuração e equipe fictícia.
  update public.units u set name = x.name, active = true
    from jsonb_to_recordset(p_data -> 'units') as x(code text, name text)
    where u.code = x.code;

  insert into public.unit_regions (unit_id, region_id)
  select unit_id, region_id from jsonb_to_recordset(p_data -> 'unit_regions') as x(unit_id uuid, region_id uuid);

  insert into public.profiles (id, email, full_name, role, unit_id, active)
  select id, email, full_name, role, unit_id, true
  from jsonb_to_recordset(p_data -> 'profiles')
    as x(id uuid, email text, full_name text, role public.user_role, unit_id uuid)
  on conflict (id) do update
    set email = excluded.email, full_name = excluded.full_name, role = excluded.role,
        unit_id = excluded.unit_id, active = true;

  insert into public.recruitment_stages (id, unit_id, name, position, outcome, active)
  select id, unit_id, name, position, 'em_andamento', true
  from jsonb_to_recordset(p_data -> 'unit_stages') as x(id uuid, unit_id uuid, name text, position int);

  -- Candidatos e currículos.
  insert into public.candidates (id, full_name, email, phone, region_declared, region_id, region_status,
    desired_position, registered_channel, registered_by, registered_unit_id, duplicate_suspect, created_at, updated_at)
  select id, full_name, email, phone, region_declared, region_id, region_status,
    desired_position, registered_channel, registered_by, registered_unit_id, duplicate_suspect, created_at, created_at
  from jsonb_to_recordset(p_data -> 'candidates') as x(id uuid, full_name text, email text, phone text,
    region_declared text, region_id uuid, region_status public.region_status, desired_position text,
    registered_channel public.document_channel, registered_by uuid, registered_unit_id uuid,
    duplicate_suspect boolean, created_at timestamptz);

  insert into public.candidate_units (candidate_id, unit_id, source, status, made_available_at, made_available_by)
  select candidate_id, unit_id, source, 'ativo', made_available_at, made_available_by
  from jsonb_to_recordset(p_data -> 'candidate_units') as x(candidate_id uuid, unit_id uuid,
    source public.availability_source, made_available_at timestamptz, made_available_by uuid);

  insert into public.resumes (id, candidate_id, channel, source_reference, uploaded_by, original_filename, mime_type,
    file_size_bytes, file_sha256, storage_provider, storage_key, stored_at, received_at, processing_status, is_current,
    created_at, updated_at)
  select id, candidate_id, channel, 'dados fictícios da demonstração', uploaded_by, original_filename, 'application/pdf',
    file_size_bytes, file_sha256, 'supabase_storage', storage_key, received_at, received_at, 'analisado', true,
    received_at, received_at
  from jsonb_to_recordset(p_data -> 'resumes') as x(id uuid, candidate_id uuid, channel public.document_channel,
    uploaded_by uuid, original_filename text, file_size_bytes int, file_sha256 text, storage_key text,
    received_at timestamptz);

  -- Vagas e processos.
  insert into public.jobs (id, unit_id, created_by, status, position_id, title, description, required_requirements,
    desired_requirements, competencies, education_level, experience, opened_at, closed_at, close_reason, created_at, updated_at)
  select id, unit_id, created_by, status, position_id, title, description,
    array(select jsonb_array_elements_text(required_requirements)),
    array(select jsonb_array_elements_text(desired_requirements)),
    array(select jsonb_array_elements_text(competencies)),
    education_level, experience, opened_at, closed_at, close_reason, created_at, coalesce(closed_at, created_at)
  from jsonb_to_recordset(p_data -> 'jobs') as x(id uuid, unit_id uuid, created_by uuid, status public.job_status,
    position_id uuid, title text, description text, required_requirements jsonb, desired_requirements jsonb,
    competencies jsonb, education_level public.education_level, experience text, opened_at timestamptz,
    closed_at timestamptz, close_reason public.job_close_reason, created_at timestamptz);

  insert into public.job_applications (id, job_id, candidate_id, unit_id, stage_id, created_by, created_at, updated_at)
  select id, job_id, candidate_id, unit_id, stage_id, created_by, created_at, created_at
  from jsonb_to_recordset(p_data -> 'applications') as x(id uuid, job_id uuid, candidate_id uuid, unit_id uuid,
    stage_id uuid, created_by uuid, created_at timestamptz);

  insert into public.application_stage_history (application_id, unit_id, from_stage_id, to_stage_id, changed_by, changed_at, reason)
  select application_id, unit_id, from_stage_id, to_stage_id, changed_by, changed_at, reason
  from jsonb_to_recordset(p_data -> 'history') as x(application_id uuid, unit_id uuid, from_stage_id uuid,
    to_stage_id uuid, changed_by uuid, changed_at timestamptz, reason text);

  insert into public.interviews (application_id, unit_id, status, scheduled_at, conducted_at, interviewer_id, summary,
    created_by, created_at, updated_at)
  select application_id, unit_id, status, scheduled_at, conducted_at, interviewer_id, summary, created_by, created_at, created_at
  from jsonb_to_recordset(p_data -> 'interviews') as x(application_id uuid, unit_id uuid, status public.interview_status,
    scheduled_at timestamptz, conducted_at timestamptz, interviewer_id uuid, summary text, created_by uuid,
    created_at timestamptz);

  insert into public.candidate_notes (candidate_id, unit_id, application_id, kind, body, rating, author_id, created_at, updated_at)
  select candidate_id, unit_id, application_id, kind, body, rating, author_id, created_at, created_at
  from jsonb_to_recordset(p_data -> 'notes') as x(candidate_id uuid, unit_id uuid, application_id uuid,
    kind public.note_kind, body text, rating int, author_id uuid, created_at timestamptz);

  -- Análises já prontas (D-60) e a fila da IA marcada como concluída.
  insert into public.ai_analyses (id, analysis_type, resume_id, application_id, unit_id, status, model, prompt_version,
    criteria_version, weights, score, result, created_at)
  select id, analysis_type, resume_id, application_id, unit_id, 'sucesso', model, prompt_version,
    criteria_version, weights, score, result, created_at
  from jsonb_to_recordset(p_data -> 'analyses') as x(id uuid, analysis_type public.ai_analysis_type, resume_id uuid,
    application_id uuid, unit_id uuid, model text, prompt_version text, criteria_version text, weights jsonb,
    score numeric, result jsonb, created_at timestamptz);

  insert into public.ai_jobs (analysis_type, resume_id, application_id, unit_id, status, analysis_id, attempts,
    created_at, started_at, finished_at, run_after, updated_at)
  select a.analysis_type, a.resume_id, a.application_id, a.unit_id, 'concluido', a.id, 1,
    a.created_at, a.created_at, a.created_at, a.created_at, a.created_at
  from public.ai_analyses a;

  foreach t in array tabelas loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;

  return jsonb_build_object(
    'candidatos', (select count(*) from public.candidates),
    'vagas', (select count(*) from public.jobs),
    'candidaturas', (select count(*) from public.job_applications),
    'analises', (select count(*) from public.ai_analyses)
  );
end;
$$;
