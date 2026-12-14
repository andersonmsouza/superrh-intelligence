-- Fase 10 (checklist de inconsistências): etapa desativada não recebe candidaturas.
-- A tela já não oferecia a opção; agora o banco também recusa, para qualquer
-- caminho de atualização (D-56: etapas não são apagadas, só desativadas).
-- Candidaturas que já estão numa etapa desativada continuam lá e podem sair dela.
create or replace function private.guard_stage_move()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_status public.job_status;
  v_outcome public.stage_outcome;
  v_active boolean;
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

  select s.outcome, s.active into v_outcome, v_active from public.recruitment_stages s where s.id = new.stage_id;
  if not coalesce(v_active, false) then
    raise exception 'Esta etapa está desativada. Escolha outra.' using errcode = '23514';
  end if;
  if v_outcome in ('reprovado', 'desistente')
     and nullif(trim(coalesce(current_setting('superrh.motivo_etapa', true), '')), '') is null then
    raise exception 'Informe o motivo para reprovar ou registrar a desistência.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_stage_move() from public;
