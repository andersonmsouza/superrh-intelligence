-- =============================================================================
-- Testes da Fase 8 (recebimento automático) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário: admin geral A0; RH R1 (U01). Candidato existente C1 (e-mail c1.f8@teste.invalid)
-- com currículo vigente. Mensagens de e-mail fictícias chegam pelo serviço (service_role).
-- =============================================================================
begin;
select plan(39);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-0000000008a0', 'f8.admin@teste.invalid'),
  ('00000000-0000-4000-a000-0000000008c1', 'f8.rh.u01@teste.invalid');
insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-0000000008a0', 'f8.admin@teste.invalid', 'Admin F8 Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-0000000008c1', 'f8.rh.u01@teste.invalid', 'RH U01 F8 Teste', 'rh', (select id from public.units where code = '01'), true);

insert into public.candidates (id, full_name, email) values
  ('00000000-0000-4000-c000-0000000008c1', 'Candidato Um F8 Teste', 'c1.f8@teste.invalid');
insert into public.resumes (id, candidate_id, channel, uploaded_by, original_filename, mime_type, file_size_bytes,
  file_sha256, storage_provider, storage_key, stored_at, processing_status, is_current)
values ('00000000-0000-4000-d000-0000000008d0', '00000000-0000-4000-c000-0000000008c1', 'upload',
  '00000000-0000-4000-a000-0000000008a0', 'antigo.pdf', 'application/pdf', 1000, repeat('0', 64),
  'supabase_storage', '00000000-0000-4000-c000-0000000008c1/antigo.pdf', now(), 'analisado', true);

-- -----------------------------------------------------------------------------
-- Usuários não chamam as funções do serviço
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000008a0","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.register_inbound_message('email', 'x', 'a@b.c', null, now(), 0) $$,
  '42501', null, 'Nem o admin geral registra recebimentos direto');
select throws_ok(
  $$ select * from public.link_inbound_resume(gen_random_uuid(), null, null, null, null, null) $$,
  '42501', null, 'Usuário não liga currículos a candidatos');
reset role;

-- -----------------------------------------------------------------------------
-- Serviço registra mensagens e anexos
-- -----------------------------------------------------------------------------
set local role service_role;

create temp table m1 on commit drop as
  select * from public.register_inbound_message('email', '<msg-1@teste.invalid>', 'Maria F8 <maria.f8@teste.invalid>',
    'Currículo   para vaga', now(), 2);
select is((select already_received from m1), false, 'Mensagem nova é registrada');
select is((select subject from public.inbound_messages where id = (select message_id from m1)), 'Currículo para vaga',
  'Assunto tem espaços normalizados');
select is(
  (select message_id from public.register_inbound_message('email', '<msg-1@teste.invalid>', 'x', null, now(), 2)),
  (select message_id from m1), 'Reenvio da mesma mensagem devolve o registro existente');
select is(
  (select already_received from public.register_inbound_message('email', '<msg-1@teste.invalid>', 'x', null, now(), 2)),
  true, 'Reenvio é marcado como já recebido');
select throws_ok(
  $$ select * from public.register_inbound_message('upload', 'y', null, null, now(), 0) $$,
  '22023', null, 'Upload não é canal automático');

-- Anexo 0: PDF novo, armazenado → entra na fila de leitura mesmo sem candidato.
create temp table r1 on commit drop as
  select * from public.register_inbound_resume((select message_id from m1), 0, 'curriculo.pdf', 'application/pdf', 2000,
    repeat('1', 64), 'entrada/f8-1.pdf', 'armazenado', null);
select is((select outcome from r1), 'registrado', 'Anexo aceito é registrado');
select is(
  (select processing_status::text || '|' || channel::text || '|' || coalesce(source_reference, '') from public.resumes where id = (select resume_id from r1)),
  'armazenado|email|Maria F8 <maria.f8@teste.invalid>', 'Currículo guarda canal, origem e situação');
select is(
  (select count(*)::int from public.ai_jobs where resume_id = (select resume_id from r1) and status = 'pendente'),
  1, 'Currículo recebido sem candidato entra na fila de leitura');
select is(
  (select outcome from public.register_inbound_resume((select message_id from m1), 0, 'curriculo.pdf', 'application/pdf', 2000,
    repeat('1', 64), 'entrada/f8-1b.pdf', 'armazenado', null)),
  'ja_registrado', 'Mesmo anexo da mesma mensagem não é registrado duas vezes');

-- Anexo 1: formato não aceito.
select is(
  (select outcome from public.register_inbound_resume((select message_id from m1), 1, 'foto.gif', null, 500,
    null, null, 'rejeitado', 'Formato não aceito.')),
  'rejeitado', 'Formato não aceito fica rejeitado');
