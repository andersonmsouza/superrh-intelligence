-- =============================================================================
-- SuperRH Intelligence — Fase 5: banco de talentos
-- Cadastro manual de candidatos, classificação geográfica, disponibilização por
-- região, alerta de duplicidade e armazenamento privado dos currículos.
-- Decisões: D-39 (P-01, Supabase Storage), D-40 (P-02, edição só pelo admin
-- geral), D-41 (P-04, duplicidade e currículo vigente), D-42 (P-06, regra de
-- disponibilização). Ver PROJECT_CONTEXT.md.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Normalização de texto: minúsculas, sem acentos, só letras, números e espaços.
-- IMMUTABLE para servir a colunas geradas e índices. Sem extensões.
-- -----------------------------------------------------------------------------
create function private.normalize_text(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(
    trim(regexp_replace(
      regexp_replace(
        translate(
          lower(coalesce(value, '')),
          'áàâãäåéèêëíìîïóòôõöúùûüçñ',
          'aaaaaaeeeeiiiiooooouuuucn'
        ),
        '[^a-z0-9]+', ' ', 'g'
      ),
      '\s+', ' ', 'g'
    )),
    ''
  );
$$;

-- Região declarada: além de normalizar, remove a UF no fim ("Samambaia - DF").
create function private.normalize_place(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(trim(regexp_replace(private.normalize_text(value), '( (df|distrito federal|brasilia df))+$', '')), '');
$$;

-- Telefone: só dígitos; os 8 últimos servem de chave para o ALERTA de duplicidade.
create function private.phone_key(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when length(regexp_replace(coalesce(value, ''), '\D', '', 'g')) >= 8
      then right(regexp_replace(value, '\D', '', 'g'), 8)
  end;
$$;

revoke all on function private.normalize_text(text) from public;
revoke all on function private.normalize_place(text) from public;
revoke all on function private.phone_key(text) from public;
grant execute on function private.normalize_text(text) to authenticated, service_role;
grant execute on function private.normalize_place(text) to authenticated, service_role;
grant execute on function private.phone_key(text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Regiões: variações de escrita aceitas (ex.: "Sol Nascente" → Sol Nascente/Pôr do Sol).
-- -----------------------------------------------------------------------------
alter table public.regions
  add column aliases text[] not null default '{}'
    check (cardinality(aliases) <= 30);
comment on column public.regions.aliases is 'Outras formas de escrever a região. A comparação ignora acentos, maiúsculas e a UF.';

-- Regiões administrativas do DF (fonte pública). O admin geral pode desativar,
-- renomear e criar outras (ex.: cidades do Entorno). Sem associação a unidades:
-- o mapeamento região → unidade é manual (PROJECT_CONTEXT §7).
insert into public.regions (name, aliases) values
  ('Plano Piloto', array['Asa Sul', 'Asa Norte', 'Noroeste']),
  ('Gama', '{}'),
  ('Taguatinga', array['Taguatinga Norte', 'Taguatinga Sul']),
  ('Brazlândia', '{}'),
  ('Sobradinho', '{}'),
  ('Planaltina', '{}'),
  ('Paranoá', '{}'),
  ('Núcleo Bandeirante', '{}'),
  ('Ceilândia', array['Ceilândia Norte', 'Ceilândia Sul', 'Ceilândia Centro']),
  ('Guará', array['Guará I', 'Guará II']),
  ('Cruzeiro', '{}'),
  ('Samambaia', array['Samambaia Norte', 'Samambaia Sul']),
  ('Santa Maria', '{}'),
  ('São Sebastião', '{}'),
  ('Recanto das Emas', array['Recanto']),
  ('Lago Sul', '{}'),
  ('Riacho Fundo', array['Riacho Fundo I', 'Riacho Fundo 1']),
  ('Lago Norte', '{}'),
  ('Candangolândia', '{}'),
  ('Águas Claras', '{}'),
  ('Riacho Fundo II', array['Riacho Fundo 2']),
  ('Sudoeste/Octogonal', array['Sudoeste', 'Octogonal']),
  ('Varjão', '{}'),
  ('Park Way', '{}'),
  ('SCIA/Estrutural', array['Estrutural', 'Cidade Estrutural', 'SCIA']),
  ('Sobradinho II', array['Sobradinho 2']),
  ('Jardim Botânico', '{}'),
  ('Itapoã', '{}'),
  ('SIA', '{}'),
  ('Vicente Pires', '{}'),
  ('Fercal', '{}'),
  ('Sol Nascente/Pôr do Sol', array['Sol Nascente', 'Pôr do Sol']),
  ('Arniqueira', array['Arniqueiras']),
  ('Arapoanga', '{}'),
  ('Água Quente', '{}')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Classificação geográfica (PROJECT_CONTEXT §7): nunca inventa região.
--   identificada   → um único resultado seguro
--   ambigua        → texto informado sem correspondência, ou mais de uma região
--   nao_identificada → nada informado
-- Termos contidos em outro termo encontrado são descartados
-- ("Riacho Fundo II" não conta também como "Riacho Fundo").
-- -----------------------------------------------------------------------------
create function public.classify_region(declared text)
returns table (region_id uuid, status public.region_status)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  place text := private.normalize_place(declared);
  found uuid[];
begin
  if place is null then
    return query select null::uuid, 'nao_identificada'::public.region_status;
    return;
  end if;

  with terms as (
    select r.id, private.normalize_place(t.term) as term
    from public.regions r
    cross join lateral unnest(array[r.name] || r.aliases) as t(term)
    where r.active
  ),
  exact as (
    select distinct id from terms where term = place
  ),
  contained as (
    select id, term from terms
    where term is not null and place ~ ('(^| )' || term || '( |$)')
  ),
  longest as (
    select distinct c.id from contained c
    where not exists (
      select 1 from contained o
      where o.term <> c.term and position(c.term in o.term) > 0
    )
  )
  select coalesce(
    (select array_agg(id) from exact),
    (select array_agg(id) from longest)
  ) into found;

  if coalesce(cardinality(found), 0) = 1 then
    return query select found[1], 'identificada'::public.region_status;
  else
    return query select null::uuid, 'ambigua'::public.region_status;
  end if;
end;
$$;

revoke all on function public.classify_region(text) from public, anon;
grant execute on function public.classify_region(text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Candidatos: novos campos
-- -----------------------------------------------------------------------------
alter table public.candidates
  add column desired_position text check (desired_position is null or length(trim(desired_position)) between 1 and 120),
  add column registered_channel public.document_channel not null default 'upload',
  add column registered_by uuid references public.profiles (id) on delete set null,
  -- Unidade de quem cadastrou manualmente (null = admin geral ou canais automáticos).
  add column registered_unit_id uuid references public.units (id) on delete set null,
  add column phone_key text generated always as (private.phone_key(phone)) stored,
  -- Alerta para o admin geral (D-41): nunca junta cadastros sozinho.
  add column duplicate_suspect boolean not null default false,
  add column search_text text generated always as (
    private.normalize_text(
      coalesce(full_name, '') || ' ' || coalesce(email, '') || ' ' || coalesce(phone, '') || ' '
      || regexp_replace(coalesce(phone, ''), '\D', '', 'g')
    )
  ) stored;

create index candidates_phone_key_idx on public.candidates (phone_key) where phone_key is not null;
create index candidates_created_at_idx on public.candidates (created_at desc);
create index candidates_registered_unit_idx on public.candidates (registered_unit_id);
create index candidates_registered_by_idx on public.candidates (registered_by);
create index candidates_duplicate_idx on public.candidates (duplicate_suspect) where duplicate_suspect;
comment on column public.candidates.search_text is 'Nome, e-mail e telefone normalizados para a pesquisa (sem acentos).';

-- Edição do cadastro central: só o admin geral (D-40). Campos permitidos:
grant update (full_name, email, phone, desired_position, region_declared, region_id, region_status, duplicate_suspect)
  on public.candidates to authenticated;

create policy candidates_update on public.candidates
  for update to authenticated
  using (private.is_admin_geral())
  with check (private.is_admin_geral());

-- -----------------------------------------------------------------------------
-- Disponibilização automática por região (D-42)
-- Candidato com região identificada ou revisada fica disponível para as unidades
-- associadas à região. Não reativa uma disponibilização revogada.
-- Remover a associação região → unidade NÃO revoga o que já foi disponibilizado.
-- -----------------------------------------------------------------------------
create function private.make_available_by_region()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'candidates' then
    if new.region_id is not null and new.region_status in ('identificada', 'revisada') then
      insert into public.candidate_units (candidate_id, unit_id, source, made_available_by)
      select new.id, ur.unit_id, 'regiao', (select auth.uid())
      from public.unit_regions ur
      join public.units u on u.id = ur.unit_id and u.active
      where ur.region_id = new.region_id
      on conflict (candidate_id, unit_id) do nothing;
    end if;
  else -- unit_regions
    insert into public.candidate_units (candidate_id, unit_id, source, made_available_by)
    select c.id, new.unit_id, 'regiao', (select auth.uid())
    from public.candidates c
    where c.region_id = new.region_id
      and c.region_status in ('identificada', 'revisada')
    on conflict (candidate_id, unit_id) do nothing;
  end if;
  return null;
end;
$$;
revoke all on function private.make_available_by_region() from public;

create trigger candidates_available_by_region
  after insert or update of region_id, region_status on public.candidates
  for each row execute function private.make_available_by_region();

create trigger unit_regions_available_by_region
  after insert on public.unit_regions
  for each row execute function private.make_available_by_region();

-- Reativar uma disponibilização revogada (admin geral): limpa a revogação.
grant update (status, revoked_at, revoked_by, made_available_at, made_available_by, source)
  on public.candidate_units to authenticated;

-- -----------------------------------------------------------------------------
-- Cadastro manual de candidato (P-06 → D-42, P-04 → D-41)
-- Qualquer usuário ativo cadastra. Quem é de uma unidade deixa o candidato
-- disponível para ela (manual); a região identificada libera para as unidades
-- associadas. E-mail repetido não cria outro cadastro: devolve o existente
-- só se a pessoa já puder vê-lo.
-- -----------------------------------------------------------------------------
create function public.register_candidate(
  p_full_name text,
  p_email text,
  p_phone text,
  p_region_declared text,
  p_desired_position text
)
returns table (candidate_id uuid, outcome text, region_status public.region_status)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  actor_role public.user_role := private.current_user_role();
  actor_unit uuid := private.current_unit_id();
  v_name text := nullif(regexp_replace(trim(coalesce(p_full_name, '')), '\s+', ' ', 'g'), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_region text := nullif(regexp_replace(trim(coalesce(p_region_declared, '')), '\s+', ' ', 'g'), '');
  v_position text := nullif(regexp_replace(trim(coalesce(p_desired_position, '')), '\s+', ' ', 'g'), '');
  v_region_id uuid;
  v_status public.region_status;
  v_existing uuid;
  v_new uuid;
begin
  if actor is null or actor_role is null then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if actor_role <> 'admin_geral' and actor_unit is null then
    raise exception 'Perfil sem unidade.' using errcode = '42501';
  end if;
  if v_name is null or length(v_name) < 3 or length(v_name) > 200 then
    raise exception 'Nome inválido.' using errcode = '22023';
  end if;
  if v_email is null and v_phone is null then
    raise exception 'Informe e-mail ou telefone.' using errcode = '22023';
  end if;
  if v_email is not null and (length(v_email) > 320 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'E-mail inválido.' using errcode = '22023';
  end if;
  if v_phone is not null and (length(v_phone) > 40 or private.phone_key(v_phone) is null) then
    raise exception 'Telefone inválido.' using errcode = '22023';
  end if;

  if v_email is not null then
    select c.id into v_existing from public.candidates c where c.email_normalized = v_email;
    if v_existing is not null then
      if private.can_view_candidate(v_existing) then
        return query select v_existing, 'duplicate_visible'::text, null::public.region_status;
      else
        return query select null::uuid, 'duplicate_hidden'::text, null::public.region_status;
      end if;
      return;
    end if;
  end if;

  select cr.region_id, cr.status into v_region_id, v_status from public.classify_region(v_region) cr;

  insert into public.candidates (
    full_name, email, phone, region_declared, region_id, region_status, desired_position,
    registered_channel, registered_by, registered_unit_id, duplicate_suspect
  ) values (
    v_name, v_email, v_phone, v_region, v_region_id, v_status, v_position,
    'upload', actor, case when actor_role = 'admin_geral' then null else actor_unit end,
    v_phone is not null and exists (
      select 1 from public.candidates c where c.phone_key = private.phone_key(v_phone)
    )
  )
  returning id into v_new;

  if actor_role <> 'admin_geral' then
    insert into public.candidate_units (candidate_id, unit_id, source, made_available_by)
    values (v_new, actor_unit, 'manual', actor)
    on conflict on constraint candidate_units_pkey do nothing;
  end if;

  return query select v_new, 'created'::text, v_status;
exception
  when unique_violation then
    -- Corrida entre dois cadastros com o mesmo e-mail.
    return query select null::uuid, 'duplicate_hidden'::text, null::public.region_status;
end;
$$;

revoke all on function public.register_candidate(text, text, text, text, text) from public, anon;
grant execute on function public.register_candidate(text, text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Armazenamento dos currículos (P-01 → D-39): Supabase Storage, bucket privado.
-- Caminho: <candidate_id>/<uuid>.<ext>. Nunca há URL pública: a leitura é por
-- URL assinada de curta duração, criada com a sessão de quem pode ver o candidato.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'curriculos', 'curriculos', false, 10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Primeiro segmento do caminho como uuid (ou null se não for um uuid).
create function private.storage_candidate_id(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(object_name, '/', 1)::uuid
  end;
$$;

create function private.resume_key_registered(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.resumes r
    where r.storage_provider = 'supabase_storage' and r.storage_key = object_name
  );
$$;

revoke all on function private.storage_candidate_id(text) from public;
revoke all on function private.resume_key_registered(text) from public;
grant execute on function private.storage_candidate_id(text) to authenticated, service_role;
grant execute on function private.resume_key_registered(text) to authenticated, service_role;

create policy curriculos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'curriculos'
    and private.can_view_candidate(private.storage_candidate_id(name))
  );

create policy curriculos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'curriculos'
    and private.storage_candidate_id(name) is not null
    and private.can_view_candidate(private.storage_candidate_id(name))
  );

-- Só apaga o próprio envio que ainda não virou currículo registrado
-- (limpeza quando o registro falha). Currículo registrado não é apagado pela interface.
create policy curriculos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'curriculos'
    and owner_id = (select auth.uid())::text
    and not private.resume_key_registered(name)
  );

-- -----------------------------------------------------------------------------
-- Registro do currículo enviado (D-41)
-- Confere que o arquivo existe no bucket (armazenamento confirmado antes de
-- considerar o recebimento concluído), que é do candidato e que não é repetido.
-- Quem envia escolhe se o novo vira o vigente; o anterior fica como histórico.
-- -----------------------------------------------------------------------------
create function public.register_resume(
  p_candidate_id uuid,
  p_storage_key text,
  p_original_filename text,
  p_sha256 text,
  p_make_current boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  obj record;
  v_mime text;
  v_size bigint;
  v_current uuid;
  v_new uuid;
begin
  if actor is null or private.current_user_role() is null
     or not private.can_view_candidate(p_candidate_id) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if private.storage_candidate_id(p_storage_key) is distinct from p_candidate_id then
    raise exception 'Arquivo de outro candidato.' using errcode = '42501';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Hash inválido.' using errcode = '22023';
  end if;

  select o.owner_id, o.metadata into obj
  from storage.objects o
  where o.bucket_id = 'curriculos' and o.name = p_storage_key;
  if not found then
    raise exception 'Arquivo não encontrado no armazenamento.' using errcode = 'P0002';
  end if;
  if obj.owner_id is distinct from actor::text then
    raise exception 'Arquivo enviado por outra pessoa.' using errcode = '42501';
  end if;
  if private.resume_key_registered(p_storage_key) then
    raise exception 'Arquivo já registrado.' using errcode = '23505';
  end if;

  v_mime := obj.metadata ->> 'mimetype';
  v_size := nullif(obj.metadata ->> 'size', '')::bigint;

  if exists (
    select 1 from public.resumes r
    where r.candidate_id = p_candidate_id and r.file_sha256 = p_sha256
  ) then
    raise exception 'Este arquivo já foi enviado para este candidato.' using errcode = '23505';
  end if;

  select r.id into v_current from public.resumes r
  where r.candidate_id = p_candidate_id and r.is_current;

  insert into public.resumes (
    candidate_id, channel, source_reference, uploaded_by, original_filename, mime_type,
    file_size_bytes, file_sha256, storage_provider, storage_key, stored_at, processing_status, is_current
  ) values (
    p_candidate_id, 'upload', 'upload manual', actor,
    left(nullif(trim(coalesce(p_original_filename, '')), ''), 255), v_mime,
    v_size, p_sha256, 'supabase_storage', p_storage_key, now(), 'armazenado', false
  )
  returning id into v_new;

  if v_current is null or coalesce(p_make_current, false) then
    if v_current is not null then
      update public.resumes set is_current = false, superseded_by = v_new where id = v_current;
    end if;
    update public.resumes set is_current = true where id = v_new;
  end if;

  return v_new;
end;
$$;

revoke all on function public.register_resume(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.register_resume(uuid, text, text, text, boolean) to authenticated;
