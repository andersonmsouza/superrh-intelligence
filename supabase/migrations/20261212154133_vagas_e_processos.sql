-- =============================================================================
-- SuperRH Intelligence — Migration 3: vagas e processos seletivos
-- Vagas por unidade, etapas (padrão global + complementos por unidade),
-- candidaturas, histórico de movimentação, entrevistas, observações e anotações.
-- Tudo isolado por unidade. Referências: PROJECT_CONTEXT.md §3, §4; D-22, D-23.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.job_status as enum ('rascunho', 'aberta', 'pausada', 'encerrada');

create type public.stage_outcome as enum ('em_andamento', 'aprovado', 'reprovado', 'desistente');

create type public.note_kind as enum (
  'observacao',        -- visível à equipe da unidade (D-22)
  'avaliacao',         -- visível à equipe da unidade, com nota opcional
  'anotacao_privada'   -- visível só ao autor e ao admin geral (D-22)
);

-- -----------------------------------------------------------------------------
-- Vagas: cada uma pertence a uma unidade responsável
-- -----------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete restrict,
  title text not null check (length(trim(title)) between 1 and 160),
  description text check (description is null or length(description) <= 10000),
  required_requirements text[] not null default '{}',
  desired_requirements text[] not null default '{}',
  competencies text[] not null default '{}',
  education text check (education is null or length(education) <= 500),
  experience text check (experience is null or length(experience) <= 500),
  status public.job_status not null default 'rascunho',
  created_by uuid references public.profiles (id) on delete set null,
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_closed_check check (status <> 'encerrada' or closed_at is not null)
);
create index jobs_unit_status_idx on public.jobs (unit_id, status);
create index jobs_created_by_idx on public.jobs (created_by);

create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Etapas do processo: unit_id nulo = padrão global (D-23)
-- -----------------------------------------------------------------------------
create table public.recruitment_stages (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid references public.units (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  position integer not null check (position >= 0),
  outcome public.stage_outcome not null default 'em_andamento',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recruitment_stages_name_unique unique nulls not distinct (unit_id, name)
);
create index recruitment_stages_unit_id_idx on public.recruitment_stages (unit_id);

create trigger recruitment_stages_set_updated_at
  before update on public.recruitment_stages
  for each row execute function private.set_updated_at();

-- Etapas globais iniciais (o admin geral pode editar e complementar).
insert into public.recruitment_stages (unit_id, name, position, outcome) values
  (null, 'Triagem', 10, 'em_andamento'),
  (null, 'Entrevista', 20, 'em_andamento'),
  (null, 'Aprovado', 90, 'aprovado'),
  (null, 'Reprovado', 91, 'reprovado'),
  (null, 'Desistente', 92, 'desistente');

-- -----------------------------------------------------------------------------
-- Candidaturas: participação de um candidato em uma vaga de uma unidade.
-- unit_id é copiado da vaga (para isolamento) e validado por trigger.
-- -----------------------------------------------------------------------------
create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete restrict,
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete restrict,
  stage_id uuid references public.recruitment_stages (id) on delete restrict,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, candidate_id)
);
create index job_applications_unit_id_idx on public.job_applications (unit_id);
create index job_applications_candidate_id_idx on public.job_applications (candidate_id);
create index job_applications_stage_id_idx on public.job_applications (stage_id);
create index job_applications_created_by_idx on public.job_applications (created_by);

create trigger job_applications_set_updated_at
  before update on public.job_applications
  for each row execute function private.set_updated_at();

-- Garante: unidade = unidade da vaga; candidato disponível para a unidade;
-- etapa global ou da mesma unidade. Não há transferência entre unidades.
create function private.validate_job_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  job_unit uuid;
  stage_unit uuid;
  stage_found boolean;
begin
  select j.unit_id into job_unit from public.jobs j where j.id = new.job_id;
  if job_unit is null then
    raise exception 'Vaga inexistente.' using errcode = '23503';
  end if;

  if tg_op = 'UPDATE' and (new.job_id <> old.job_id or new.candidate_id <> old.candidate_id) then
    raise exception 'A vaga e o candidato de uma candidatura não podem ser alterados.'
      using errcode = '42501';
  end if;

  new.unit_id := job_unit;

  if not exists (
    select 1 from public.candidate_units cu
    where cu.candidate_id = new.candidate_id
      and cu.unit_id = job_unit
      and cu.status = 'ativo'
  ) then
    raise exception 'O candidato não está disponível para a unidade desta vaga.'
      using errcode = '42501';
  end if;

  if new.stage_id is not null then
    select true, s.unit_id into stage_found, stage_unit
    from public.recruitment_stages s
    where s.id = new.stage_id and s.active;
    if not coalesce(stage_found, false) or (stage_unit is not null and stage_unit <> job_unit) then
      raise exception 'Etapa inválida para esta unidade.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger job_applications_validate
  before insert or update on public.job_applications
  for each row execute function private.validate_job_application();

