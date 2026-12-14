-- =============================================================================
-- SuperRH Intelligence — Fase 6: exclusão de vaga original com cópias
-- Ao apagar uma vaga (só o serviço interno apaga vagas), o banco limpa
-- duplicated_from nas cópias (ON DELETE SET NULL). O trigger validate_job
-- tratava isso como edição e bloqueava (cópia encerrada, ou duplicated_from
-- imutável). Ações em cascata passam sem as regras de edição.
-- =============================================================================

create or replace function private.validate_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status not in ('rascunho', 'aberta') then
      raise exception 'Uma vaga nova começa como rascunho ou aberta.' using errcode = '23514';
    end if;
    new.close_reason := null;
    new.close_note := null;
    new.opened_at := case when new.status = 'aberta' then now() end;
    new.closed_at := null;
  else
    -- Ação em cascata do banco (ex.: ON DELETE SET NULL em duplicated_from ao
    -- apagar a vaga original): não é uma edição de usuário.
    if pg_trigger_depth() > 1 then
      return new;
    end if;
    if old.status = 'encerrada' then
      raise exception 'Vaga encerrada não pode ser alterada. Duplique para abrir outra.' using errcode = '42501';
    end if;
    if new.unit_id <> old.unit_id then
      raise exception 'A unidade da vaga não pode ser alterada.' using errcode = '42501';
    end if;
    if new.status <> old.status and not (
      (old.status = 'rascunho' and new.status in ('aberta', 'encerrada'))
      or (old.status = 'aberta' and new.status in ('pausada', 'encerrada'))
      or (old.status = 'pausada' and new.status in ('aberta', 'encerrada'))
    ) then
      raise exception 'Mudança de situação não permitida.' using errcode = '23514';
    end if;
    if new.status = 'aberta' and old.opened_at is null then
      new.opened_at := now();
    else
      new.opened_at := old.opened_at;
    end if;
    if new.status = 'encerrada' then
      new.closed_at := now();
    else
      new.close_reason := null;
      new.close_note := null;
      new.closed_at := null;
    end if;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.duplicated_from := old.duplicated_from;
  end if;

  if new.position_id is not null and not exists (
    select 1 from public.job_positions p
    where p.id = new.position_id
      and (p.active or (tg_op = 'UPDATE' and p.id = old.position_id))
  ) then
    raise exception 'Cargo inválido.' using errcode = '23514';
  end if;

  if new.status <> 'rascunho' and new.position_id is null then
    raise exception 'Escolha o cargo antes de abrir a vaga.' using errcode = '23514';
  end if;

  return new;
end;
$$;
