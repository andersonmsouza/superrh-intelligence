-- =============================================================================
-- SuperRH Intelligence — Migration 16: recrutamento e indicadores (Fase 9)
-- Movimentação no funil com motivo (D-55), etapas configuráveis (D-56),
-- entrevistas com situação e avaliações com nota (D-58) e indicadores sob RLS (D-57).
-- Tudo continua isolado por unidade pelas políticas da migration 3.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Motivo da movimentação (D-55)
-- -----------------------------------------------------------------------------
alter table public.application_stage_history
  add column reason text check (reason is null or length(trim(reason)) between 1 and 500);

-- O motivo chega por move_application numa configuração local da transação.
create or replace function private.record_stage_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and new.stage_id is not null)
     or (tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id) then
    insert into public.application_stage_history
      (application_id, unit_id, from_stage_id, to_stage_id, changed_by, reason)
    values
      (new.id, new.unit_id,
       case when tg_op = 'UPDATE' then old.stage_id end,
       new.stage_id, (select auth.uid()),
       case when tg_op = 'UPDATE' then nullif(trim(coalesce(current_setting('superrh.motivo_etapa', true), '')), '') end);
  end if;
  return null;
end;
$$;

-- Regras da movimentação, valem para qualquer caminho de atualização.
create function private.guard_stage_move()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_status public.job_status;
  v_outcome public.stage_outcome;
begin
  if new.stage_id is not distinct from old.stage_id then
    return new;
  end if;
  if new.stage_id is null then
    raise exception 'Escolha a etapa.' using errcode = '23514';
  end if;

  select j.status into v_job_status from public.jobs j where j.id = new.job_id;
  if v_job_status = 'encerrada' then
    raise exception 'A vaga está encerrada: as etapas não mudam mais.' using errcode = '42501';
  end if;

  select s.outcome into v_outcome from public.recruitment_stages s where s.id = new.stage_id;
  if v_outcome in ('reprovado', 'desistente')
     and nullif(trim(coalesce(current_setting('superrh.motivo_etapa', true), '')), '') is null then
    raise exception 'Informe o motivo para reprovar ou registrar a desistência.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_stage_move() from public;

create trigger job_applications_guard_move
  before update of stage_id on public.job_applications
  for each row execute function private.guard_stage_move();

-- Mover uma candidatura (security invoker: o RLS decide quem pode).
create function public.move_application(p_application uuid, p_stage uuid, p_reason text default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if v_reason is not null and length(v_reason) > 500 then
    raise exception 'O motivo pode ter até 500 caracteres.' using errcode = '22001';
  end if;
  perform set_config('superrh.motivo_etapa', coalesce(v_reason, ''), true);
  update public.job_applications set stage_id = p_stage where id = p_application;
  if not found then
    raise exception 'Candidatura não encontrada.' using errcode = 'P0002';
  end if;
  perform set_config('superrh.motivo_etapa', '', true);
end;
$$;
revoke all on function public.move_application(uuid, uuid, text) from public, anon;
grant execute on function public.move_application(uuid, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Etapas configuráveis (D-56)
-- -----------------------------------------------------------------------------
create function private.guard_recruitment_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.name := trim(new.name);

  if tg_op = 'INSERT' then
    if new.unit_id is not null and new.outcome <> 'em_andamento' then
      raise exception 'Etapas da unidade são sempre "em andamento".' using errcode = '23514';
    end if;
  else
    if new.outcome <> old.outcome then
      raise exception 'O resultado de uma etapa não muda depois de criada.' using errcode = '23514';
    end if;
    if new.unit_id is distinct from old.unit_id then
      raise exception 'A etapa não muda de unidade.' using errcode = '42501';
    end if;
    if old.active and not new.active and old.unit_id is null and not exists (
      select 1 from public.recruitment_stages s
      where s.unit_id is null and s.active and s.outcome = old.outcome and s.id <> old.id
    ) then
      raise exception 'Precisa sobrar ao menos uma etapa ativa de cada resultado.' using errcode = '23514';
    end if;
  end if;

  if new.unit_id is not null and exists (
    select 1 from public.recruitment_stages g
    where g.unit_id is null and lower(g.name) = lower(new.name)
  ) then
    raise exception 'Já existe uma etapa padrão com esse nome.' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_recruitment_stage() from public;

create trigger recruitment_stages_guard
  before insert or update on public.recruitment_stages
  for each row execute function private.guard_recruitment_stage();

-- -----------------------------------------------------------------------------
-- 3. Entrevistas: situação e entrevistador da unidade (D-58)
-- -----------------------------------------------------------------------------
create type public.interview_status as enum ('marcada', 'realizada', 'cancelada', 'faltou');

alter table public.interviews
  add column status public.interview_status not null default 'marcada',
  add constraint interviews_marcada_check check (status <> 'marcada' or scheduled_at is not null),
  add constraint interviews_realizada_check check (status <> 'realizada' or conducted_at is not null);

grant update (status) on public.interviews to authenticated;

create function private.validate_interview()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.job_applications a join public.jobs j on j.id = a.job_id
    where a.id = new.application_id and j.status = 'encerrada'
  ) then
    raise exception 'A vaga está encerrada: as entrevistas não mudam mais.' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and (new.application_id <> old.application_id or new.created_by is distinct from old.created_by) then
    raise exception 'A candidatura e o autor da entrevista não mudam.' using errcode = '42501';
  end if;

  if new.interviewer_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.interviewer_id and p.active
      and (p.role = 'admin_geral' or p.unit_id = new.unit_id)
  ) then
    raise exception 'O entrevistador precisa ser da equipe da unidade.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_interview() from public;