select is(
  (select error_message from public.document_processing dp join public.resumes r on r.id = dp.resume_id
   where r.inbound_message_id = (select message_id from m1) and r.attachment_index = 1),
  'Formato não aceito.', 'O motivo da rejeição fica registrado');
select throws_ok(
  $$ select * from public.register_inbound_resume((select message_id from m1), 2, 'x.pdf', 'application/pdf', 10,
       repeat('2', 64), '00000000-0000-4000-c000-0000000008c1/x.pdf', 'armazenado', null) $$,
  '22023', null, 'Arquivo recebido só entra pela pasta entrada/');

-- Mensagem sem anexo.
create temp table m2 on commit drop as
  select * from public.register_inbound_message('email', '<msg-2@teste.invalid>', 'joao@teste.invalid', 'Oi', now(), 0);
select is(
  (select outcome from public.register_inbound_resume((select message_id from m2), 0, null, null, null, null, null,
    'sem_documento', 'Mensagem sem anexo.')),
  'sem_documento', 'Mensagem sem anexo fica para revisão manual');

-- Arquivo idêntico a um já recebido: descartado sem nova leitura.
create temp table m3 on commit drop as
  select * from public.register_inbound_message('email', '<msg-3@teste.invalid>', 'outra@teste.invalid', null, now(), 1);
create temp table r3 on commit drop as
  select * from public.register_inbound_resume((select message_id from m3), 0, 'de-novo.pdf', 'application/pdf', 2000,
    repeat('1', 64), 'entrada/f8-3.pdf', 'armazenado', null);
select is((select outcome from r3), 'duplicado', 'Arquivo idêntico é marcado como duplicado');
select is(
  (select processing_status::text || '|' || coalesce(storage_key, 'sem chave') from public.resumes where id = (select resume_id from r3)),
  'rejeitado|sem chave', 'Duplicado não guarda o arquivo de novo');
select is((select count(*)::int from public.ai_jobs where resume_id = (select resume_id from r3)), 0,
  'Duplicado não vai para a leitura');
select ok((select attention_resolved_at is not null from public.resumes where id = (select resume_id from r3)),
  'Duplicado não fica como pendência');
select ok((select attention_resolved_at is null from public.resumes r
           where r.inbound_message_id = (select message_id from m1) and r.attachment_index = 1),
  'Formato rejeitado continua pendente para o admin');

-- -----------------------------------------------------------------------------
-- Ligação ao candidato depois da leitura (D-53)
-- -----------------------------------------------------------------------------
-- Sem e-mail no currículo: usa o do remetente; e-mail novo cria o candidato.
create temp table l1 on commit drop as
  select * from public.link_inbound_resume((select resume_id from r1), 'Maria F8 Teste', null, '(61) 99999-0801',
    'Samambaia', 'Operadora de caixa');
select is((select outcome from l1), 'novo', 'E-mail novo cria o candidato');
select is(
  (select email || '|' || registered_channel::text || '|' || coalesce(desired_position, '') from public.candidates where id = (select candidate_id from l1)),
  'maria.f8@teste.invalid|email|Operadora de caixa', 'Candidato criado com o e-mail do remetente e o canal de origem');
select is(
  (select final_key from l1),
  (select candidate_id from l1)::text || '/' || (select resume_id from r1)::text || '.pdf',
  'Chave definitiva fica na pasta do candidato');
select is(
  (select is_current from public.resumes where id = (select resume_id from r1)), true,
  'Currículo recebido vira o vigente');
select is(
  (select outcome from public.link_inbound_resume((select resume_id from r1), 'x', null, null, null, null)),
  'ja_ligado', 'Ligar de novo não cria outro candidato');

-- E-mail do currículo já cadastrado: vai para o candidato existente e vira o vigente.
create temp table m4 on commit drop as
  select * from public.register_inbound_message('email', '<msg-4@teste.invalid>', 'qualquer@teste.invalid', null, now(), 1);
create temp table r4 on commit drop as
  select * from public.register_inbound_resume((select message_id from m4), 0, 'novo.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 3000,
    repeat('4', 64), 'entrada/f8-4.docx', 'armazenado', null);
select is(
  (select outcome from public.link_inbound_resume((select resume_id from r4), 'Outro Nome', ' C1.F8@teste.invalid ', null, null, null)),
  'existente', 'E-mail já cadastrado liga ao candidato existente');
select is(
  (select string_agg(id::text || ':' || is_current::text, ',' order by is_current) from public.resumes
   where candidate_id = '00000000-0000-4000-c000-0000000008c1'),
  '00000000-0000-4000-d000-0000000008d0:false,' || (select resume_id from r4)::text || ':true',
  'O novo vira o vigente e o anterior fica no histórico');
