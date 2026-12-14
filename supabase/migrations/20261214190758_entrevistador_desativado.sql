-- Fase 10 (checklist de inconsistências): entrevista cujo entrevistador foi
-- desativado ou mudou de unidade continua editável. A regra "o entrevistador
-- precisa ser da equipe ativa da unidade" vale ao escolher o entrevistador
-- (criar a entrevista ou trocar quem entrevista), não a cada atualização.
create or replace function private.validate_interview()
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

  if new.interviewer_id is not null
     and (tg_op = 'INSERT' or new.interviewer_id is distinct from old.interviewer_id)
     and not exists (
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
