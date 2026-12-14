-- =============================================================================
-- Testes da Fase 9 (recrutamento e indicadores) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário: admin geral A0; responsável P1 (U01); RH R1 (U01); RH R4 (U04).
--   C1 disponível para U01; vaga J1 aberta na U01 com a candidatura de C1.
-- =============================================================================
begin;
select plan(53);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-0000000009a0', 'f9.admin@teste.invalid'),
  ('00000000-0000-4000-a000-0000000009b1', 'f9.resp.u01@teste.invalid'),
  ('00000000-0000-4000-a000-0000000009c1', 'f9.rh.u01@teste.invalid'),
  ('00000000-0000-4000-a000-0000000009c4', 'f9.rh.u04@teste.invalid'),
  ('00000000-0000-4000-a000-0000000009c2', 'f9.rh2.u01@teste.invalid');

insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-0000000009a0', 'f9.admin@teste.invalid', 'Admin F9 Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-0000000009b1', 'f9.resp.u01@teste.invalid', 'Responsável U01 F9 Teste', 'admin_unidade', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-0000000009c1', 'f9.rh.u01@teste.invalid', 'RH U01 F9 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-0000000009c4', 'f9.rh.u04@teste.invalid', 'RH U04 F9 Teste', 'rh', (select id from public.units where code = '04'), true),
  ('00000000-0000-4000-a000-0000000009c2', 'f9.rh2.u01@teste.invalid', 'RH 2 U01 F9 Teste', 'rh', (select id from public.units where code = '01'), true);

insert into public.candidates (id, full_name, email) values
  ('00000000-0000-4000-c000-0000000009c1', 'Candidato Um F9 Teste', 'c1.f9@teste.invalid');
insert into public.candidate_units (candidate_id, unit_id, source) values
  ('00000000-0000-4000-c000-0000000009c1', (select id from public.units where code = '01'), 'manual');

insert into public.recruitment_stages (id, unit_id, name, position) values
  ('00000000-0000-4000-d000-0000000009d4', (select id from public.units where code = '04'), 'Etapa da U04 F9', 15);

-- -----------------------------------------------------------------------------
-- RH da U01: movimentação (D-55)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009c1","role":"authenticated"}', true);
set local role authenticated;

insert into public.jobs (id, unit_id, title, status, position_id, created_by)
values ('00000000-0000-4000-b000-0000000009a1', private.current_unit_id(), 'Repositor F9', 'aberta',
        (select id from public.job_positions where name = 'Repositor(a)'), '00000000-0000-4000-a000-0000000009c1');
insert into public.job_applications (id, job_id, candidate_id, unit_id)
values ('00000000-0000-4000-f000-0000000009f1', '00000000-0000-4000-b000-0000000009a1',
        '00000000-0000-4000-c000-0000000009c1', private.current_unit_id());

select lives_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Entrevista')) $$,
  'RH move a candidatura para Entrevista');

select is(
  (select s.name from public.application_stage_history h join public.recruitment_stages s on s.id = h.from_stage_id
   where h.application_id = '00000000-0000-4000-f000-0000000009f1' and h.changed_by = '00000000-0000-4000-a000-0000000009c1'
   order by h.changed_at desc, h.id limit 1),
  'Triagem', 'Histórico guarda a etapa de origem e quem moveu');

select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Reprovado')) $$,
  '23514', null, 'Reprovar exige motivo');

select throws_ok(
  $$ update public.job_applications set stage_id = (select id from public.recruitment_stages where unit_id is null and name = 'Desistente')
     where id = '00000000-0000-4000-f000-0000000009f1' $$,
  '23514', null, 'Atualização direta também exige motivo para desistência');

select lives_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Reprovado'), '  Sem disponibilidade aos domingos  ') $$,
  'Reprovar com motivo');

select is(
  (select reason from public.application_stage_history
   where application_id = '00000000-0000-4000-f000-0000000009f1' and reason is not null),
  'Sem disponibilidade aos domingos', 'Motivo gravado no histórico, sem espaços sobrando');

select lives_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Entrevista')) $$,
  'Voltar uma etapa é permitido');

select is(
  (select count(*)::int from public.application_stage_history where application_id = '00000000-0000-4000-f000-0000000009f1'),
  4, 'Cada movimentação fica no histórico (entrada + 3)');