-- -----------------------------------------------------------------------------
-- Histórico de movimentação (gravado automaticamente; isolado por unidade)
-- -----------------------------------------------------------------------------
create table public.application_stage_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete restrict,
  from_stage_id uuid references public.recruitment_stages (id) on delete set null,
  to_stage_id uuid references public.recruitment_stages (id) on delete set null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index application_stage_history_application_idx on public.application_stage_history (application_id);
create index application_stage_history_unit_idx on public.application_stage_history (unit_id);

create function private.record_stage_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Registra a etapa inicial (se houver) e cada mudança posterior.
  if (tg_op = 'INSERT' and new.stage_id is not null)
     or (tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id) then
    insert into public.application_stage_history
      (application_id, unit_id, from_stage_id, to_stage_id, changed_by)
    values
      (new.id, new.unit_id,
       case when tg_op = 'UPDATE' then old.stage_id end,
       new.stage_id, (select auth.uid()));
  end if;
  return null;
end;
$$;

create trigger job_applications_record_stage
  after insert or update of stage_id on public.job_applications
  for each row execute function private.record_stage_change();

-- -----------------------------------------------------------------------------
-- Entrevistas (por candidatura e unidade)
-- -----------------------------------------------------------------------------
create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete restrict,
  scheduled_at timestamptz,
  conducted_at timestamptz,
  interviewer_id uuid references public.profiles (id) on delete set null,
  summary text check (summary is null or length(summary) <= 10000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index interviews_application_id_idx on public.interviews (application_id);
create index interviews_unit_id_idx on public.interviews (unit_id);
create index interviews_interviewer_id_idx on public.interviews (interviewer_id);
create index interviews_created_by_idx on public.interviews (created_by);

create trigger interviews_set_updated_at
  before update on public.interviews
  for each row execute function private.set_updated_at();

-- unit_id da entrevista = unit_id da candidatura.
create function private.inherit_application_unit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_unit uuid;
begin
  if new.application_id is null then
    return new;
  end if;
  select a.unit_id into app_unit from public.job_applications a where a.id = new.application_id;
  if app_unit is null then
    raise exception 'Candidatura inexistente.' using errcode = '23503';
  end if;
  new.unit_id := app_unit;
  return new;
end;
$$;

create trigger interviews_inherit_unit
  before insert or update on public.interviews
  for each row execute function private.inherit_application_unit();

-- -----------------------------------------------------------------------------
-- Observações, avaliações e anotações privadas (D-22)
-- -----------------------------------------------------------------------------
create table public.candidate_notes (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete restrict,
  application_id uuid references public.job_applications (id) on delete cascade,
  kind public.note_kind not null,
  body text not null check (length(trim(body)) between 1 and 10000),
  rating smallint check (rating is null or rating between 1 and 5),
  author_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_notes_rating_kind check (rating is null or kind = 'avaliacao')
);
create index candidate_notes_candidate_unit_idx on public.candidate_notes (candidate_id, unit_id);
create index candidate_notes_unit_id_idx on public.candidate_notes (unit_id);
create index candidate_notes_application_id_idx on public.candidate_notes (application_id);
create index candidate_notes_author_id_idx on public.candidate_notes (author_id);

create trigger candidate_notes_set_updated_at
  before update on public.candidate_notes
  for each row execute function private.set_updated_at();

-- Nota precisa de candidato disponível para a unidade; se ligada a uma
-- candidatura, herda a unidade dela e o candidato deve coincidir.
create function private.validate_candidate_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_unit uuid;
  app_candidate uuid;
begin
  if new.application_id is not null then
    select a.unit_id, a.candidate_id into app_unit, app_candidate
    from public.job_applications a where a.id = new.application_id;
    if app_unit is null then
      raise exception 'Candidatura inexistente.' using errcode = '23503';
    end if;
    if app_candidate <> new.candidate_id then
      raise exception 'A candidatura não pertence a este candidato.' using errcode = '23514';
    end if;
    new.unit_id := app_unit;
  end if;

  if not exists (
    select 1 from public.candidate_units cu
    where cu.candidate_id = new.candidate_id
      and cu.unit_id = new.unit_id
      and cu.status = 'ativo'
  ) then
    raise exception 'O candidato não está disponível para esta unidade.' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and (new.author_id <> old.author_id or new.kind <> old.kind) then
    raise exception 'O autor e o tipo da anotação não podem ser alterados.' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger candidate_notes_validate
  before insert or update on public.candidate_notes
  for each row execute function private.validate_candidate_note();

revoke all on function private.validate_job_application() from public;
revoke all on function private.record_stage_change() from public;
revoke all on function private.inherit_application_unit() from public;
revoke all on function private.validate_candidate_note() from public;

-- -----------------------------------------------------------------------------
-- Privilégios
-- -----------------------------------------------------------------------------
revoke all on public.jobs, public.recruitment_stages, public.job_applications,
  public.application_stage_history, public.interviews, public.candidate_notes
  from anon, authenticated;

grant select, insert, update on public.jobs to authenticated;
grant select, insert, update on public.recruitment_stages to authenticated;
grant select, insert, update (stage_id) on public.job_applications to authenticated;
grant select on public.application_stage_history to authenticated;
grant select, insert, update (scheduled_at, conducted_at, interviewer_id, summary) on public.interviews to authenticated;
grant select, insert, update (body, rating) on public.candidate_notes to authenticated;

grant all on public.jobs, public.recruitment_stages, public.job_applications,
  public.application_stage_history, public.interviews, public.candidate_notes
  to service_role;

-- -----------------------------------------------------------------------------
-- Row Level Security: cada unidade só vê e altera o que é dela; admin geral vê tudo.
-- -----------------------------------------------------------------------------
alter table public.jobs enable row level security;
alter table public.recruitment_stages enable row level security;
alter table public.job_applications enable row level security;
alter table public.application_stage_history enable row level security;
alter table public.interviews enable row level security;
alter table public.candidate_notes enable row level security;

-- Vagas
create policy jobs_select on public.jobs
  for select to authenticated
  using (private.can_access_unit(unit_id));

create policy jobs_insert on public.jobs
  for insert to authenticated
  with check (private.can_access_unit(unit_id) and created_by = (select auth.uid()));

create policy jobs_update on public.jobs
  for update to authenticated
  using (private.can_access_unit(unit_id))
  with check (private.can_access_unit(unit_id));

-- Etapas: globais visíveis a todos os usuários ativos; as da unidade, à unidade.
create policy recruitment_stages_select on public.recruitment_stages
  for select to authenticated
  using (
    (unit_id is null and private.current_user_role() is not null)
    or private.can_access_unit(unit_id)
  );

-- Globais: só admin geral. Da unidade: admin geral ou admin da própria unidade.
create policy recruitment_stages_insert on public.recruitment_stages
  for insert to authenticated
  with check (
    private.is_admin_geral()
    or (unit_id is not null and private.is_admin_unidade() and unit_id = private.current_unit_id())
  );

create policy recruitment_stages_update on public.recruitment_stages
  for update to authenticated
  using (
    private.is_admin_geral()
    or (unit_id is not null and private.is_admin_unidade() and unit_id = private.current_unit_id())
  )
  with check (
    private.is_admin_geral()
    or (unit_id is not null and private.is_admin_unidade() and unit_id = private.current_unit_id())
  );

-- Candidaturas
create policy job_applications_select on public.job_applications
  for select to authenticated
  using (private.can_access_unit(unit_id));

create policy job_applications_insert on public.job_applications
  for insert to authenticated
  with check (private.can_access_unit(unit_id) and created_by = (select auth.uid()));

create policy job_applications_update on public.job_applications
  for update to authenticated
  using (private.can_access_unit(unit_id))
  with check (private.can_access_unit(unit_id));

-- Histórico: somente leitura
create policy application_stage_history_select on public.application_stage_history
  for select to authenticated
  using (private.can_access_unit(unit_id));

-- Entrevistas
create policy interviews_select on public.interviews
  for select to authenticated
  using (private.can_access_unit(unit_id));

create policy interviews_insert on public.interviews
  for insert to authenticated
  with check (private.can_access_unit(unit_id) and created_by = (select auth.uid()));

create policy interviews_update on public.interviews
  for update to authenticated
  using (private.can_access_unit(unit_id))
  with check (private.can_access_unit(unit_id));

-- Observações e avaliações: unidade inteira. Anotações privadas: autor e admin geral.
create policy candidate_notes_select on public.candidate_notes
  for select to authenticated
  using (
    private.is_admin_geral()
    or (
      private.can_access_unit(unit_id)
      and (kind <> 'anotacao_privada' or author_id = (select auth.uid()))
    )
  );

create policy candidate_notes_insert on public.candidate_notes
  for insert to authenticated
  with check (private.can_access_unit(unit_id) and author_id = (select auth.uid()));

-- Só o autor edita o próprio texto.
create policy candidate_notes_update on public.candidate_notes
  for update to authenticated
  using (author_id = (select auth.uid()) and private.can_access_unit(unit_id))
  with check (author_id = (select auth.uid()) and private.can_access_unit(unit_id));
