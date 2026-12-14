-- =============================================================================
-- SuperRH Intelligence — Migration 18: limpeza de candidaturas pelo serviço (Fase 9)
-- Com a movimentação no funil (D-55), candidaturas passam a ter histórico. A regra
-- "candidatura que avançou não é removida" vale para as pessoas no painel; a limpeza
-- dos dados fictícios e dos testes (chave de serviço) e as exclusões em cascata
-- precisam continuar funcionando.
-- =============================================================================
create or replace function private.guard_job_application_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.role()) = 'service_role' or pg_trigger_depth() > 1 then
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