update public.jobs set status = 'pausada' where id = '00000000-0000-4000-b000-0000000009a1';
select lives_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Triagem')) $$,
  'Vaga pausada ainda permite mover');
update public.jobs set status = 'aberta' where id = '00000000-0000-4000-b000-0000000009a1';

select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1', '00000000-0000-4000-d000-0000000009d4') $$,
  '23514', null, 'Etapa de outra unidade não serve');

select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Desistente'), repeat('x', 501)) $$,
  '22001', null, 'Motivo tem limite de tamanho');

-- -----------------------------------------------------------------------------
-- Etapas da unidade (D-56)
-- -----------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.recruitment_stages (unit_id, name, position) values (private.current_unit_id(), 'Etapa do RH F9', 15) $$,
  '42501', null, 'RH não cria etapa');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009b1","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.recruitment_stages (id, unit_id, name, position)
     values ('00000000-0000-4000-d000-0000000009d1', private.current_unit_id(), 'Teste prático F9', 15) $$,
  'Responsável cria etapa extra da unidade');

select throws_ok(
  $$ insert into public.recruitment_stages (unit_id, name, position, outcome) values (private.current_unit_id(), 'Contratado F9', 95, 'aprovado') $$,
  '23514', null, 'Etapa da unidade é sempre em andamento');

select throws_ok(
  $$ insert into public.recruitment_stages (unit_id, name, position) values (private.current_unit_id(), ' triagem ', 16) $$,
  '23505', null, 'Etapa da unidade não repete o nome de uma etapa padrão');

select throws_ok(
  $$ insert into public.recruitment_stages (unit_id, name, position) values ((select id from public.units where code = '04'), 'Outra unidade F9', 15) $$,
  '42501', null, 'Responsável não cria etapa em outra unidade');

update public.recruitment_stages set name = 'Triagem alterada F9' where unit_id is null and name = 'Triagem';
select is((select count(*)::int from public.recruitment_stages where name = 'Triagem alterada F9'), 0,
  'Responsável não altera etapa padrão');

select lives_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1', '00000000-0000-4000-d000-0000000009d1') $$,
  'Candidatura vai para a etapa extra da unidade');

-- D-63: retirado da unidade, o candidato continua visível enquanto o processo está em andamento.
reset role;
update public.candidate_units set status = 'revogado', revoked_at = now()
  where candidate_id = '00000000-0000-4000-c000-0000000009c1' and unit_id = (select id from public.units where code = '01');
set local role authenticated;
select is((select count(*)::int from public.candidates where id = '00000000-0000-4000-c000-0000000009c1'), 1,
  'Candidato retirado da unidade continua visível durante o processo (D-63)');
reset role;
update public.candidate_units set status = 'ativo', revoked_at = null
  where candidate_id = '00000000-0000-4000-c000-0000000009c1' and unit_id = (select id from public.units where code = '01');
set local role authenticated;

select lives_ok(
  $$ insert into public.recruitment_stages (id, unit_id, name, position, active)
     values ('00000000-0000-4000-d000-0000000009d2', private.current_unit_id(), 'Dinâmica F9', 16, false) $$,
  'Responsável cria etapa extra já desativada');

select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1', '00000000-0000-4000-d000-0000000009d2') $$,
  '23514', 'Esta etapa está desativada. Escolha outra.', 'Etapa desativada não recebe candidaturas (Fase 10)');

-- -----------------------------------------------------------------------------
-- Admin geral: etapas padrão (D-56)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009a0","role":"authenticated"}', true);

select lives_ok(
  $$ update public.recruitment_stages set name = 'Entrevista com o gestor F9', position = 25 where unit_id is null and name = 'Entrevista' $$,
  'Admin geral renomeia e reordena etapa padrão');

select throws_ok(
  $$ update public.recruitment_stages set outcome = 'aprovado' where unit_id is null and name = 'Triagem' $$,
  '23514', null, 'O resultado de uma etapa não muda');

select throws_ok(
  $$ update public.recruitment_stages set active = false where unit_id is null and outcome = 'aprovado' $$,
  '23514', null, 'Sobra ao menos uma etapa ativa de cada resultado');

