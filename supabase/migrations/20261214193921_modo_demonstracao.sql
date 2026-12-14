-- =============================================================================
-- Modo demonstração (Fase 10, Parte B; D-59, D-60, D-65, D-67)
--
-- Fica DESLIGADO em todo banco. Só é ligado à mão, no projeto da demonstração
-- (superrh-demo), com:
--   insert into private.settings (key, value) values ('modo_demonstracao', 'sim');
-- Em desenvolvimento e produção, nada abaixo muda o comportamento: os gatilhos
-- conferem a marcação e saem, e a restauração se recusa a rodar.
--
-- Com o modo ligado, para quem usa o painel (papel authenticated):
--   - bloqueados: cadastro e edição de candidatos, envio de currículos, gestão
--     de usuários e configuração geral (unidades, regiões, cargos, etapas padrão);
--   - IA: pedidos de análise são registrados como "erro", com aviso de que o
--     processamento está desligado na demonstração (D-60);
--   - todo o resto do recrutamento funciona e é desfeito na restauração diária.
-- =============================================================================

create table private.settings (
  key text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;

create function private.is_demo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.settings where key = 'modo_demonstracao' and value = 'sim');
$$;
revoke all on function private.is_demo() from public;
grant execute on function private.is_demo() to authenticated, service_role;

-- O site confere com a chave secreta se o banco é mesmo o da demonstração (D-67).
create function public.demo_mode()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_demo();
$$;
revoke all on function public.demo_mode() from public, anon, authenticated;
grant execute on function public.demo_mode() to service_role;

-- -----------------------------------------------------------------------------
-- Bloqueios (só pessoas no painel; o serviço e a restauração passam)
-- -----------------------------------------------------------------------------
create function private.block_in_demo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_demo() and coalesce((select auth.role()), '') in ('authenticated', 'anon') then
    raise exception 'Na demonstração, %', tg_argv[0] using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function private.block_in_demo() from public;

create trigger a0_demo_block before insert or update on public.candidates
  for each row execute function private.block_in_demo('o cadastro e a edição de candidatos ficam desativados (só dados fictícios).');
create trigger a0_demo_block before insert on public.resumes
  for each row execute function private.block_in_demo('o envio de currículos fica desativado (só dados fictícios).');
create trigger a0_demo_block before insert or update or delete on public.profiles
  for each row execute function private.block_in_demo('a gestão de usuários fica desativada.');
create trigger a0_demo_block before insert or update or delete on public.units
  for each row execute function private.block_in_demo('a configuração das unidades fica fixa.');
create trigger a0_demo_block before insert or update or delete on public.regions
  for each row execute function private.block_in_demo('a configuração das regiões fica fixa.');
create trigger a0_demo_block before insert or update or delete on public.unit_regions
  for each row execute function private.block_in_demo('a configuração das regiões fica fixa.');
create trigger a0_demo_block before insert or update or delete on public.job_positions
  for each row execute function private.block_in_demo('a lista de cargos fica fixa.');

-- Etapas padrão ficam fixas; etapas extras das unidades continuam liberadas.
create function private.block_global_stage_in_demo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_demo() and coalesce((select auth.role()), '') in ('authenticated', 'anon')
     and ((tg_op = 'INSERT' and new.unit_id is null) or (tg_op = 'UPDATE' and old.unit_id is null)) then
    raise exception 'Na demonstração, as etapas padrão ficam fixas. Crie uma etapa extra da unidade.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.block_global_stage_in_demo() from public;
create trigger a0_demo_block before insert or update on public.recruitment_stages
  for each row execute function private.block_global_stage_in_demo();

-- IA desligada na demonstração (D-60): o pedido entra já como "erro", com aviso.
create function private.demo_ai_off()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_demo() and coalesce((select auth.role()), '') in ('authenticated', 'anon') then
    new.status := 'erro';
    new.error_message := 'A análise por IA está desligada nesta demonstração. Os resultados exibidos foram gerados antes, com dados fictícios.';
    new.finished_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.demo_ai_off() from public;
create trigger a0_demo_ai_off before insert on public.ai_jobs
  for each row execute function private.demo_ai_off();

-- Arquivos: nenhum envio pelo painel no bucket de currículos.
create policy curriculos_demo_insert on storage.objects
  as restrictive
  for insert to authenticated
  with check (bucket_id <> 'curriculos' or not private.is_demo());

-- -----------------------------------------------------------------------------
-- Restauração diária (só com a chave de serviço e só no banco da demonstração)
-- Apaga os dados de recrutamento e grava de novo o conjunto fictício recebido
-- em p_data, de uma vez. Os gatilhos ficam desligados durante a carga: o
-- conjunto já vem completo e coerente (histórico, fila da IA, análises).
-- -----------------------------------------------------------------------------
create function public.demo_restore(p_data jsonb)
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
  delete from public.ai_jobs;
  delete from public.candidate_profiles;
  delete from public.ai_analyses;
  delete from public.interviews;
  delete from public.application_stage_history;
  delete from public.candidate_notes;
  delete from public.job_applications;
  delete from public.jobs;
  delete from public.document_processing;
  delete from public.resumes;
  delete from public.inbound_messages;
  delete from public.candidate_units;
  delete from public.candidates;
  delete from public.recruitment_stages where unit_id is not null;
  delete from public.unit_regions;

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
revoke all on function public.demo_restore(jsonb) from public, anon, authenticated;
grant execute on function public.demo_restore(jsonb) to service_role;