select is(
  (select full_name from public.candidates where id = '00000000-0000-4000-c000-0000000008c1'),
  'Candidato Um F8 Teste', 'Dados centrais do candidato existente não mudam');

-- Sem nome, e-mail nem telefone: não cria candidato.
create temp table m5 on commit drop as
  select * from public.register_inbound_message('whatsapp', 'wa-5', null, null, now(), 1);
create temp table r5 on commit drop as
  select * from public.register_inbound_resume((select message_id from m5), 0, 'foto.jpg', 'image/jpeg', 3000,
    repeat('5', 64), 'entrada/f8-5.jpg', 'armazenado', null);
select is(
  (select outcome from public.link_inbound_resume((select resume_id from r5), null, null, null, null, null)),
  'sem_identificacao', 'Sem nome, e-mail e telefone, o currículo vai para revisão manual');

-- Formulário de envio (D-68): o remetente é a própria caixa da rede.
create temp table m6 on commit drop as
  select * from public.register_inbound_message('email', '<form-6@teste.invalid>', 'Caixa da Rede <caixa.rede@teste.invalid>',
    '[Formulário SuperRH] Pedro F8 — Samambaia', now(), 1,
    '{"nome":"  Pedro   F8 Teste ","telefone":"(61) 98888-0806","regiao":"Samambaia","consentimento":true}'::jsonb);
select is((select form_data ->> 'regiao' from public.inbound_messages where id = (select message_id from m6)), 'Samambaia',
  'Dados do formulário ficam com a mensagem');
create temp table r6 on commit drop as
  select * from public.register_inbound_resume((select message_id from m6), 0, 'cv.pdf', 'application/pdf', 3000,
    repeat('6', 64), 'entrada/f8-6.pdf', 'armazenado', null);
select is(
  (select outcome from public.link_inbound_resume((select resume_id from r6), 'Nome Lido Pela IA', null, null, 'Gama', null)),
  'novo', 'Formulário sem e-mail no currículo cria candidato novo');
select is(
  (select c.full_name || '|' || c.phone || '|' || c.region_declared || '|' || c.region_status::text
   from public.candidates c join public.resumes r on r.candidate_id = c.id where r.id = (select resume_id from r6)),
  'Pedro F8 Teste|(61) 98888-0806|Samambaia|identificada',
  'Nome, telefone e região do formulário valem mais que a leitura da IA');
select is(
  (select c.email from public.candidates c join public.resumes r on r.candidate_id = c.id where r.id = (select resume_id from r6)),
  null, 'O e-mail da caixa da rede (remetente) não vira e-mail do candidato');

-- Formulário com e-mail no currículo: liga ao candidato existente normalmente.
create temp table m7 on commit drop as
  select * from public.register_inbound_message('email', '<form-7@teste.invalid>', 'caixa.rede@teste.invalid', null, now(), 1,
    '{"nome":"Candidato Um","telefone":"61 97777-0807","regiao":"Ceilândia"}'::jsonb);
create temp table r7 on commit drop as
  select * from public.register_inbound_resume((select message_id from m7), 0, 'cv2.pdf', 'application/pdf', 3000,
    repeat('7', 64), 'entrada/f8-7.pdf', 'armazenado', null);
select is(
  (select outcome from public.link_inbound_resume((select resume_id from r7), null, 'c1.f8@teste.invalid', null, null, null)),
  'existente', 'Formulário com e-mail já cadastrado no currículo liga ao candidato existente');

-- Dados do formulário que não são objeto são ignorados.
select is(
  (select form_data from public.inbound_messages where id =
    (select message_id from public.register_inbound_message('email', '<form-8@teste.invalid>', null, null, now(), 0, '"texto"'::jsonb))),
  null, 'Formulário inválido não é gravado');
reset role;

-- -----------------------------------------------------------------------------
-- Visibilidade e resolução de pendências
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000008c1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.inbound_messages where external_id like '<msg-%@teste.invalid>'), 0,
  'RH não vê as mensagens recebidas');
select throws_ok(
  format($$ select public.resolve_inbound_attention(%L) $$,
    (select r.id from public.resumes r join public.inbound_messages m on m.id = r.inbound_message_id
     where m.external_id = '<msg-2@teste.invalid>')),
  '42501', null, 'RH não resolve pendências de recebimento');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000008a0","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.inbound_messages where external_id like '<msg-%@teste.invalid>'), 4,
  'Admin geral vê as mensagens recebidas');
select lives_ok(
  format($$ select public.resolve_inbound_attention(%L) $$,
    (select r.id from public.resumes r join public.inbound_messages m on m.id = r.inbound_message_id
     where m.external_id = '<msg-2@teste.invalid>')),
  'Admin geral marca a pendência como resolvida');
reset role;

select * from finish();
rollback;
