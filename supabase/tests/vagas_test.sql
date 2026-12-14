-- =============================================================================
-- Testes da Fase 6 (gestão de vagas) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário: admin geral A0; RH R1 (U01); RH R4 (U04).
--   C1 disponível para U01; C2 disponível só para U04.
-- =============================================================================
begin;
select plan(30);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-0000000006a0', 'f6.admin@teste.invalid'),
  ('00000000-0000-4000-a000-0000000006c1', 'f6.rh.u01@teste.invalid'),
  ('00000000-0000-4000-a000-0000000006c4', 'f6.rh.u04@teste.invalid');

insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-0000000006a0', 'f6.admin@teste.invalid', 'Admin F6 Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-0000000006c1', 'f6.rh.u01@teste.invalid', 'RH U01 F6 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-0000000006c4', 'f6.rh.u04@teste.invalid', 'RH U04 F6 Teste', 'rh', (select id from public.units where code = '04'), true);

insert into public.candidates (id, full_name, email) values
  ('00000000-0000-4000-c000-0000000006c1', 'Candidato Um F6 Teste', 'c1.f6@teste.invalid'),
  ('00000000-0000-4000-c000-0000000006c2', 'Candidato Dois F6 Teste', 'c2.f6@teste.invalid');
insert into public.candidate_units (candidate_id, unit_id, source) values
  ('00000000-0000-4000-c000-0000000006c1', (select id from public.units where code = '01'), 'manual'),
  ('00000000-0000-4000-c000-0000000006c2', (select id from public.units where code = '04'), 'manual');

insert into public.job_positions (id, name, active) values
  ('00000000-0000-4000-e000-000000000001', 'Cargo Inativo F6 Teste', false);

-- -----------------------------------------------------------------------------
-- RH da U01: criação e ciclo de vida
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000006c1","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.jobs (id, unit_id, title, created_by)
     values ('00000000-0000-4000-b000-0000000006a1', private.current_unit_id(), 'Rascunho F6', '00000000-0000-4000-a000-0000000006c1') $$,
  'RH cria rascunho sem cargo');

select throws_ok(
  $$ insert into public.jobs (unit_id, title, status, created_by)
     values (private.current_unit_id(), 'Aberta sem cargo F6', 'aberta', '00000000-0000-4000-a000-0000000006c1') $$,
  '23514', null, 'Vaga aberta exige cargo');

select lives_ok(
  $$ insert into public.jobs (id, unit_id, title, status, position_id, created_by, education_level, required_requirements)
     values ('00000000-0000-4000-b000-0000000006a2', private.current_unit_id(), 'Operador de caixa F6', 'aberta',
             (select id from public.job_positions where name = 'Operador(a) de caixa'), '00000000-0000-4000-a000-0000000006c1',
             'medio_completo', array['Disponibilidade aos fins de semana']) $$,
  'RH cria vaga aberta com cargo, escolaridade e requisitos');

select ok((select opened_at is not null from public.jobs where id = '00000000-0000-4000-b000-0000000006a2'),
  'Vaga aberta recebe a data de abertura');

select throws_ok(
  $$ insert into public.jobs (unit_id, title, created_by)
     values ((select id from public.units where code = '04'), 'Outra unidade F6', '00000000-0000-4000-a000-0000000006c1') $$,
  '42501', null, 'RH não cria vaga em outra unidade');

select throws_ok(
  $$ insert into public.jobs (unit_id, title, position_id, created_by)
     values (private.current_unit_id(), 'Cargo inativo F6', '00000000-0000-4000-e000-000000000001', '00000000-0000-4000-a000-0000000006c1') $$,
  '23514', null, 'Cargo inativo não pode ser usado em vaga nova');

select throws_ok(
  $$ update public.jobs set unit_id = (select id from public.units where code = '04') where id = '00000000-0000-4000-b000-0000000006a1' $$,
  '42501', null, 'Unidade da vaga não pode ser alterada');

select throws_ok(
  $$ update public.jobs set status = 'aberta' where id = '00000000-0000-4000-b000-0000000006a1' $$,
  '23514', null, 'Rascunho sem cargo não pode ser aberto');

update public.jobs set position_id = (select id from public.job_positions where name = 'Repositor(a)'), status = 'aberta'
where id = '00000000-0000-4000-b000-0000000006a1';
select is((select status::text from public.jobs where id = '00000000-0000-4000-b000-0000000006a1'), 'aberta',
  'Rascunho com cargo é publicado');

select throws_ok(
  $$ update public.jobs set status = 'rascunho' where id = '00000000-0000-4000-b000-0000000006a1' $$,
  '23514', null, 'Vaga aberta não volta a rascunho');

-- -----------------------------------------------------------------------------
-- Candidaturas
-- -----------------------------------------------------------------------------
insert into public.job_applications (job_id, candidate_id, unit_id)
values ('00000000-0000-4000-b000-0000000006a2', '00000000-0000-4000-c000-0000000006c1', private.current_unit_id());

select is((select s.name from public.job_applications a join public.recruitment_stages s on s.id = a.stage_id
           where a.job_id = '00000000-0000-4000-b000-0000000006a2'), 'Triagem',
  'Candidatura começa em Triagem');
select is((select created_by from public.job_applications where job_id = '00000000-0000-4000-b000-0000000006a2'),
  '00000000-0000-4000-a000-0000000006c1'::uuid, 'Candidatura registra quem associou');

