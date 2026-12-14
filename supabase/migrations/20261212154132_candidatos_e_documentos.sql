-- =============================================================================
-- SuperRH Intelligence — Migration 2: candidatos e documentos
-- Banco de talentos centralizado, disponibilização por unidade, currículos
-- (independentes do provedor de armazenamento) e controle de processamento.
-- Referências: PROJECT_CONTEXT.md §4, §5, §7; decisões D-03, D-05, D-06, D-07, D-08.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.region_status as enum (
  'identificada',      -- região encontrada e normalizada com segurança
  'ambigua',           -- precisa de revisão manual
  'nao_identificada',  -- ausente no currículo
  'revisada'           -- confirmada ou corrigida por uma pessoa
);

create type public.availability_source as enum ('regiao', 'manual');
create type public.availability_status as enum ('ativo', 'revogado');

create type public.document_channel as enum ('whatsapp', 'email', 'upload');

create type public.storage_provider as enum ('google_drive', 'supabase_storage');

create type public.processing_status as enum (
  'recebido',       -- chegou, ainda não armazenado
  'armazenado',     -- original guardado e confirmado
  'processando',    -- leitura/extração em curso
  'processado',     -- texto e dados extraídos
  'analisado',      -- análise de IA concluída
  'erro',           -- falhou; ver document_processing
  'sem_documento',  -- mensagem sem anexo: revisão manual (D-07)
  'rejeitado'       -- formato não aceito (D-07)
);

-- -----------------------------------------------------------------------------
-- Candidatos (cadastro central). Somente leitura para RH (D-06); edição pendente (P-02).
-- -----------------------------------------------------------------------------
create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  full_name text check (full_name is null or length(trim(full_name)) between 1 and 200),
  email text check (email is null or length(email) <= 320),
  -- Critério de duplicidade (D-08): e-mail normalizado.
  email_normalized text generated always as (nullif(lower(trim(email)), '')) stored,
  phone text check (phone is null or length(phone) <= 40),
  region_declared text check (region_declared is null or length(region_declared) <= 200),
  region_id uuid references public.regions (id) on delete set null,
  region_status public.region_status not null default 'nao_identificada',
  -- Dados profissionais extraídos (JSON validado por schema na Fase 7),
  -- com nível de confiança por campo: encontrado / inferido / não identificado.
  profile_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidates_region_consistency check (
    region_status not in ('identificada', 'revisada') or region_id is not null
  )
);
create unique index candidates_email_normalized_unique
  on public.candidates (email_normalized)
  where email_normalized is not null;
create index candidates_region_id_idx on public.candidates (region_id);
create index candidates_region_review_idx on public.candidates (region_status)
  where region_status = 'ambigua';
comment on table public.candidates is 'Banco de talentos central. Dados internos de recrutamento ficam em tabelas por unidade.';
comment on column public.candidates.email_normalized is 'Chave de duplicidade (D-08). Candidatos sem e-mail: tratamento pendente (P-04).';

create trigger candidates_set_updated_at
  before update on public.candidates
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Disponibilização candidato → unidade (D-05). Regra de criação pendente (P-06).
-- Disponibilizar não é candidatar: candidaturas ficam em job_applications.
-- -----------------------------------------------------------------------------
create table public.candidate_units (
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete cascade,
  source public.availability_source not null,
  status public.availability_status not null default 'ativo',
  made_available_at timestamptz not null default now(),
  made_available_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  primary key (candidate_id, unit_id),
  constraint candidate_units_revocation_check check (
    (status = 'ativo' and revoked_at is null)
    or (status = 'revogado' and revoked_at is not null)
  )
);
create index candidate_units_unit_active_idx on public.candidate_units (unit_id, candidate_id)
  where status = 'ativo';

-- -----------------------------------------------------------------------------
-- Currículos recebidos. O banco guarda provedor + chave, nunca URL (D-03).
-- -----------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  -- Nulo até a identificação do candidato pelo processamento.
  candidate_id uuid references public.candidates (id) on delete cascade,
  channel public.document_channel not null,
  -- Identificação da origem (remetente do WhatsApp/e-mail ou usuário do upload).
  source_reference text check (source_reference is null or length(source_reference) <= 320),
  uploaded_by uuid references public.profiles (id) on delete set null,
  received_at timestamptz not null default now(),
  original_filename text check (original_filename is null or length(original_filename) <= 255),
  mime_type text check (
    mime_type is null or mime_type in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png'
    )
  ),
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes > 0),
  -- Hash do arquivo: detecta reenvio do mesmo documento.
  file_sha256 text check (file_sha256 is null or file_sha256 ~ '^[0-9a-f]{64}$'),
  storage_provider public.storage_provider,
  storage_key text check (storage_key is null or length(storage_key) <= 1024),
  stored_at timestamptz,
  processing_status public.processing_status not null default 'recebido',
  -- Currículo vigente do candidato (D-08: o novo substitui o antigo).
  is_current boolean not null default false,
  superseded_by uuid references public.resumes (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Só é considerado armazenado com provedor, chave e data confirmados.
  constraint resumes_storage_check check (
    (storage_provider is null and storage_key is null and stored_at is null)
    or (storage_provider is not null and storage_key is not null and stored_at is not null)
  ),
  constraint resumes_stored_before_processing check (
    processing_status in ('recebido', 'erro', 'sem_documento', 'rejeitado')
    or stored_at is not null
  ),
  constraint resumes_current_needs_candidate check (not is_current or candidate_id is not null),
  constraint resumes_upload_has_user check (channel <> 'upload' or uploaded_by is not null)
);
create unique index resumes_one_current_per_candidate
  on public.resumes (candidate_id) where is_current;
