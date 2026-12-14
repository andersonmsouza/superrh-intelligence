-- =============================================================================
-- Fase 8 — Recebimento automático de currículos (D-51 a D-54)
--
-- Canais automáticos (e-mail agora; WhatsApp depois de P-07) entram pelo serviço
-- de processamento, chamado pelo n8n. O serviço usa a chave de serviço e estas
-- funções, que só a service_role executa:
--   register_inbound_message  → registra a mensagem (idempotente: o n8n pode repetir)
--   register_inbound_resume   → registra cada anexo (armazenado, duplicado, rejeitado
--                               ou sem documento)
--   link_inbound_resume       → depois da leitura pela IA, liga o currículo ao
--                               candidato, criando-o se preciso (D-53)
-- O admin geral acompanha tudo na tela "Recebimentos" (D-54).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Mensagens recebidas
-- -----------------------------------------------------------------------------
create table public.inbound_messages (
  id uuid primary key default gen_random_uuid(),
  channel public.document_channel not null check (channel <> 'upload'),
  -- Identificador da mensagem no canal (ex.: Message-ID do e-mail): evita duplicar reenvios do n8n.
  external_id text not null check (length(external_id) between 1 and 500),
  sender text check (sender is null or length(sender) <= 320),
  subject text check (subject is null or length(subject) <= 300),
  received_at timestamptz not null,
  attachments_count integer not null default 0 check (attachments_count between 0 and 20),
  created_at timestamptz not null default now(),
  unique (channel, external_id)
);
comment on table public.inbound_messages is
  'Mensagens recebidas pelos canais automáticos (D-53). Remetente é dado pessoal: só o admin geral lê.';

alter table public.inbound_messages enable row level security;
revoke all on public.inbound_messages from anon, authenticated;
grant select on public.inbound_messages to authenticated;
grant all on public.inbound_messages to service_role;

create policy inbound_messages_select on public.inbound_messages
  for select to authenticated
  using (private.is_admin_geral());

-- -----------------------------------------------------------------------------
-- Currículos recebidos: ligação com a mensagem e resolução de pendências
-- -----------------------------------------------------------------------------
alter table public.resumes
  add column inbound_message_id uuid references public.inbound_messages (id) on delete set null,
  add column attachment_index integer check (attachment_index between 0 and 19),
  -- Pendência (erro, sem documento, rejeitado) resolvida pelo admin geral (D-54).
  add column attention_resolved_at timestamptz,
  add column attention_resolved_by uuid references public.profiles (id) on delete set null;

create unique index resumes_inbound_attachment_unique
  on public.resumes (inbound_message_id, attachment_index)
  where inbound_message_id is not null;
create index resumes_inbound_message_idx on public.resumes (inbound_message_id);
create index resumes_attention_idx on public.resumes (received_at)
  where processing_status in ('erro', 'sem_documento', 'rejeitado') and attention_resolved_at is null;
create index resumes_sha_idx on public.resumes (file_sha256) where file_sha256 is not null;

-- -----------------------------------------------------------------------------
-- Pedido automático de leitura: também para o currículo recebido ainda sem candidato
-- -----------------------------------------------------------------------------
create or replace function private.enqueue_resume_extraction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.processing_status = 'armazenado'
     and ((new.is_current and new.candidate_id is not null)
          or (new.candidate_id is null and new.inbound_message_id is not null))
     and (tg_op = 'INSERT' or old.is_current is distinct from new.is_current
          or old.processing_status is distinct from new.processing_status) then
    insert into public.ai_jobs (analysis_type, resume_id, requested_by)
    values ('extracao', new.id, (select auth.uid()))
    on conflict do nothing;
  end if;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Registro da mensagem (idempotente)