-- -----------------------------------------------------------------------------
-- Entrevistas e avaliações (D-58), como RH da U01
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009c1","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.interviews (id, application_id, unit_id, scheduled_at, interviewer_id, created_by)
     values ('00000000-0000-4000-e000-0000000009e1', '00000000-0000-4000-f000-0000000009f1', private.current_unit_id(),
             now() + interval '1 day', '00000000-0000-4000-a000-0000000009c1', '00000000-0000-4000-a000-0000000009c1') $$,
  'RH marca uma entrevista');

select throws_ok(
  $$ insert into public.interviews (application_id, unit_id, created_by)
     values ('00000000-0000-4000-f000-0000000009f1', private.current_unit_id(), '00000000-0000-4000-a000-0000000009c1') $$,
  '23514', null, 'Entrevista marcada precisa de data');

select throws_ok(
  $$ insert into public.interviews (application_id, unit_id, scheduled_at, interviewer_id, created_by)
     values ('00000000-0000-4000-f000-0000000009f1', private.current_unit_id(), now(),
             '00000000-0000-4000-a000-0000000009c4', '00000000-0000-4000-a000-0000000009c1') $$,
  '23514', null, 'Entrevistador de outra unidade não serve');

select throws_ok(
  $$ update public.interviews set status = 'realizada' where id = '00000000-0000-4000-e000-0000000009e1' $$,
  '23514', null, 'Entrevista realizada precisa da data em que aconteceu');

select lives_ok(
  $$ update public.interviews set status = 'realizada', conducted_at = now(), summary = 'Boa comunicação (fictício).'
     where id = '00000000-0000-4000-e000-0000000009e1' $$,
  'RH registra a entrevista realizada');

-- Entrevistador desativado depois de escolhido: a entrevista continua editável (Fase 10).
select lives_ok(
  $$ insert into public.interviews (id, application_id, unit_id, scheduled_at, interviewer_id, created_by)
     values ('00000000-0000-4000-e000-0000000009e2', '00000000-0000-4000-f000-0000000009f1', private.current_unit_id(),
             now() + interval '2 days', '00000000-0000-4000-a000-0000000009c2', '00000000-0000-4000-a000-0000000009c1') $$,
  'RH marca entrevista com outra pessoa da equipe');

reset role;
update public.profiles set active = false where id = '00000000-0000-4000-a000-0000000009c2';
set local role authenticated;

select lives_ok(
  $$ update public.interviews set status = 'realizada', conducted_at = now()
     where id = '00000000-0000-4000-e000-0000000009e2' $$,
  'Entrevista com entrevistador desativado continua editável');

select throws_ok(
  $$ insert into public.interviews (application_id, unit_id, scheduled_at, interviewer_id, created_by)
     values ('00000000-0000-4000-f000-0000000009f1', private.current_unit_id(), now(),
             '00000000-0000-4000-a000-0000000009c2', '00000000-0000-4000-a000-0000000009c1') $$,
  '23514', null, 'Entrevistador desativado não é escolhido de novo');

select throws_ok(
  $$ insert into public.candidate_notes (candidate_id, unit_id, application_id, kind, body, author_id)
     values ('00000000-0000-4000-c000-0000000009c1', private.current_unit_id(), '00000000-0000-4000-f000-0000000009f1',
             'avaliacao', 'Sem nota', '00000000-0000-4000-a000-0000000009c1') $$,
  '23514', null, 'Avaliação exige nota');

select lives_ok(
  $$ insert into public.candidate_notes (candidate_id, unit_id, application_id, kind, body, rating, author_id)
     values ('00000000-0000-4000-c000-0000000009c1', private.current_unit_id(), '00000000-0000-4000-f000-0000000009f1',
             'avaliacao', 'Atende bem o público (fictício).', 4, '00000000-0000-4000-a000-0000000009c1') $$,
  'RH avalia a candidatura com nota');

select throws_ok(
  $$ insert into public.candidate_notes (candidate_id, unit_id, kind, body, rating, author_id)
     values ('00000000-0000-4000-c000-0000000009c1', private.current_unit_id(), 'observacao', 'Com nota', 3,
             '00000000-0000-4000-a000-0000000009c1') $$,
  '23514', null, 'Observação não leva nota');

-- -----------------------------------------------------------------------------
-- Indicadores (D-57): só as vagas criadas nesta transação (p_since = now())
-- -----------------------------------------------------------------------------
select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) ->> 'candidaturas')::int, 1,
  'Indicadores contam a candidatura da unidade');

