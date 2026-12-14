-- =============================================================================
-- Testes da Fase 7 (inteligência artificial) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário: admin geral A0; RH R1 (U01); RH R4 (U04).
--   C1 disponível para U01, com currículo; C2 disponível só para U04.
--   Vaga aberta V1 na U01.
-- =============================================================================
begin;
select plan(23);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-0000000007a0', 'f7.admin@teste.invalid'),
  ('00000000-0000-4000-a000-0000000007c1', 'f7.rh.u01@teste.invalid'),
  ('00000000-0000-4000-a000-0000000007c4', 'f7.rh.u04@teste.invalid');

insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-0000000007a0', 'f7.admin@teste.invalid', 'Admin F7 Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-0000000007c1', 'f7.rh.u01@teste.invalid', 'RH U01 F7 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-0000000007c4', 'f7.rh.u04@teste.invalid', 'RH U04 F7 Teste', 'rh', (select id from public.units where code = '04'), true);

insert into public.candidates (id, full_name, email) values
  ('00000000-0000-4000-c000-0000000007c1', 'Candidato Um F7 Teste', 'c1.f7@teste.invalid'),
  ('00000000-0000-4000-c000-0000000007c2', 'Candidato Dois F7 Teste', 'c2.f7@teste.invalid');
insert into public.candidate_units (candidate_id, unit_id, source) values
  ('00000000-0000-4000-c000-0000000007c1', (select id from public.units where code = '01'), 'manual'),
  ('00000000-0000-4000-c000-0000000007c2', (select id from public.units where code = '04'), 'manual');

-- -----------------------------------------------------------------------------
-- Pedido automático de extração
-- -----------------------------------------------------------------------------
insert into public.resumes (id, candidate_id, channel, uploaded_by, original_filename, mime_type, file_size_bytes,
  file_sha256, storage_provider, storage_key, stored_at, processing_status, is_current)
values ('00000000-0000-4000-d000-0000000007d1', '00000000-0000-4000-c000-0000000007c1', 'upload',
  '00000000-0000-4000-a000-0000000007c1', 'cv.pdf',
  'application/pdf', 1000, repeat('a', 64), 'supabase_storage', 'teste/f7.pdf', now(), 'armazenado', true);

select is(
  (select count(*)::int from public.ai_jobs where resume_id = '00000000-0000-4000-d000-0000000007d1' and status = 'pendente'),
  1, 'Currículo vigente armazenado entra na fila de extração');

-- -----------------------------------------------------------------------------
-- RH da U01 pede análises
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007c1","role":"authenticated"}', true);
set local role authenticated;

select is(
  public.request_ai_analysis('extracao', '00000000-0000-4000-d000-0000000007d1'),
  (select id from public.ai_jobs where resume_id = '00000000-0000-4000-d000-0000000007d1'),
  'Pedir de novo enquanto está na fila devolve o mesmo pedido');

select is((select count(*)::int from public.ai_jobs where resume_id = '00000000-0000-4000-d000-0000000007d1'), 1,
  'RH vê o pedido de extração de candidato da unidade');

select throws_ok(
  $$ select public.request_ai_analysis('extracao', gen_random_uuid()) $$,
  '42501', null, 'Pedido para currículo inexistente é recusado');

select throws_ok(
  $$ insert into public.ai_jobs (analysis_type, resume_id) values ('extracao', '00000000-0000-4000-d000-0000000007d1') $$,
  '42501', null, 'Usuário não insere direto na fila');

select throws_ok(
  $$ select * from public.claim_ai_job() $$,
  '42501', null, 'Usuário não retira pedidos da fila');

-- Vaga aberta e candidatura: pede a comparação sozinha.
insert into public.jobs (id, unit_id, title, status, position_id, created_by, required_requirements)
values ('00000000-0000-4000-b000-0000000007b1', private.current_unit_id(), 'Operador de caixa F7', 'aberta',
  (select id from public.job_positions where name = 'Operador(a) de caixa'), '00000000-0000-4000-a000-0000000007c1',
  array['Ensino médio completo']);
insert into public.job_applications (id, job_id, candidate_id, unit_id, created_by)
values ('00000000-0000-4000-f000-0000000007f1', '00000000-0000-4000-b000-0000000007b1',
  '00000000-0000-4000-c000-0000000007c1', private.current_unit_id(), '00000000-0000-4000-a000-0000000007c1');

select is(
  (select count(*)::int from public.ai_jobs where application_id = '00000000-0000-4000-f000-0000000007f1' and status = 'pendente'),
  1, 'Candidato adicionado à vaga entra na fila de comparação');

select is(
  (select unit_id from public.ai_jobs where application_id = '00000000-0000-4000-f000-0000000007f1'),
  (select id from public.units where code = '01'),
  'O pedido de comparação herda a unidade da candidatura');

select is(
  (select requested_by from public.ai_jobs where application_id = '00000000-0000-4000-f000-0000000007f1'),
  '00000000-0000-4000-a000-0000000007c1'::uuid,
  'O pedido automático registra quem adicionou o candidato');

select throws_ok(
  $$ select public.approve_candidate_profile('00000000-0000-4000-c000-0000000007c1', null, '{"competencias":[]}') $$,
  '42501', null, 'RH não aprova o perfil profissional');

