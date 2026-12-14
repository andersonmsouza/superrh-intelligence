-- Fase 10, decisões D-63 e D-64 (pontos R-1 a R-3 do checklist), aceitas em 2026-12-14.

-- D-63 (R-1): o candidato continua visível para a unidade enquanto tiver
-- candidatura em andamento nela (etapa "em andamento" numa vaga não encerrada),
-- mesmo que tenha sido retirado da unidade. Terminado o processo, a regra de
-- disponibilização volta a valer sozinha.
create or replace function private.can_view_candidate(target_candidate uuid)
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
      )
      or exists (
        select 1
        from public.job_applications a
        join public.jobs j on j.id = a.job_id
        join public.recruitment_stages s on s.id = a.stage_id
        where a.candidate_id = target_candidate
          and a.unit_id = private.current_unit_id()
          and j.status <> 'encerrada'
          and s.outcome = 'em_andamento'
      );
$$;
revoke all on function private.can_view_candidate(uuid) from public;
grant execute on function private.can_view_candidate(uuid) to authenticated, service_role;

-- D-64 (R-2 e R-3): nos indicadores, "agora em cada etapa" e "entrevistas
-- marcadas" contam só vagas não encerradas; o que ficou parado em vagas
-- encerradas aparece à parte (em_vaga_encerrada).
create or replace function public.recruitment_metrics(p_unit uuid default null, p_since timestamptz default null)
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
    select a.*, (v.status = 'encerrada') as vaga_encerrada
    from public.job_applications a join vagas v on v.id = a.job_id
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
    -- D-64: o que ficou parado em vagas encerradas aparece à parte, fora do funil "agora".
    'em_vaga_encerrada', jsonb_build_object(
      'candidaturas', (
        select count(*) from cands c join public.recruitment_stages s on s.id = c.stage_id
        where c.vaga_encerrada and s.outcome = 'em_andamento'
      ),
      'entrevistas_marcadas', (
        select count(*) from public.interviews i join cands c on c.id = i.application_id
        where c.vaga_encerrada and i.status = 'marcada'
      )
    ),
    'funil', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'nome', e.name, 'posicao', e.position, 'resultado', e.outcome,
        'unidade', e.unidade, 'ativa', e.active,
        'atuais', (select count(*) from cands c where c.stage_id = e.id and not c.vaga_encerrada),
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
        'marcada', count(*) filter (where i.status = 'marcada' and not c.vaga_encerrada),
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