select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'entrevistas' ->> 'realizada')::int, 2,
  'Indicadores contam as entrevistas realizadas');

select ok(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'motivos') @> '[{"motivo": "Sem disponibilidade aos domingos", "total": 1}]',
  'Indicadores trazem os motivos de reprovação');

select is(
  (select (e ->> 'alcancaram')::int from jsonb_array_elements(public.recruitment_metrics(private.current_unit_id(), now()) -> 'funil') e
   where e ->> 'nome' = 'Triagem'),
  1, 'Funil conta quem passou por cada etapa');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009c4","role":"authenticated"}', true);
select is(
  (public.recruitment_metrics((select id from public.units where code = '01'), now()) ->> 'candidaturas')::int, 0,
  'RH de outra unidade não soma dados da U01');
select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Triagem')) $$,
  'P0002', null, 'RH de outra unidade não move a candidatura');
select is((select count(*)::int from public.unit_team((select id from public.units where code = '01'))), 0,
  'RH de outra unidade não vê a equipe da U01');
select ok(exists (select 1 from public.unit_team(private.current_unit_id()) where full_name = 'RH U04 F9 Teste'),
  'RH vê os nomes da própria equipe');

-- -----------------------------------------------------------------------------
-- Vaga encerrada congela etapas e entrevistas (D-55)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000009c1","role":"authenticated"}', true);
select throws_ok(
  $$ delete from public.job_applications where id = '00000000-0000-4000-f000-0000000009f1' $$,
  '42501', null, 'Candidatura que avançou não é removida pelo RH');
insert into public.interviews (application_id, unit_id, scheduled_at, created_by)
  values ('00000000-0000-4000-f000-0000000009f1', private.current_unit_id(), now() + interval '3 days', '00000000-0000-4000-a000-0000000009c1');
update public.jobs set status = 'encerrada', close_reason = 'preenchida' where id = '00000000-0000-4000-b000-0000000009a1';

select throws_ok(
  $$ select public.move_application('00000000-0000-4000-f000-0000000009f1',
       (select id from public.recruitment_stages where unit_id is null and name = 'Triagem')) $$,
  '42501', null, 'Vaga encerrada não move candidaturas');

select throws_ok(
  $$ insert into public.interviews (application_id, unit_id, scheduled_at, created_by)
     values ('00000000-0000-4000-f000-0000000009f1', private.current_unit_id(), now(), '00000000-0000-4000-a000-0000000009c1') $$,
  '42501', null, 'Vaga encerrada não recebe entrevistas');

select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'vagas' ->> 'preenchida')::int, 1,
  'Indicadores contam a vaga preenchida');

-- D-64: o que ficou parado na vaga encerrada sai do funil "agora" e aparece à parte.
select is(
  (select (e ->> 'atuais')::int from jsonb_array_elements(public.recruitment_metrics(private.current_unit_id(), now()) -> 'funil') e
   where e ->> 'id' = '00000000-0000-4000-d000-0000000009d1'), 0,
  'Funil "agora" não conta candidatura de vaga encerrada (D-64)');
select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'em_vaga_encerrada' ->> 'candidaturas')::int, 1,
  'Candidatura em andamento na vaga encerrada aparece à parte (D-64)');
select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'entrevistas' ->> 'marcada')::int, 0,
  'Entrevista marcada em vaga encerrada não conta como marcada (D-64)');
select is(
  (public.recruitment_metrics(private.current_unit_id(), now()) -> 'em_vaga_encerrada' ->> 'entrevistas_marcadas')::int, 1,
  'Entrevista marcada em vaga encerrada aparece à parte (D-64)');

reset role;
update public.candidate_units set status = 'revogado', revoked_at = now()
  where candidate_id = '00000000-0000-4000-c000-0000000009c1' and unit_id = (select id from public.units where code = '01');
set local role authenticated;
select is((select count(*)::int from public.candidates where id = '00000000-0000-4000-c000-0000000009c1'), 0,
  'Com a vaga encerrada, o candidato retirado deixa de ser visível (D-63)');

-- Limpeza dos dados fictícios pela chave de serviço continua possível.
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
select lives_ok(
  $$ delete from public.job_applications where id = '00000000-0000-4000-f000-0000000009f1' $$,
  'Serviço apaga candidatura com histórico (limpeza de dados fictícios)');

select * from finish();
rollback;