-- -----------------------------------------------------------------------------
create function public.register_inbound_message(
  p_channel public.document_channel,
  p_external_id text,
  p_sender text,
  p_subject text,
  p_received_at timestamptz,
  p_attachments integer
)
returns table (message_id uuid, already_received boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_channel = 'upload' then
    raise exception 'Canal inválido para recebimento automático.' using errcode = '22023';
  end if;

  insert into public.inbound_messages (channel, external_id, sender, subject, received_at, attachments_count)
  values (
    p_channel,
    left(trim(p_external_id), 500),
    nullif(left(trim(coalesce(p_sender, '')), 320), ''),
    nullif(left(regexp_replace(trim(coalesce(p_subject, '')), '\s+', ' ', 'g'), 300), ''),
    coalesce(p_received_at, now()),
    least(greatest(coalesce(p_attachments, 0), 0), 20)
  )
  on conflict (channel, external_id) do nothing
  returning id into v_id;

  if v_id is not null then
    return query select v_id, false;
  else
    return query
      select m.id, true from public.inbound_messages m
      where m.channel = p_channel and m.external_id = left(trim(p_external_id), 500);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Registro de cada anexo
-- p_status: 'armazenado' (arquivo já enviado ao Storage em entrada/…),
--           'rejeitado' (formato ou tamanho não aceito) ou 'sem_documento'.
-- Devolve outcome: registrado | duplicado | ja_registrado | rejeitado | sem_documento.
-- Em "duplicado" e "ja_registrado", o serviço apaga o arquivo que acabou de enviar.
-- -----------------------------------------------------------------------------
create function public.register_inbound_resume(
  p_message uuid,
  p_index integer,
  p_filename text,
  p_mime text,
  p_size bigint,
  p_sha256 text,
  p_storage_key text,
  p_status public.processing_status,
  p_reason text
)
returns table (resume_id uuid, outcome text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_msg public.inbound_messages;
  v_existing uuid;
  v_dup public.resumes;
  v_id uuid;
  v_name text := nullif(left(regexp_replace(coalesce(p_filename, ''), '[\r\n\t]', ' ', 'g'), 255), '');
begin
  select * into v_msg from public.inbound_messages where id = p_message;
  if v_msg.id is null then
    raise exception 'Mensagem não encontrada.' using errcode = '22023';
  end if;
  if p_status not in ('armazenado', 'rejeitado', 'sem_documento') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;

  select r.id into v_existing from public.resumes r
  where r.inbound_message_id = p_message and r.attachment_index = p_index;
  if v_existing is not null then
    return query select v_existing, 'ja_registrado'::text;
    return;
  end if;

  if p_status = 'armazenado' then
    if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' or p_storage_key is null or p_storage_key !~ '^entrada/' then
      raise exception 'Arquivo armazenado sem hash ou chave válidos.' using errcode = '22023';
    end if;
    -- Arquivo idêntico a outro já recebido (e não descartado): não lê de novo.
    select * into v_dup from public.resumes r
    where r.file_sha256 = p_sha256 and r.processing_status <> 'rejeitado'
    order by r.received_at
    limit 1;
  end if;

  insert into public.resumes (
    candidate_id, channel, source_reference, received_at, original_filename, mime_type,
    file_size_bytes, file_sha256, storage_provider, storage_key, stored_at, processing_status,
    is_current, inbound_message_id, attachment_index
  ) values (
    v_dup.candidate_id, v_msg.channel, v_msg.sender, v_msg.received_at, v_name,
    case when p_status = 'armazenado' then p_mime end,
    case when p_size > 0 then p_size end,
    case when p_status = 'armazenado' then p_sha256 end,
    case when p_status = 'armazenado' and v_dup.id is null then 'supabase_storage'::public.storage_provider end,
    case when p_status = 'armazenado' and v_dup.id is null then p_storage_key end,
    case when p_status = 'armazenado' and v_dup.id is null then now() end,
    case when v_dup.id is not null then 'rejeitado'::public.processing_status else p_status end,
    false, p_message, p_index
  )
  returning id into v_id;

  insert into public.document_processing (resume_id, attempt, status, step, error_message, finished_at)
  values (
    v_id, 1,
    case when v_dup.id is not null then 'rejeitado'::public.processing_status else p_status end,
    'recebimento',
    case
      when v_dup.id is not null then 'Arquivo idêntico a um currículo já recebido. Descartado, sem nova leitura.'
      when p_status = 'armazenado' then null
      else left(coalesce(p_reason, 'Revisar manualmente.'), 4000)
    end,
    now()
  );

  return query select v_id,
    case
      when v_dup.id is not null then 'duplicado'
      when p_status = 'armazenado' then 'registrado'
      else p_status::text
    end;
end;
$$;

-- -----------------------------------------------------------------------------
-- Ligação ao candidato depois da leitura (D-53)
-- Devolve outcome: novo | existente | duplicado | ja_ligado | sem_identificacao,
-- a chave atual do arquivo e a chave definitiva (<candidato>/<currículo>.<ext>).
-- O serviço move o arquivo e grava a chave definitiva; em "duplicado", apaga-o.
-- -----------------------------------------------------------------------------
create function public.link_inbound_resume(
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

-- -----------------------------------------------------------------------------
-- Admin geral marca uma pendência como resolvida (D-54)
-- -----------------------------------------------------------------------------
create function public.resolve_inbound_attention(p_resume uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_admin_geral() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  update public.resumes
    set attention_resolved_at = now(), attention_resolved_by = (select auth.uid())
    where id = p_resume and inbound_message_id is not null and attention_resolved_at is null;
  if not found then
    raise exception 'Recebimento não encontrado ou já resolvido.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.register_inbound_message(public.document_channel, text, text, text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.register_inbound_resume(uuid, integer, text, text, bigint, text, text, public.processing_status, text) from public, anon, authenticated;
revoke all on function public.link_inbound_resume(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.resolve_inbound_attention(uuid) from public, anon;
grant execute on function public.register_inbound_message(public.document_channel, text, text, text, timestamptz, integer) to service_role;
grant execute on function public.register_inbound_resume(uuid, integer, text, text, bigint, text, text, public.processing_status, text) to service_role;
grant execute on function public.link_inbound_resume(uuid, text, text, text, text, text) to service_role;
grant execute on function public.resolve_inbound_attention(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Storage: o admin geral abre os arquivos recebidos que ainda não têm candidato
-- (pasta entrada/), para revisar falhas. Ninguém mais lê essa pasta pela interface.
-- -----------------------------------------------------------------------------
create policy curriculos_select_entrada on storage.objects
  for select to authenticated
  using (
    bucket_id = 'curriculos'
    and split_part(name, '/', 1) = 'entrada'
    and private.is_admin_geral()
  );