create index resumes_candidate_id_idx on public.resumes (candidate_id);
create index resumes_status_idx on public.resumes (processing_status)
  where processing_status in ('recebido', 'armazenado', 'processando', 'erro', 'sem_documento');
create index resumes_file_sha256_idx on public.resumes (file_sha256);
create index resumes_superseded_by_idx on public.resumes (superseded_by);
create index resumes_uploaded_by_idx on public.resumes (uploaded_by);
comment on table public.resumes is 'Documentos recebidos. Histórico de currículos substituídos: política pendente (P-04, P-05).';

create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Tentativas de processamento (logs, erros, reprocessamento)
-- -----------------------------------------------------------------------------
create table public.document_processing (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  attempt integer not null check (attempt >= 1),
  status public.processing_status not null,
  step text not null check (length(step) between 1 and 60),
  error_message text check (error_message is null or length(error_message) <= 4000),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique (resume_id, attempt, step)
);
create index document_processing_resume_id_idx on public.document_processing (resume_id);
create index document_processing_errors_idx on public.document_processing (created_at)
  where status = 'erro';

-- -----------------------------------------------------------------------------
-- Autorização: candidato visível ao usuário?
-- Admin geral: todos. Demais: disponibilização ativa para a própria unidade.
-- -----------------------------------------------------------------------------
create function private.can_view_candidate(target_candidate uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin_geral()
      or exists (
        select 1
        from public.candidate_units cu
        where cu.candidate_id = target_candidate
          and cu.unit_id = private.current_unit_id()
          and cu.status = 'ativo'
      );
$$;

create function private.can_view_resume(target_resume uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin_geral()
      or exists (
        select 1
        from public.resumes r
        where r.id = target_resume
          and r.candidate_id is not null
          and private.can_view_candidate(r.candidate_id)
      );
$$;

revoke all on function private.can_view_candidate(uuid) from public;
revoke all on function private.can_view_resume(uuid) from public;
grant execute on function private.can_view_candidate(uuid) to authenticated, service_role;
grant execute on function private.can_view_resume(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Privilégios: escrita em candidatos e documentos só pelo serviço de
-- processamento (service_role). RH apenas lê o que foi disponibilizado.
-- -----------------------------------------------------------------------------
revoke all on public.candidates, public.candidate_units, public.resumes, public.document_processing
  from anon, authenticated;

grant select on public.candidates to authenticated;
grant select, insert, update (status, revoked_at, revoked_by) on public.candidate_units to authenticated;
grant select on public.resumes to authenticated;
grant select on public.document_processing to authenticated;

grant all on public.candidates, public.candidate_units, public.resumes, public.document_processing
  to service_role;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.candidates enable row level security;
alter table public.candidate_units enable row level security;
alter table public.resumes enable row level security;
alter table public.document_processing enable row level security;

create policy candidates_select on public.candidates
  for select to authenticated
  using (private.can_view_candidate(id));
-- Sem INSERT/UPDATE/DELETE para usuários: somente leitura (D-06, P-02).

create policy candidate_units_select on public.candidate_units
  for select to authenticated
  using (private.can_access_unit(unit_id));

-- Disponibilização manual e revogação: somente admin geral até P-06.
create policy candidate_units_insert on public.candidate_units
  for insert to authenticated
  with check (
    private.is_admin_geral()
    and source = 'manual'
    and made_available_by = (select auth.uid())
  );

create policy candidate_units_update on public.candidate_units
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

create policy resumes_select on public.resumes
  for select to authenticated
  using (
    private.is_admin_geral()
    or (candidate_id is not null and private.can_view_candidate(candidate_id))
  );

-- Controle de processamento: somente admin geral (acompanhamento das integrações).
create policy document_processing_select on public.document_processing
  for select to authenticated
  using (private.is_admin_geral());