-- -----------------------------------------------------------------------------
-- RH da U04 não vê nem pede nada da U01
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007c4","role":"authenticated"}', true);

select is((select count(*)::int from public.ai_jobs
  where resume_id = '00000000-0000-4000-d000-0000000007d1' or application_id = '00000000-0000-4000-f000-0000000007f1'),
  0, 'RH de outra unidade não vê os pedidos');

select throws_ok(
  $$ select public.request_ai_analysis('extracao', '00000000-0000-4000-d000-0000000007d1') $$,
  '42501', null, 'RH de outra unidade não pede extração do currículo');

select throws_ok(
  $$ select public.request_ai_analysis('compatibilidade', '00000000-0000-4000-f000-0000000007f1') $$,
  '42501', null, 'RH de outra unidade não pede comparação da candidatura');

-- -----------------------------------------------------------------------------
-- Serviço de processamento
-- -----------------------------------------------------------------------------
reset role;
set local role service_role;

-- Outros pedidos pendentes do banco (dados de demonstração) ficam para depois
-- deste teste: só os deste teste podem ser retirados agora.
update public.ai_jobs set run_after = now() + interval '1 hour'
where status = 'pendente' and resume_id is distinct from '00000000-0000-4000-d000-0000000007d1'
  and application_id is distinct from '00000000-0000-4000-f000-0000000007f1';
update public.ai_jobs set run_after = now() - interval '1 minute'
where resume_id = '00000000-0000-4000-d000-0000000007d1';

select is(
  (select resume_id from public.claim_ai_job()),
  '00000000-0000-4000-d000-0000000007d1'::uuid,
  'O serviço retira o pedido mais antigo da fila');

select is(
  (select status::text || ':' || attempts from public.ai_jobs where resume_id = '00000000-0000-4000-d000-0000000007d1'),
  'processando:1', 'O pedido retirado fica em processamento, com a tentativa contada');

update public.ai_jobs set started_at = now() - interval '11 minutes'
where resume_id = '00000000-0000-4000-d000-0000000007d1';
perform public.claim_ai_job();
select is(
  (select attempts from public.ai_jobs where resume_id = '00000000-0000-4000-d000-0000000007d1'),
  2, 'Pedido preso há mais de 10 minutos volta para a fila e é retirado de novo');

insert into public.ai_analyses (id, analysis_type, resume_id, status, model, prompt_version, result)
values ('00000000-0000-4000-9000-0000000007e1', 'extracao', '00000000-0000-4000-d000-0000000007d1', 'sucesso',
  'teste/modelo', 'extracao-v1', '{"competencias":[{"valor":"Atendimento","confianca":"encontrado"}]}');
update public.ai_jobs set status = 'concluido', finished_at = now(), analysis_id = '00000000-0000-4000-9000-0000000007e1'
where resume_id = '00000000-0000-4000-d000-0000000007d1';

-- Compatibilidade: resultado visível só à unidade.
insert into public.ai_analyses (id, analysis_type, application_id, status, model, prompt_version, criteria_version, weights, score, result)
values ('00000000-0000-4000-9000-0000000007e2', 'compatibilidade', '00000000-0000-4000-f000-0000000007f1', 'sucesso',
  'teste/modelo', 'compatibilidade-v1', 'v1', '{"experiencia":30}', 72.5, '{}');

-- -----------------------------------------------------------------------------
-- Leitura dos resultados
-- -----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007c1","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.ai_analyses
  where id in ('00000000-0000-4000-9000-0000000007e1', '00000000-0000-4000-9000-0000000007e2')),
  2, 'RH da unidade vê a extração e a comparação');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007c4","role":"authenticated"}', true);
select is((select count(*)::int from public.ai_analyses
  where id in ('00000000-0000-4000-9000-0000000007e1', '00000000-0000-4000-9000-0000000007e2')),
  0, 'RH de outra unidade não vê as análises');

-- -----------------------------------------------------------------------------
-- Admin geral aprova o perfil
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007a0","role":"authenticated"}', true);

select throws_ok(
  $$ select public.approve_candidate_profile('00000000-0000-4000-c000-0000000007c2', '00000000-0000-4000-9000-0000000007e1', '{}') $$,
  '22023', null, 'Análise de outro candidato não serve para aprovar o perfil');

select lives_ok(
  $$ select public.approve_candidate_profile('00000000-0000-4000-c000-0000000007c1', '00000000-0000-4000-9000-0000000007e1',
       '{"competencias":["Atendimento ao cliente"]}') $$,
  'Admin geral aprova o perfil a partir da extração');

select is(
  (select reviewed_by from public.candidate_profiles where candidate_id = '00000000-0000-4000-c000-0000000007c1'),
  '00000000-0000-4000-a000-0000000007a0'::uuid, 'O perfil registra quem aprovou');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000007c1","role":"authenticated"}', true);
select is(
  (select data -> 'competencias' ->> 0 from public.candidate_profiles where candidate_id = '00000000-0000-4000-c000-0000000007c1'),
  'Atendimento ao cliente', 'RH da unidade lê o perfil aprovado');

select throws_ok(
  $$ update public.candidate_profiles set data = '{}' where candidate_id = '00000000-0000-4000-c000-0000000007c1' $$,
  '42501', null, 'RH não altera o perfil direto na tabela');

select * from finish();
rollback;
