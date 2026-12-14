-- =============================================================================
-- Testes de isolamento e permissões (RLS) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
-- As contagens se limitam aos dados deste teste (e-mails @teste.invalid, vagas "(teste)"), para não
-- depender dos dados de demonstração que existam no banco.
--
-- Cenário:
--   Unidade 01: admin da unidade (U1), RH (R1), RH (R1B), RH inativo (RX)
--   Unidade 04: RH (R4)
--   Admin geral: A0
--   Candidatos: C1 (disponível para 01 e 04), C2 (só 04), C3 (nenhuma)
-- =============================================================================
begin;
select plan(31);

-- -----------------------------------------------------------------------------
-- Dados fictícios (como postgres)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-000000000a00', 'admin.geral@teste.invalid'),
  ('00000000-0000-4000-a000-000000000b01', 'admin.u01@teste.invalid'),
  ('00000000-0000-4000-a000-000000000c01', 'rh1.u01@teste.invalid'),
  ('00000000-0000-4000-a000-000000000c02', 'rh2.u01@teste.invalid'),
  ('00000000-0000-4000-a000-000000000c09', 'inativo.u01@teste.invalid'),
  ('00000000-0000-4000-a000-000000000c04', 'rh.u04@teste.invalid');

insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-000000000a00', 'admin.geral@teste.invalid', 'Admin Geral Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-000000000b01', 'admin.u01@teste.invalid', 'Admin U01 Teste', 'admin_unidade', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-000000000c01', 'rh1.u01@teste.invalid', 'RH1 U01 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-000000000c02', 'rh2.u01@teste.invalid', 'RH2 U01 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-000000000c09', 'inativo.u01@teste.invalid', 'Inativo U01 Teste', 'rh', (select id from public.units where code = '01'), false),
  ('00000000-0000-4000-a000-000000000c04', 'rh.u04@teste.invalid', 'RH U04 Teste', 'rh', (select id from public.units where code = '04'), true);

insert into public.candidates (id, full_name, email) values
  ('00000000-0000-4000-c000-0000000000c1', 'Candidato Um Teste', 'c1@teste.invalid'),
  ('00000000-0000-4000-c000-0000000000c2', 'Candidato Dois Teste', 'c2@teste.invalid'),
  ('00000000-0000-4000-c000-0000000000c3', 'Candidato Tres Teste', 'c3@teste.invalid');

insert into public.candidate_units (candidate_id, unit_id, source) values
  ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '01'), 'regiao'),
  ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '04'), 'regiao'),
  ('00000000-0000-4000-c000-0000000000c2', (select id from public.units where code = '04'), 'manual');

-- Desde a Fase 6, vaga aberta exige cargo da lista padronizada (D-44).
insert into public.jobs (id, unit_id, title, status, position_id) values
  ('00000000-0000-4000-b000-000000000001', (select id from public.units where code = '01'), 'Operador de caixa (teste)', 'aberta',
   (select id from public.job_positions where name = 'Operador(a) de caixa')),
  ('00000000-0000-4000-b000-000000000004', (select id from public.units where code = '04'), 'Repositor (teste)', 'aberta',
   (select id from public.job_positions where name = 'Repositor(a)'));

insert into public.job_applications (id, job_id, candidate_id, unit_id, stage_id) values
  ('00000000-0000-4000-d000-0000000000a1', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-0000000000c1',
   (select id from public.units where code = '01'), (select id from public.recruitment_stages where unit_id is null and name = 'Triagem')),
  ('00000000-0000-4000-d000-0000000000a4', '00000000-0000-4000-b000-000000000004', '00000000-0000-4000-c000-0000000000c1',
   (select id from public.units where code = '04'), null);

insert into public.candidate_notes (candidate_id, unit_id, kind, body, author_id) values
  ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '01'), 'observacao', 'Observação U01 (teste)', '00000000-0000-4000-a000-000000000c01'),
  ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '01'), 'anotacao_privada', 'Anotação privada R1 (teste)', '00000000-0000-4000-a000-000000000c01'),
  ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '04'), 'observacao', 'Observação U04 (teste)', '00000000-0000-4000-a000-000000000c04');

-- Integridade (como postgres)
select is(
  (select count(*)::int from public.application_stage_history
    where application_id = '00000000-0000-4000-d000-0000000000a1'),
  1, 'Histórico de etapa é gravado ao criar candidatura com etapa');

select throws_ok(
  $$ insert into public.job_applications (job_id, candidate_id, unit_id)
     values ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-0000000000c3',
             (select id from public.units where code = '01')) $$,
  '42501', null, 'Candidatura exige candidato disponível para a unidade da vaga');

-- -----------------------------------------------------------------------------
-- RH da unidade 01 (R1)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.units), 1, 'R1 vê apenas a própria unidade');
select is((select count(*)::int from public.jobs where title like '%(teste)'), 1, 'R1 vê apenas vagas da unidade 01');
select is((select count(*)::int from public.candidates where email like '%@teste.invalid'), 1, 'R1 vê apenas o candidato disponibilizado (C1)');
select is((select count(*)::int from public.candidates where id = '00000000-0000-4000-c000-0000000000c2'),
  0, 'R1 não vê candidato disponível só para a unidade 04');
select is((select count(*)::int from public.candidate_notes where candidate_id::text like '00000000-0000-4000-c000-%'), 2,
  'R1 vê a observação da unidade e a própria anotação privada, não as da unidade 04');
select is((select count(*)::int from public.job_applications where candidate_id::text like '00000000-0000-4000-c000-%'), 1, 'R1 vê apenas candidaturas da unidade 01');
select is((select count(*)::int from public.audit_logs), 0, 'R1 não lê auditoria');

