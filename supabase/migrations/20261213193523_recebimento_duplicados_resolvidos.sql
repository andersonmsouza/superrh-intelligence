-- Duplicado não é pendência (D-54): arquivo idêntico descartado já está resolvido.
-- Rejeições de formato não têm hash; duplicados têm. Só currículos recebidos.
create function private.resolve_inbound_duplicate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.inbound_message_id is not null and new.processing_status = 'rejeitado'
     and new.file_sha256 is not null and new.attention_resolved_at is null then
    new.attention_resolved_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.resolve_inbound_duplicate() from public;

create trigger resumes_resolve_inbound_duplicate
  before insert or update of processing_status on public.resumes
  for each row execute function private.resolve_inbound_duplicate();