select throws_ok(
  $$ insert into public.job_applications (job_id, candidate_id, unit_id)
     values ('00000000-0000-4000-b000-0000000006a2', '00000000-0000-4000-c000-0000000006c2', private.current_unit_id()) $$,
  '42501', null, 'Candidato não liberado para a unidade não entra na vaga');

select throws_ok(
  $$ insert into public.job_applications (job_id, candidate_id, unit_id)
     values ('00000000-0000-4000-b000-0000000006a2', '00000000-0000-4000-c000-0000000006c1', private.current_unit_id()) $$,
  '23505', null, 'O mesmo candidato não entra duas vezes na mesma vaga');

insert into public.job_applications (job_id, candidate_id, unit_id)
values ('00000000-0000-4000-b000-0000000006a1', '00000000-0000-4000-c000-0000000006c1', private.current_unit_id());
delete from public.job_applications
where job_id = '00000000-0000-4000-b000-0000000006a1' and candidate_id = '00000000-0000-4000-c000-0000000006c1';
select is((select count(*)::int from public.job_applications where job_id = '00000000-0000-4000-b000-0000000006a1'), 0,
  'Associação errada é removida enquanto está na etapa inicial');

update public.jobs set status = 'pausada' where id = '00000000-0000-4000-b000-0000000006a1';
select throws_ok(
  $$ insert into public.job_applications (job_id, candidate_id, unit_id)
     values ('00000000-0000-4000-b000-0000000006a1', '00000000-0000-4000-c000-0000000006c1', private.current_unit_id()) $$,
  '23514', null, 'Vaga pausada não recebe candidatos');

-- -----------------------------------------------------------------------------
-- Encerramento (definitivo, com motivo) e duplicação
-- -----------------------------------------------------------------------------
select throws_ok(
  $$ update public.jobs set status = 'encerrada' where id = '00000000-0000-4000-b000-0000000006a2' $$,
  '23514', null, 'Encerrar exige motivo');

update public.jobs set status = 'encerrada', close_reason = 'preenchida' where id = '00000000-0000-4000-b000-0000000006a2';
select ok((select closed_at is not null and close_reason = 'preenchida' from public.jobs where id = '00000000-0000-4000-b000-0000000006a2'),
  'Vaga encerrada guarda data e motivo');

select throws_ok(
  $$ update public.jobs set title = 'Reaproveitada' where id = '00000000-0000-4000-b000-0000000006a2' $$,
  '42501', null, 'Vaga encerrada não é alterada');

select throws_ok(
  $$ delete from public.job_applications where job_id = '00000000-0000-4000-b000-0000000006a2' $$,
  '42501', null, 'Candidaturas de vaga encerrada ficam no histórico');

perform public.duplicate_job('00000000-0000-4000-b000-0000000006a2');
select is(
  (select string_agg(j.status::text || ':' || (j.title like '%(cópia)')::text || ':' || (j.created_by = '00000000-0000-4000-a000-0000000006c1')::text, ',')
   from public.jobs j where j.duplicated_from = '00000000-0000-4000-b000-0000000006a2'),
  'rascunho:true:true', 'Duplicar cria um rascunho ligado à vaga original');

select throws_ok(
  $$ insert into public.job_positions (name) values ('Cargo Novo RH F6') $$,
  '42501', null, 'RH não cria cargos');

-- -----------------------------------------------------------------------------
-- RH da U04: isolamento
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000006c4","role":"authenticated"}', true);

select is((select count(*)::int from public.jobs where title like '%F6%'), 0, 'R4 não vê vagas da U01');
select is((select count(*)::int from public.job_applications where candidate_id = '00000000-0000-4000-c000-0000000006c1'), 0,
  'R4 não vê candidaturas da U01');
update public.jobs set title = 'Invadida' where id = '00000000-0000-4000-b000-0000000006a1';
select is((select title from public.jobs where id = '00000000-0000-4000-b000-0000000006a1'), null,
  'R4 não altera vaga da U01 (nem a enxerga)');

-- -----------------------------------------------------------------------------
-- Admin geral
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000006a0","role":"authenticated"}', true);

select is((select title from public.jobs where id = '00000000-0000-4000-b000-0000000006a1'), 'Rascunho F6',
  'Admin geral vê a vaga da U01, sem a alteração indevida');
select lives_ok(
  $$ insert into public.job_positions (name) values ('Cargo Novo Admin F6') $$,
  'Admin geral cria cargos');
select lives_ok(
  $$ insert into public.jobs (unit_id, title, created_by)
     values ((select id from public.units where code = '04'), 'Vaga do admin F6', '00000000-0000-4000-a000-0000000006a0') $$,
  'Admin geral cria vaga em qualquer unidade');

-- -----------------------------------------------------------------------------
-- Exclusão do candidato (ex.: pedido de exclusão, P-05) leva as candidaturas,
-- inclusive as de vaga encerrada.
-- -----------------------------------------------------------------------------
reset role;
select lives_ok(
  $$ delete from public.candidates where id = '00000000-0000-4000-c000-0000000006c1' $$,
  'Excluir o candidato apaga as candidaturas, mesmo de vaga encerrada');

select lives_ok(
  $$ delete from public.jobs where id = '00000000-0000-4000-b000-0000000006a2' $$,
  'Apagar a vaga original (pelo serviço) solta as cópias, mesmo encerradas');

select * from finish();
rollback;