select throws_ok(
  $$ insert into public.jobs (unit_id, title, created_by)
     values ((select id from public.units where code = '04'), 'Vaga indevida', '00000000-0000-4000-a000-000000000c01') $$,
  '42501', null, 'R1 não cria vaga em outra unidade');

select lives_ok(
  $$ insert into public.jobs (unit_id, title, created_by)
     values ((select private.current_unit_id()), 'Açougueiro (teste)', '00000000-0000-4000-a000-000000000c01') $$,
  'R1 cria vaga na própria unidade');

-- Desde a Fase 5 o UPDATE é concedido por coluna e o RLS libera só o admin geral (D-40):
-- a tentativa do RH não altera nenhuma linha.
update public.candidates set full_name = 'Alterado';
select is((select full_name from public.candidates where id = '00000000-0000-4000-c000-0000000000c1'), 'Candidato Um Teste',
  'R1 não altera o cadastro central do candidato (somente leitura)');

select throws_ok(
  $$ insert into public.candidate_notes (candidate_id, unit_id, kind, body, author_id)
     values ('00000000-0000-4000-c000-0000000000c1', (select id from public.units where code = '04'),
             'observacao', 'Nota indevida', '00000000-0000-4000-a000-000000000c01') $$,
  '42501', null, 'R1 não registra observação em outra unidade');

update public.profiles set role = 'admin_geral', unit_id = null
  where id = '00000000-0000-4000-a000-000000000c01';

-- -----------------------------------------------------------------------------
-- Segundo RH da unidade 01 (R1B)
-- -----------------------------------------------------------------------------
reset role;
select is((select role::text from public.profiles where id = '00000000-0000-4000-a000-000000000c01'),
  'rh', 'R1 não altera o próprio papel');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c02","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.candidate_notes where candidate_id::text like '00000000-0000-4000-c000-%'), 1,
  'R1B vê a observação da unidade, mas não a anotação privada de R1');

-- -----------------------------------------------------------------------------
-- RH da unidade 04 (R4): mesmo candidato C1, processo independente
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c04","role":"authenticated"}', true);

select is((select count(*)::int from public.candidates where email like '%@teste.invalid'), 2, 'R4 vê C1 e C2');
select is((select count(*)::int from public.candidate_notes where candidate_id::text like '00000000-0000-4000-c000-%'), 1, 'R4 vê apenas a observação da unidade 04');
select is((select count(*)::int from public.job_applications where candidate_id::text like '00000000-0000-4000-c000-%'), 1, 'R4 vê apenas a candidatura da unidade 04');
select is((select count(*)::int from public.application_stage_history
    where application_id = '00000000-0000-4000-d000-0000000000a1'), 0,
  'R4 não vê o histórico de movimentação da unidade 01');

-- -----------------------------------------------------------------------------
-- Admin da unidade 01 (U1)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b01","role":"authenticated"}', true);

update public.profiles set active = false where id = '00000000-0000-4000-a000-000000000c02';
update public.profiles set active = false where id = '00000000-0000-4000-a000-000000000c04';

select throws_ok(
  $$ update public.profiles set role = 'admin_unidade'
     where id = '00000000-0000-4000-a000-000000000c01' $$,
  '42501', null, 'U1 não promove RH a admin');

-- Independe de outros perfis existentes no banco (ex.: dados fictícios de demonstração da U01).
select is(
  (select format('%s de outras unidades; %s da U01 do teste',
            count(*) filter (where unit_id is distinct from (select id from public.units where code = '01')),
            count(*) filter (where id in ('00000000-0000-4000-a000-000000000b01', '00000000-0000-4000-a000-000000000c01',
                                          '00000000-0000-4000-a000-000000000c02', '00000000-0000-4000-a000-000000000c09')))
     from public.profiles),
  '0 de outras unidades; 4 da U01 do teste',
  'U1 vê os perfis da própria unidade, não os de outras');

reset role;
select is((select active from public.profiles where id = '00000000-0000-4000-a000-000000000c02'),
  false, 'U1 desativa RH da própria unidade');
select is((select active from public.profiles where id = '00000000-0000-4000-a000-000000000c04'),
  true, 'U1 não desativa RH de outra unidade');

-- -----------------------------------------------------------------------------
-- Usuário inativo (RX) e RH desativado (R1B): sem acesso
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c09","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.jobs where title like '%(teste)'), 0, 'Usuário inativo não vê dados');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c02","role":"authenticated"}', true);
select is((select count(*)::int from public.candidates where email like '%@teste.invalid'), 0, 'RH desativado perde o acesso imediatamente');

-- -----------------------------------------------------------------------------
-- Admin geral (A0)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000a00","role":"authenticated"}', true);

select is((select count(*)::int from public.jobs where title like '%(teste)'), 3, 'Admin geral vê vagas de todas as unidades');
select is((select count(*)::int from public.candidate_notes where candidate_id::text like '00000000-0000-4000-c000-%'), 3, 'Admin geral vê todas as anotações, inclusive privadas');
select ok((select count(*) from public.audit_logs) > 0, 'Admin geral lê a auditoria');

-- -----------------------------------------------------------------------------
-- Visitante sem login (anon)
-- -----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select 1 from public.candidates $$, '42501', null,
  'Visitante sem login não acessa candidatos');

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------
reset role;
select throws_ok($$ delete from public.audit_logs $$, '42501', null,
  'Registros de auditoria não podem ser apagados');
select is(
  (select count(*)::int from public.audit_logs where table_name = 'candidates' and new_data is not null),
  0, 'Auditoria de candidatos não guarda dados pessoais');

select * from finish();
rollback;
