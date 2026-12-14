-- =============================================================================
-- SuperRH Intelligence — Fase 6: ajustes nas candidaturas
-- 1. A proteção contra remover candidaturas (vaga encerrada ou processo já
--    avançado) vale para a remoção feita por um usuário. Não pode impedir a
--    exclusão do candidato inteiro (cascata), como num pedido de exclusão (P-05).
-- 2. Quem associou: para usuários, sempre o próprio (o RLS exige); para o
--    serviço interno (sem usuário), mantém o valor informado.
-- =============================================================================

create or replace function private.guard_job_application_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Exclusão em cascata (do candidato ou da vaga) ou feita pelo serviço: permitida.
  if pg_trigger_depth() > 1 or (select auth.uid()) is null then
    return old;
  end if;
  if exists (select 1 from public.jobs j where j.id = old.job_id and j.status = 'encerrada') then
    raise exception 'A vaga está encerrada: as candidaturas ficam no histórico.' using errcode = '42501';
  end if;
  if (select count(*) from public.application_stage_history h where h.application_id = old.id) > 1 then
    raise exception 'A candidatura já avançou no processo e não pode ser removida.' using errcode = '42501';
  end if;
  return old;
end;
$$;

create or replace function private.prepare_job_application()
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
  new.created_by := coalesce((select auth.uid()), new.created_by);
  return new;
end;
$$;
