-- Corrige link_inbound_resume: o nome da coluna de retorno "candidate_id" ficava
-- ambíguo com a coluna de public.resumes nos UPDATEs (erro 42702). A função passa a
-- preferir a coluna da tabela (#variable_conflict use_column). Comportamento igual.

create or replace function public.link_inbound_resume(
  p_resume uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_region text,
  p_position text
)
returns table (candidate_id uuid, outcome text, current_key text, final_key text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_resume public.resumes;
  v_msg public.inbound_messages;
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_phone text := nullif(left(trim(coalesce(p_phone, '')), 40), '');
  v_name text := nullif(left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 200), '');
  v_region text := nullif(left(regexp_replace(trim(coalesce(p_region, '')), '\s+', ' ', 'g'), 200), '');
  v_position text := nullif(left(regexp_replace(trim(coalesce(p_position, '')), '\s+', ' ', 'g'), 120), '');
  v_candidate uuid;
  v_outcome text;
  v_region_id uuid;
  v_status public.region_status;
  v_ext text;
begin
  select * into v_resume from public.resumes where id = p_resume for update;
  if v_resume.id is null or v_resume.inbound_message_id is null then
    raise exception 'Currículo recebido não encontrado.' using errcode = '22023';
  end if;
  v_ext := coalesce(substring(v_resume.storage_key from '(\.[a-z0-9]+)$'), '');

  if v_resume.candidate_id is not null then
    return query select v_resume.candidate_id, 'ja_ligado'::text, v_resume.storage_key,
      case when v_resume.storage_key like 'entrada/%'
        then v_resume.candidate_id::text || '/' || v_resume.id::text || v_ext
        else v_resume.storage_key end;
    return;
  end if;

  select * into v_msg from public.inbound_messages where id = v_resume.inbound_message_id;

  -- E-mail do currículo; sem ele, o do remetente (canal e-mail).
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    v_email := null;
  end if;
  if v_email is null and v_msg.channel = 'email' then
    v_email := nullif(lower(trim(substring(coalesce(v_msg.sender, '') from '([^<>\s]+@[^<>\s]+\.[^<>\s]+)'))), '');
  end if;
  if v_email is not null and length(v_email) > 320 then
    v_email := null;
  end if;
  -- Telefone do currículo; sem ele, o do remetente (canal WhatsApp).
  if v_phone is null and v_msg.channel = 'whatsapp' then
    v_phone := nullif(left(trim(coalesce(v_msg.sender, '')), 40), '');
  end if;
  if v_phone is not null and private.phone_key(v_phone) is null then
    v_phone := null;
  end if;

  if v_email is not null then
    select c.id into v_candidate from public.candidates c where c.email_normalized = v_email;
  end if;

  if v_candidate is not null then
    v_outcome := 'existente';
  elsif v_name is null and v_email is null and v_phone is null then
    return query select null::uuid, 'sem_identificacao'::text, v_resume.storage_key, null::text;
    return;
  else
    select cr.region_id, cr.status into v_region_id, v_status from public.classify_region(v_region) cr;
    begin
      insert into public.candidates (
        full_name, email, phone, region_declared, region_id, region_status, desired_position,
        registered_channel, duplicate_suspect
      ) values (
        v_name, v_email, v_phone, v_region, v_region_id, v_status, v_position,
        v_resume.channel,
        v_phone is not null and exists (
          select 1 from public.candidates c where c.phone_key = private.phone_key(v_phone)
        )
      )
      returning id into v_candidate;
      v_outcome := 'novo';
    exception when unique_violation then
      -- Corrida: o mesmo e-mail acabou de ser cadastrado.
      select c.id into v_candidate from public.candidates c where c.email_normalized = v_email;
      v_outcome := 'existente';
    end;
  end if;

  -- Mesmo arquivo já está com este candidato: descarta.
  if v_resume.file_sha256 is not null and exists (
    select 1 from public.resumes r
    where r.candidate_id = v_candidate and r.file_sha256 = v_resume.file_sha256
      and r.id <> v_resume.id and r.processing_status <> 'rejeitado'
  ) then
    update public.resumes
      set candidate_id = v_candidate, processing_status = 'rejeitado',
          storage_provider = null, storage_key = null, stored_at = null
      where id = v_resume.id;
    insert into public.document_processing (resume_id, attempt, status, step, error_message, finished_at)
    values (v_resume.id, 1, 'rejeitado', 'identificacao',
            'O candidato já tem este mesmo arquivo. Descartado.', now())
    on conflict (resume_id, attempt, step) do update
      set status = excluded.status, error_message = excluded.error_message, finished_at = excluded.finished_at;
    return query select v_candidate, 'duplicado'::text, v_resume.storage_key, null::text;
    return;
  end if;

  -- O currículo recebido passa a ser o vigente; o anterior fica no histórico (D-53).
  update public.resumes
    set is_current = false, superseded_by = v_resume.id
    where candidate_id = v_candidate and is_current;
  update public.resumes
    set candidate_id = v_candidate, is_current = true
    where id = v_resume.id;

  return query select v_candidate, v_outcome, v_resume.storage_key,
    v_candidate::text || '/' || v_resume.id::text || v_ext;
end;
$$;