-- Depois de interviews_inherit_unit (ordem alfabética), que define a unidade.
create trigger interviews_validate
  before insert or update on public.interviews
  for each row execute function private.validate_interview();

-- -----------------------------------------------------------------------------
-- 4. Avaliações: nota de 1 a 5 ligada a uma candidatura (D-58)
-- -----------------------------------------------------------------------------
alter table public.candidate_notes
  add constraint candidate_notes_avaliacao_check check (
    (kind = 'avaliacao') = (rating is not null)
    and (kind <> 'avaliacao' or application_id is not null)
  );

-- -----------------------------------------------------------------------------
-- 5. Indicadores (D-57). security invoker: cada pessoa só soma o que o RLS deixa ver.
-- O período vale para as vagas criadas desde p_since (e o que pertence a elas)
-- e para os currículos recebidos desde p_since. Disponíveis por região: situação atual.
-- -----------------------------------------------------------------------------
create function public.recruitment_metrics(p_unit uuid default null, p_since timestamptz default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with
  vagas as (
    select j.* from public.jobs j
    where (p_unit is null or j.unit_id = p_unit)
      and (p_since is null or j.created_at >= p_since)
  ),
  cands as (
    select a.* from public.job_applications a join vagas v on v.id = a.job_id
  ),
  hist as (
    select h.*,
      lead(h.changed_at) over (partition by h.application_id order by h.changed_at, h.id) as saiu_em
    from public.application_stage_history h join cands c on c.id = h.application_id
  ),
  etapas as (
    select s.id, s.name, s.position, s.outcome, s.unit_id, s.active, u.code as unidade
    from public.recruitment_stages s left join public.units u on u.id = s.unit_id
    where (s.unit_id is null or p_unit is null or s.unit_id = p_unit)
  )
  select jsonb_build_object(
    'vagas', (
      select jsonb_build_object(
        'rascunho', count(*) filter (where status = 'rascunho'),
        'aberta', count(*) filter (where status = 'aberta'),
        'pausada', count(*) filter (where status = 'pausada'),
        'encerrada', count(*) filter (where status = 'encerrada'),
        'preenchida', count(*) filter (where close_reason = 'preenchida'),
        'cancelada', count(*) filter (where close_reason = 'cancelada'),
        'outro', count(*) filter (where close_reason = 'outro'),
        'dias_para_preencher', round((avg(extract(epoch from closed_at - opened_at)) filter (
          where close_reason = 'preenchida' and opened_at is not null) / 86400)::numeric, 1)
      ) from vagas
    ),
    'candidaturas', (select count(*) from cands),
    'funil', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'nome', e.name, 'posicao', e.position, 'resultado', e.outcome,
        'unidade', e.unidade, 'ativa', e.active,
        'atuais', (select count(*) from cands c where c.stage_id = e.id),
        'alcancaram', (select count(distinct h.application_id) from hist h where h.to_stage_id = e.id),
        'dias_na_etapa', (
          select round((avg(extract(epoch from h.saiu_em - h.changed_at)) / 86400)::numeric, 1)
          from hist h where h.to_stage_id = e.id and h.saiu_em is not null
        )
      ) order by e.position, e.name)
      from etapas e
      where e.active or exists (select 1 from hist h where h.to_stage_id = e.id)
    ), '[]'::jsonb),
    'motivos', coalesce((
      select jsonb_agg(m order by m.total desc, m.motivo)
      from (
        select s.outcome as resultado, h.reason as motivo, count(*) as total
        from hist h join public.recruitment_stages s on s.id = h.to_stage_id
        where h.reason is not null and s.outcome in ('reprovado', 'desistente')
        group by s.outcome, h.reason
        order by count(*) desc
        limit 20
      ) m
    ), '[]'::jsonb),
    'entrevistas', (
      select jsonb_build_object(
        'marcada', count(*) filter (where i.status = 'marcada'),
        'realizada', count(*) filter (where i.status = 'realizada'),
        'cancelada', count(*) filter (where i.status = 'cancelada'),
        'faltou', count(*) filter (where i.status = 'faltou')
      ) from public.interviews i join cands c on c.id = i.application_id
    ),
    'origem', coalesce((
      select jsonb_object_agg(o.channel, o.total)
      from (
        select r.channel, count(*) as total from public.resumes r
        where (p_since is null or r.received_at >= p_since)
          and r.processing_status not in ('rejeitado', 'sem_documento')
        group by r.channel
      ) o
    ), '{}'::jsonb),
    'regioes', coalesce((
      select jsonb_agg(jsonb_build_object('regiao', g.regiao, 'total', g.total) order by g.total desc, g.regiao)
      from (
        select coalesce(rg.name, 'Sem região') as regiao, count(distinct c.id) as total
        from public.candidates c
        left join public.regions rg on rg.id = c.region_id
        where p_unit is null or exists (
          select 1 from public.candidate_units cu
          where cu.candidate_id = c.id and cu.unit_id = p_unit and cu.status = 'ativo'
        )
        group by 1
      ) g
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.recruitment_metrics(uuid, timestamptz) from public, anon;
grant execute on function public.recruitment_metrics(uuid, timestamptz) to authenticated;
